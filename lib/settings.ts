// User-configurable settings, stored in localStorage (on-device, like everything
// else). Currently: which WebLLM model powers the AI stylist — a size/quality
// trade-off the user controls from the Settings page.

export interface StylistModelOption {
  id: string;        // WebLLM prebuilt model id
  label: string;
  tagline: string;
  sizeLabel: string; // approximate download + memory footprint
}

// Ordered light → heavy. All are q4f16 and flagged low-resource-capable by WebLLM.
export const STYLIST_MODELS: StylistModelOption[] = [
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    label: 'Fast & light',
    tagline: 'Quickest and easiest on older phones. Simpler reasoning.',
    sizeLabel: '~0.9 GB',
  },
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    label: 'Balanced',
    tagline: 'Good reasoning at a moderate size. Recommended for most.',
    sizeLabel: '~1.6 GB',
  },
  {
    id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    label: 'Best reasoning',
    tagline: 'Most coherent picks and explanations. Heaviest — needs a newer device.',
    sizeLabel: '~2.3 GB',
  },
];

export const DEFAULT_STYLIST_MODEL = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';

const KEY = 'tv-stylist-model';

export function getStylistModel(): string {
  if (typeof localStorage === 'undefined') return DEFAULT_STYLIST_MODEL;
  const v = localStorage.getItem(KEY);
  return v && STYLIST_MODELS.some((m) => m.id === v) ? v : DEFAULT_STYLIST_MODEL;
}

export function setStylistModel(id: string): void {
  if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, id);
}

export function stylistModelLabel(id: string): string {
  return STYLIST_MODELS.find((m) => m.id === id)?.label ?? id;
}
