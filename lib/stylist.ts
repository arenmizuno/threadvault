// In-browser LLM stylist (WebLLM / WebGPU).
//
// Runs a small instruct model entirely on-device to *reason* about an outfit:
// given your wardrobe plus a context (an occasion, or the current weather), it
// picks specific items and explains why. Free, private, no API key — but the
// model (~1GB) downloads once on first use and requires WebGPU. When WebGPU or
// the model is unavailable, callers fall back to `ruleBasedSuggest` below.

import type { ClothingItem, ClothingCategory } from './db';
import { getStylistModel } from './settings';

export type ProgressFn = (msg: string) => void;

export interface Suggestion {
  itemIds: string[];
  why: string;
  source: 'llm' | 'rules';
}

export async function webgpuAvailable(): Promise<boolean> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gpu = (navigator as any).gpu;
    if (!gpu) return false;
    const adapter = await gpu.requestAdapter();
    return !!adapter;
  } catch {
    return false;
  }
}

// Lazy singleton engine — the heavy dependency and weights only load when the
// user actually asks for a suggestion. Tracks which model is loaded so a change
// in Settings tears the old engine down and swaps in the newly-chosen model.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let enginePromise: Promise<any> | null = null;
let loadedModelId: string | null = null;

export function isStylistLoaded(): boolean {
  return enginePromise !== null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getEngine(onProgress?: ProgressFn): Promise<any> {
  const desired = getStylistModel();

  // Chosen model changed since last load — dispose the old engine first.
  if (enginePromise && loadedModelId && loadedModelId !== desired) {
    try {
      const old = await enginePromise;
      await old.unload?.();
    } catch {
      /* ignore teardown errors */
    }
    enginePromise = null;
    loadedModelId = null;
  }

  if (!enginePromise) {
    loadedModelId = desired;
    enginePromise = (async () => {
      onProgress?.('Waking up the stylist…');
      const webllm = await import('@mlc-ai/web-llm');
      const initProgressCallback = (p: { progress: number; text: string }) => {
        const pct = Math.round((p.progress ?? 0) * 100);
        onProgress?.(
          p.text?.includes('Loading model from cache') || p.text?.includes('finish loading')
            ? 'Loading the stylist…'
            : `Downloading the stylist… ${pct}% (first time only)`,
        );
      };
      // Run the model in a Web Worker so generation never blocks the UI.
      const worker = new Worker(new URL('./stylist.worker.ts', import.meta.url), { type: 'module' });
      return webllm.CreateWebWorkerMLCEngine(worker, desired, { initProgressCallback });
    })();
    enginePromise.catch(() => { enginePromise = null; loadedModelId = null; });
  }
  return enginePromise;
}

/** Pre-download / warm up the model. */
export async function loadStylist(onProgress?: ProgressFn): Promise<void> {
  await getEngine(onProgress);
}

// Compact wardrobe description for the prompt — ids kept short and stable.
function describeWardrobe(clothes: ClothingItem[]): string {
  return JSON.stringify(
    clothes.map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      colors: c.colorNames,
      seasons: c.season,
    })),
  );
}

const SYSTEM_PROMPT = `You are a personal stylist choosing an outfit from the user's own wardrobe.
Rules:
- Pick EITHER one dress, OR one top plus one bottom.
- Always add one pair of shoes if available.
- Add outerwear only when the context calls for it (cold, rain, wind, formal).
- Prefer warm layers and closed shoes when it is cold or wet; avoid heavy coats when it is hot.
- Match colors and the occasion sensibly.
- Only use item "id" values that appear in the provided wardrobe. Never invent ids.
Respond with ONLY a JSON object and nothing else, in exactly this shape:
{"itemIds": ["<id>", ...]}`;

// Coarse read of the context string (a weather summary or an occasion phrase).
function readContext(context: string): {
  cold: boolean; hot: boolean; rain: boolean; snow: boolean; occasion: string | null;
} {
  const c = context.toLowerCase();
  const tempMatch = c.match(/(-?\d+)\s*°c/);
  const temp = tempMatch ? parseInt(tempMatch[1], 10) : null;
  const snow = /snow/.test(c);
  const rain = /(rain|drizzle|shower|wet|thunder)/.test(c);
  const cold = snow || (temp !== null ? temp <= 10 : /(cold|freezing|chilly|winter)/.test(c));
  const hot = temp !== null ? temp >= 24 : /(hot|heat|beach|summer)/.test(c);
  const occasion = (c.match(/\b(work|formal|date|party|sport|casual)\b/) || [])[1] || null;
  return { cold, hot, rain, snow, occasion };
}

// A short, honest rationale built from the pieces that were ACTUALLY chosen
// (never from model prose), plus a coarse weather/occasion cue. Kept to one
// brief clause.
function shortWhy(items: ClothingItem[], context: string): string {
  const { cold, hot, rain, snow, occasion } = readContext(context);
  const tag = snow ? 'for the snow' : rain ? 'for the rain' : cold ? 'for the cold' : hot ? 'for the heat' : null;
  const outer = items.find((i) => i.category === 'outerwear');
  const dress = items.find((i) => i.category === 'dresses');

  if (outer) return `Layered with the ${outer.name}${tag ? ` ${tag}` : ''}.`;
  if (dress) return tag ? `The ${dress.name}, ${tag}.` : `The ${dress.name}, kept simple.`;
  if (snow || cold) return `Warm picks ${snow ? 'for the snow' : 'for the cold'}.`;
  if (rain) return 'Rain-ready pieces.';
  if (hot) return 'Kept light for the heat.';
  if (occasion) return `A simple ${occasion} look.`;
  return 'An easy everyday combo.';
}

// The model sometimes wraps JSON in prose or code fences; pull the object out.
function extractJson(text: string): { itemIds?: unknown; why?: unknown } | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Ask the on-device LLM to assemble an outfit for a context (e.g. an occasion
 * like "work" or a weather summary). Validates the returned ids against the
 * wardrobe and falls back to rules if the model misbehaves.
 */
export async function suggestOutfit(
  clothes: ClothingItem[],
  context: string,
  onProgress?: ProgressFn,
): Promise<Suggestion> {
  const engine = await getEngine(onProgress);
  onProgress?.('Thinking about your look…');

  const completion = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Context: ${context}\n\nWardrobe: ${describeWardrobe(clothes)}\n\nChoose the best outfit.`,
      },
    ],
    temperature: 0.6,
    max_tokens: 128,
  });

  const raw = completion.choices?.[0]?.message?.content ?? '';
  const byId = new Map(clothes.map((c) => [c.id, c]));
  const parsed = extractJson(raw);
  if (parsed && Array.isArray(parsed.itemIds)) {
    const ids = [
      ...new Set(
        (parsed.itemIds as unknown[]).filter((id): id is string => typeof id === 'string' && byId.has(id)),
      ),
    ];
    if (ids.length > 0) {
      const chosen = ids.map((id) => byId.get(id)!);
      return { itemIds: ids, why: shortWhy(chosen, context), source: 'llm' };
    }
  }
  return ruleBasedSuggest(clothes, context);
}

/**
 * Deterministic fallback used when WebGPU is missing or the LLM output is
 * unusable. Weather-aware: reads simple cues from the context string so it is
 * still "sensible" without a model.
 */
export function ruleBasedSuggest(clothes: ClothingItem[], context = ''): Suggestion {
  const { cold, rain } = readContext(context);

  const best = (cat: ClothingCategory): ClothingItem | undefined => {
    const pool = clothes.filter((c) => c.category === cat);
    // Prefer least-worn so suggestions rotate the wardrobe.
    return pool.sort((a, b) => (a.timesWorn || 0) - (b.timesWorn || 0))[0];
  };

  const chosen: ClothingItem[] = [];
  const dress = best('dresses');
  const top = best('tops');
  const bottom = best('bottoms');
  if (dress && !(top && bottom)) chosen.push(dress);
  else { if (top) chosen.push(top); if (bottom) chosen.push(bottom); }

  const shoes = best('shoes');
  if (shoes) chosen.push(shoes);
  const outer = best('outerwear');
  if (outer && (cold || rain)) chosen.push(outer);

  return { itemIds: chosen.map((c) => c.id), why: shortWhy(chosen, context), source: 'rules' };
}
