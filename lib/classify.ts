import { ClothingCategory, Season } from './db';

// Keyword -> category. Used to guess a category from whatever text the user
// types (name / brand / notes). Multi-word and more specific keys are checked
// first so "sports bra" wins over "bra", "t-shirt" over "shirt", etc.
const CATEGORY_KEYWORDS: Record<string, ClothingCategory> = {
  't-shirt': 'tops', 'tee shirt': 'tops', 'polo shirt': 'tops', 'tank top': 'tops',
  'button up': 'tops', 'button-up': 'tops', 'crop top': 'tops',
  shirt: 'tops', tee: 'tops', blouse: 'tops', top: 'tops', sweater: 'tops',
  hoodie: 'tops', sweatshirt: 'tops', jumper: 'tops', turtleneck: 'tops', henley: 'tops',

  jeans: 'bottoms', trousers: 'bottoms', chinos: 'bottoms', slacks: 'bottoms',
  joggers: 'bottoms', sweatpants: 'bottoms', leggings: 'bottoms', culottes: 'bottoms',
  pants: 'bottoms', shorts: 'bottoms', skirt: 'bottoms',

  'maxi dress': 'dresses', 'mini dress': 'dresses', jumpsuit: 'dresses', romper: 'dresses',
  dress: 'dresses', gown: 'dresses', frock: 'dresses',

  'trench coat': 'outerwear', 'puffer': 'outerwear', 'rain jacket': 'outerwear',
  'denim jacket': 'outerwear', 'leather jacket': 'outerwear', windbreaker: 'outerwear',
  jacket: 'outerwear', coat: 'outerwear', blazer: 'outerwear', cardigan: 'outerwear',
  parka: 'outerwear', overcoat: 'outerwear', vest: 'outerwear',

  sneakers: 'shoes', trainers: 'shoes', loafers: 'shoes', 'high heels': 'shoes',
  shoes: 'shoes', boots: 'shoes', heels: 'shoes', sandals: 'shoes', flats: 'shoes',
  pumps: 'shoes', mules: 'shoes', 'flip flops': 'shoes', clogs: 'shoes',

  sunglasses: 'accessories', necklace: 'accessories', bracelet: 'accessories',
  earrings: 'accessories', watch: 'accessories', handbag: 'accessories', backpack: 'accessories',
  hat: 'accessories', cap: 'accessories', beanie: 'accessories', bag: 'accessories',
  belt: 'accessories', scarf: 'accessories', gloves: 'accessories', tie: 'accessories',
  ring: 'accessories', purse: 'accessories', wallet: 'accessories',

  'sports bra': 'activewear', 'gym shorts': 'activewear', 'yoga pants': 'activewear',
  'track pants': 'activewear', sportswear: 'activewear', activewear: 'activewear',
  swimsuit: 'activewear', bikini: 'activewear', 'workout': 'activewear', jersey: 'activewear',

  pajamas: 'sleepwear', pyjamas: 'sleepwear', nightgown: 'sleepwear', robe: 'sleepwear',
  'sleep shirt': 'sleepwear', loungewear: 'sleepwear',
};

// Keys sorted longest-first so specific phrases match before generic words.
const SORTED_KEYWORDS = Object.keys(CATEGORY_KEYWORDS).sort((a, b) => b.length - a.length);

/**
 * Guess a clothing category from free text (name, brand, or notes).
 * Runs fully on-device — no network, no API keys. Returns null when nothing
 * matches so callers can leave the user's own choice untouched.
 */
export function guessCategory(text: string): ClothingCategory | null {
  const haystack = text.toLowerCase();
  if (!haystack.trim()) return null;
  for (const key of SORTED_KEYWORDS) {
    if (haystack.includes(key)) return CATEGORY_KEYWORDS[key];
  }
  return null;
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
