import { openDB, DBSchema, IDBPDatabase } from 'idb';

export type ClothingCategory =
  | 'tops' | 'bottoms' | 'dresses' | 'outerwear'
  | 'shoes' | 'accessories' | 'activewear' | 'sleepwear' | 'other';

export type Season = 'spring' | 'summer' | 'fall' | 'winter' | 'all';

export interface ClothingItem {
  id: string;
  name: string;
  category: ClothingCategory;
  colors: string[];        // hex colors
  colorNames: string[];    // human-readable color names
  season: Season[];
  brand?: string;
  notes?: string;
  imageDataUrl: string;    // base64 stored locally
  uploadedAt: string;      // ISO date string
  timesWorn: number;
  lastWorn?: string;
  embedding?: number[];    // CLIP image embedding (unit-normalized) for vibe search
  embModel?: string;       // which CLIP model produced `embedding`
}

export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  occasion?: string;
  season: Season[];
  notes?: string;
  createdAt: string;
  timesWorn: number;
  lastWorn?: string;
}

export interface PackingList {
  id: string;
  name: string;
  tripDays: number;
  occasion: string;
  outfitIds: string[];
  extraItemIds: string[];
  createdAt: string;
}

interface ThreadVaultDB extends DBSchema {
  clothes: {
    key: string;
    value: ClothingItem;
    indexes: { 'by-category': ClothingCategory; 'by-uploadedAt': string };
  };
  outfits: {
    key: string;
    value: Outfit;
    indexes: { 'by-createdAt': string };
  };
  packingLists: {
    key: string;
    value: PackingList;
    indexes: { 'by-createdAt': string };
  };
}

let dbPromise: Promise<IDBPDatabase<ThreadVaultDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<ThreadVaultDB>('threadvault', 1, {
      upgrade(db) {
        const clothesStore = db.createObjectStore('clothes', { keyPath: 'id' });
        clothesStore.createIndex('by-category', 'category');
        clothesStore.createIndex('by-uploadedAt', 'uploadedAt');

        const outfitsStore = db.createObjectStore('outfits', { keyPath: 'id' });
        outfitsStore.createIndex('by-createdAt', 'createdAt');

        const packingStore = db.createObjectStore('packingLists', { keyPath: 'id' });
        packingStore.createIndex('by-createdAt', 'createdAt');
      },
    });
  }
  return dbPromise;
}

export async function getAllClothes(): Promise<ClothingItem[]> {
  const db = await getDB();
  return db.getAll('clothes');
}

export async function addClothingItem(item: ClothingItem): Promise<void> {
  const db = await getDB();
  await db.put('clothes', item);
}

export async function deleteClothingItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('clothes', id);
}

export async function updateClothingItem(item: ClothingItem): Promise<void> {
  const db = await getDB();
  await db.put('clothes', item);
}

/** Record that a single item was worn today. Returns the updated item. */
export async function recordWear(id: string, when = new Date()): Promise<ClothingItem | null> {
  const db = await getDB();
  const item = await db.get('clothes', id);
  if (!item) return null;
  item.timesWorn = (item.timesWorn || 0) + 1;
  item.lastWorn = when.toISOString();
  await db.put('clothes', item);
  return item;
}

/**
 * Record wearing a whole outfit today: bumps the outfit's wear count and each
 * of its items' wear counts in one pass. Returns the updated outfit + items.
 */
export async function recordOutfitWear(
  outfit: Outfit,
  when = new Date(),
): Promise<{ outfit: Outfit; items: ClothingItem[] }> {
  const db = await getDB();
  const iso = when.toISOString();
  const tx = db.transaction(['clothes', 'outfits'], 'readwrite');

  const updatedItems: ClothingItem[] = [];
  for (const itemId of outfit.itemIds) {
    const item = await tx.objectStore('clothes').get(itemId);
    if (!item) continue;
    item.timesWorn = (item.timesWorn || 0) + 1;
    item.lastWorn = iso;
    await tx.objectStore('clothes').put(item);
    updatedItems.push(item);
  }

  const updatedOutfit: Outfit = {
    ...outfit,
    timesWorn: (outfit.timesWorn || 0) + 1,
    lastWorn: iso,
  };
  await tx.objectStore('outfits').put(updatedOutfit);
  await tx.done;

  return { outfit: updatedOutfit, items: updatedItems };
}

/** Persist a computed CLIP embedding onto an item (used by vibe search). */
export async function setItemEmbedding(id: string, embedding: number[], embModel: string): Promise<void> {
  const db = await getDB();
  const item = await db.get('clothes', id);
  if (!item) return;
  item.embedding = embedding;
  item.embModel = embModel;
  await db.put('clothes', item);
}

export async function getAllOutfits(): Promise<Outfit[]> {
  const db = await getDB();
  return db.getAll('outfits');
}

export async function saveOutfit(outfit: Outfit): Promise<void> {
  const db = await getDB();
  await db.put('outfits', outfit);
}

export async function deleteOutfit(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('outfits', id);
}

export async function getAllPackingLists(): Promise<PackingList[]> {
  const db = await getDB();
  return db.getAll('packingLists');
}

export async function savePackingList(list: PackingList): Promise<void> {
  const db = await getDB();
  await db.put('packingLists', list);
}

export async function deletePackingList(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('packingLists', id);
}
