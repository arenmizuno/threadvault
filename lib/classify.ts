import { ClothingCategory, Season } from './db';

// Maps HuggingFace label -> our category
const CATEGORY_MAP: Record<string, ClothingCategory> = {
  shirt: 'tops', 't-shirt': 'tops', blouse: 'tops', top: 'tops', sweater: 'tops',
  hoodie: 'tops', tank: 'tops', 'polo shirt': 'tops',
  pants: 'bottoms', jeans: 'bottoms', shorts: 'bottoms', skirt: 'bottoms',
  trousers: 'bottoms', leggings: 'bottoms',
  dress: 'dresses', gown: 'dresses', jumpsuit: 'dresses',
  jacket: 'outerwear', coat: 'outerwear', blazer: 'outerwear', cardigan: 'outerwear',
  shoes: 'shoes', sneakers: 'shoes', boots: 'shoes', heels: 'shoes', sandals: 'shoes',
  hat: 'accessories', bag: 'accessories', belt: 'accessories', scarf: 'accessories',
  gloves: 'accessories', sunglasses: 'accessories',
  sportswear: 'activewear', swimsuit: 'activewear', 'sports bra': 'activewear',
  pajamas: 'sleepwear', nightgown: 'sleepwear',
};

// HuggingFace Inference API (free tier, no auth needed for some public models)
const HF_API_URL =
  'https://api-inference.huggingface.co/models/nickmuchi/vit-base-patch16-224-finetuned-fashion';

export async function classifyClothing(imageDataUrl: string): Promise<{
  category: ClothingCategory;
  rawLabel: string;
  confidence: number;
}> {
  try {
    // Convert data URL to blob
    const res = await fetch(imageDataUrl);
    const blob = await res.blob();

    const response = await fetch(HF_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': blob.type },
      body: blob,
    });

    if (!response.ok) {
      throw new Error(`HF API error ${response.status}`);
    }

    const results: Array<{ label: string; score: number }> = await response.json();
    const top = results[0];
    const rawLabel = top.label.toLowerCase();

    // Find best matching category
    let category: ClothingCategory = 'other';
    for (const [key, cat] of Object.entries(CATEGORY_MAP)) {
      if (rawLabel.includes(key)) {
        category = cat;
        break;
      }
    }

    return { category, rawLabel: top.label, confidence: top.score };
  } catch {
    return { category: 'other', rawLabel: 'Unknown', confidence: 0 };
  }
}

// Dominant color extraction from image using Canvas API
export async function extractColors(imageDataUrl: string): Promise<{
  hex: string;
  name: string;
}[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 100;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, size, size);

      const data = ctx.getImageData(0, 0, size, size).data;
      const colorCounts: Record<string, number> = {};

      for (let i = 0; i < data.length; i += 4) {
        const r = Math.round(data[i] / 32) * 32;
        const g = Math.round(data[i + 1] / 32) * 32;
        const b = Math.round(data[i + 2] / 32) * 32;
        const alpha = data[i + 3];
        if (alpha < 128) continue; // skip transparent
        const key = `${r},${g},${b}`;
        colorCounts[key] = (colorCounts[key] || 0) + 1;
      }

      const sorted = Object.entries(colorCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);

      const results = sorted.map(([key]) => {
        const [r, g, b] = key.split(',').map(Number);
        const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        return { hex, name: hexToColorName(r, g, b) };
      });

      resolve(results.length > 0 ? results : [{ hex: '#808080', name: 'Gray' }]);
    };
    img.src = imageDataUrl;
  });
}

function hexToColorName(r: number, g: number, b: number): string {
  const named: [string, number, number, number][] = [
    ['Black', 0, 0, 0], ['White', 255, 255, 255], ['Gray', 128, 128, 128],
    ['Red', 255, 0, 0], ['Orange', 255, 165, 0], ['Yellow', 255, 255, 0],
    ['Green', 0, 128, 0], ['Teal', 0, 128, 128], ['Blue', 0, 0, 255],
    ['Navy', 0, 0, 128], ['Purple', 128, 0, 128], ['Pink', 255, 192, 203],
    ['Brown', 139, 69, 19], ['Beige', 245, 245, 220], ['Cream', 255, 253, 208],
    ['Maroon', 128, 0, 0], ['Olive', 128, 128, 0], ['Lavender', 230, 230, 250],
    ['Mint', 152, 255, 152], ['Coral', 255, 127, 80],
  ];

  let closest = 'Unknown';
  let minDist = Infinity;
  for (const [name, nr, ng, nb] of named) {
    const dist = Math.sqrt((r - nr) ** 2 + (g - ng) ** 2 + (b - nb) ** 2);
    if (dist < minDist) { minDist = dist; closest = name; }
  }
  return closest;
}

export function inferSeasons(category: ClothingCategory, colorNames: string[]): Season[] {
  const warmColors = ['Red', 'Orange', 'Yellow', 'Coral', 'Pink'];
  const coolColors = ['Navy', 'Teal', 'Blue', 'Mint'];
  const neutralColors = ['Black', 'White', 'Gray', 'Beige', 'Cream'];

  if (category === 'outerwear') return ['fall', 'winter'];
  if (category === 'activewear') return ['spring', 'summer'];
  if (category === 'sleepwear') return ['spring', 'summer', 'fall', 'winter'];

  const hasWarm = colorNames.some(c => warmColors.includes(c));
  const hasCool = colorNames.some(c => coolColors.includes(c));
  const hasNeutral = colorNames.some(c => neutralColors.includes(c));

  if (hasNeutral && !hasWarm && !hasCool) return ['spring', 'summer', 'fall', 'winter'];
  if (hasWarm) return ['spring', 'summer'];
  if (hasCool) return ['fall', 'winter'];
  return ['spring', 'summer', 'fall', 'winter'];
}
