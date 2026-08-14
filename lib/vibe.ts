// In-browser "vibe" matching with CLIP (Transformers.js).
//
// CLIP embeds images and text into a shared vector space, so the cosine
// similarity between a text phrase ("cozy autumn coffee run") and a garment
// photo tells us how well that piece fits the vibe. Everything runs client-side
// — the model (~150MB) downloads once from the HuggingFace CDN on first use and
// is then cached by the browser for offline use. No server, no API key.

import type { ClothingItem, ClothingCategory } from './db';

export const MODEL_ID = 'Xenova/clip-vit-base-patch32';

export type ProgressFn = (msg: string) => void;

// Lazy singleton — the heavy dependency and model only load when the user
// actually runs a vibe search, never during SSR or normal browsing.
let enginePromise: Promise<Engine> | null = null;

interface Engine {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TJS: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tokenizer: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  textModel: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  visionModel: any;
}

export function isVibeModelLoaded(): boolean {
  return enginePromise !== null;
}

async function getEngine(onProgress?: ProgressFn): Promise<Engine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      onProgress?.('Loading the AI stylist…');
      const TJS = await import('@huggingface/transformers');
      TJS.env.allowLocalModels = false;

      const seen: Record<string, number> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const progress_callback = (p: any) => {
        if (p?.status === 'progress' && p.file) {
          seen[p.file] = p.progress ?? 0;
          const pct = Math.round(
            Object.values(seen).reduce((a, b) => a + b, 0) / Object.keys(seen).length,
          );
          onProgress?.(`Downloading AI stylist… ${pct}% (first time only)`);
        }
      };

      const opts = { dtype: 'q8' as const, progress_callback };
      const [tokenizer, textModel, processor, visionModel] = await Promise.all([
        TJS.AutoTokenizer.from_pretrained(MODEL_ID),
        TJS.CLIPTextModelWithProjection.from_pretrained(MODEL_ID, opts),
        TJS.AutoProcessor.from_pretrained(MODEL_ID),
        TJS.CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, opts),
      ]);
      return { TJS, tokenizer, textModel, processor, visionModel };
    })();
    // If loading fails, allow a later retry.
    enginePromise.catch(() => { enginePromise = null; });
  }
  return enginePromise;
}

/** Warm up / download the model ahead of time. */
export async function loadVibeModel(onProgress?: ProgressFn): Promise<void> {
  await getEngine(onProgress);
}

function normalize(vec: number[]): number[] {
  const norm = Math.sqrt(vec.reduce((s, x) => s + x * x, 0)) || 1;
  return vec.map((x) => x / norm);
}

/** Unit-normalized CLIP embedding for a free-text vibe. */
export async function embedText(text: string): Promise<number[]> {
  const { tokenizer, textModel } = await getEngine();
  const inputs = tokenizer([text], { padding: true, truncation: true });
  const { text_embeds } = await textModel(inputs);
  return normalize(text_embeds.tolist()[0] as number[]);
}

/** Unit-normalized CLIP embedding for an image given as a data URL. */
export async function embedImage(dataUrl: string): Promise<number[]> {
  const { TJS, processor, visionModel } = await getEngine();
  const image = await TJS.RawImage.read(dataUrl);
  const inputs = await processor(image);
  const { image_embeds } = await visionModel(inputs);
  return normalize(image_embeds.tolist()[0] as number[]);
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

export interface ScoredItem {
  item: ClothingItem;
  score: number;
}

export interface Fit {
  items: ClothingItem[];
  scores: Record<string, number>; // item id -> cosine score
  match: number;                  // friendly 0-100 vibe match for the whole fit
}

/**
 * Assemble a fit from items that already carry a CLIP `embedding`, given a
 * vibe text embedding. Picks the best-scoring piece per slot: a dress OR a
 * top + bottom, plus shoes, plus outerwear/accessory when they match strongly.
 */
export function buildFit(vibeEmbedding: number[], items: ClothingItem[]): Fit | null {
  const scored: ScoredItem[] = items
    .filter((i) => i.embedding && i.embedding.length > 0)
    .map((item) => ({ item, score: dot(vibeEmbedding, item.embedding as number[]) }));
  if (scored.length === 0) return null;

  const bestOf = (cats: ClothingCategory[]): ScoredItem | undefined =>
    scored
      .filter((s) => cats.includes(s.item.category))
      .sort((a, b) => b.score - a.score)[0];

  const dress = bestOf(['dresses']);
  const top = bestOf(['tops', 'activewear']);
  const bottom = bestOf(['bottoms', 'activewear']);
  const shoes = bestOf(['shoes']);
  const outer = bestOf(['outerwear']);
  const acc = bestOf(['accessories']);

  const chosen: ScoredItem[] = [];
  const useDress = dress && (!top || !bottom || dress.score >= (top.score + bottom.score) / 2);
  if (useDress && dress) {
    chosen.push(dress);
  } else {
    if (top) chosen.push(top);
    if (bottom && bottom.item.id !== top?.item.id) chosen.push(bottom);
  }
  if (shoes) chosen.push(shoes);

  const avg = chosen.reduce((s, c) => s + c.score, 0) / (chosen.length || 1);
  if (outer && outer.score >= avg * 0.85) chosen.push(outer);
  if (acc && acc.score >= avg * 0.9) chosen.push(acc);

  if (chosen.length === 0) return null;

  const scores: Record<string, number> = {};
  chosen.forEach((c) => { scores[c.item.id] = c.score; });

  // CLIP text/image cosine sims typically land ~0.15–0.32 for good matches.
  // Map that band to a friendly percentage for display only.
  const match = Math.max(20, Math.min(99, Math.round(((avg - 0.14) / (0.32 - 0.14)) * 100)));

  return { items: chosen.map((c) => c.item), scores, match };
}
