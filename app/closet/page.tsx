'use client';

import { useState, useEffect, useRef } from 'react';
import { Plus, Search, Trash2, X, Loader2, Check, Camera, ImageIcon, Shirt } from 'lucide-react';
import {
  ClothingItem, ClothingCategory, Season,
  getAllClothes, addClothingItem, deleteClothingItem, updateClothingItem, recordWear,
} from '@/lib/db';
import { extractColors, inferSeasons, guessCategory } from '@/lib/classify';
import InstallHint from '@/components/InstallHint';

const CATEGORIES: ClothingCategory[] = [
  'tops', 'bottoms', 'dresses', 'outerwear',
  'shoes', 'accessories', 'activewear', 'sleepwear', 'other'
];

function relativeWorn(iso?: string): string {
  if (!iso) return 'Never worn';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Worn today';
  if (days === 1) return 'Worn yesterday';
  if (days < 7) return `Worn ${days} days ago`;
  if (days < 30) return `Worn ${Math.floor(days / 7)}w ago`;
  if (days < 365) return `Worn ${Math.floor(days / 30)}mo ago`;
  return `Worn ${Math.floor(days / 365)}y ago`;
}

export default function ClosetPage() {
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [filter, setFilter] = useState<ClothingCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<ClothingItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllClothes().then(setItems).finally(() => setLoading(false));
  }, []);

  const filtered = items.filter(item => {
    const matchCat = filter === 'all' || item.category === filter;
    const matchSearch = !search || item.name.toLowerCase().includes(search.toLowerCase())
      || item.colorNames.join(' ').toLowerCase().includes(search.toLowerCase())
      || (item.brand ?? '').toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleDelete = async (id: string) => {
    await deleteClothingItem(id);
    setItems(prev => prev.filter(i => i.id !== id));
    setSelected(null);
  };

  const handleAdded = (item: ClothingItem) => {
    setItems(prev => [item, ...prev]);
    setShowAdd(false);
  };

  const handleUpdated = (item: ClothingItem) => {
    setItems(prev => prev.map(i => (i.id === item.id ? item : i)));
    setSelected(item);
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-olive" size={32} />
    </div>
  );

  return (
    <div className="space-y-6">
      <InstallHint />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">My Closet</h1>
          <p className="text-sm text-ash">{items.length} items</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-olive text-white px-4 py-2 rounded-md font-medium hover:bg-olive-dark transition-colors shadow-sm"
        >
          <Plus size={18} /> Add Item
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, brand or color..."
          className="w-full pl-9 pr-4 py-2.5 bg-white border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive"
        />
      </div>

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {(['all', ...CATEGORIES] as const).map(cat => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
              filter === cat
                ? 'bg-olive text-white'
                : 'bg-panel text-ash border border-line hover:border-olive'
            }`}
          >
            {cat === 'all' ? 'All' : cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center text-center py-20 text-ash">
          <Shirt size={32} strokeWidth={1.5} className="mb-3 text-line" />
          <p className="text-base font-medium text-ink">{items.length === 0 ? 'No items yet' : 'Nothing matches'}</p>
          <p className="text-sm mt-1">{items.length === 0 ? 'Add your first piece to get started' : 'Try a different filter or search'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map(item => (
            <ClothingCard key={item.id} item={item} onOpen={() => setSelected(item)} />
          ))}
        </div>
      )}

      {showAdd && <AddItemModal onAdded={handleAdded} onClose={() => setShowAdd(false)} />}
      {selected && (
        <ItemDetailModal
          item={selected}
          onClose={() => setSelected(null)}
          onDelete={handleDelete}
          onUpdated={handleUpdated}
        />
      )}
    </div>
  );
}

function ClothingCard({ item, onOpen }: { item: ClothingItem; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group relative text-left bg-white rounded-lg overflow-hidden border border-line shadow-sm hover:shadow-md hover:border-olive-tint transition-all"
    >
      <div className="aspect-square overflow-hidden bg-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.imageDataUrl} alt={item.name} className="w-full h-full object-cover" />
      </div>
      <div className="p-3">
        <p className="font-medium text-sm text-ink truncate">{item.name}</p>
        <p className="text-xs text-ash capitalize">{item.category}</p>
        <div className="flex items-center justify-between mt-2">
          <div className="flex gap-1">
            {item.colors.slice(0, 3).map((hex, i) => (
              <div
                key={i}
                className="w-4 h-4 rounded-full border border-line"
                style={{ backgroundColor: hex }}
                title={item.colorNames[i]}
              />
            ))}
          </div>
          <span className="text-[11px] font-medium text-ash">
            {item.timesWorn > 0 ? `${item.timesWorn}× worn` : 'New'}
          </span>
        </div>
      </div>
    </button>
  );
}

function ItemDetailModal({ item, onClose, onDelete, onUpdated }: {
  item: ClothingItem;
  onClose: () => void;
  onDelete: (id: string) => void;
  onUpdated: (item: ClothingItem) => void;
}) {
  const [name, setName] = useState(item.name);
  const [brand, setBrand] = useState(item.brand ?? '');
  const [notes, setNotes] = useState(item.notes ?? '');
  const [category, setCategory] = useState<ClothingCategory>(item.category);
  const [seasons, setSeasons] = useState<Season[]>(item.season);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [justWore, setJustWore] = useState(false);

  const dirty =
    name !== item.name || brand !== (item.brand ?? '') || notes !== (item.notes ?? '') ||
    category !== item.category || seasons.join() !== item.season.join();

  const toggleSeason = (s: Season) =>
    setSeasons(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const handleWore = async () => {
    setBusy(true);
    const updated = await recordWear(item.id);
    setBusy(false);
    if (updated) {
      onUpdated(updated);
      setJustWore(true);
      setTimeout(() => setJustWore(false), 1500);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const updated: ClothingItem = { ...item, name: name.trim(), brand, notes, category, season: seasons };
    await updateClothingItem(updated);
    setBusy(false);
    onUpdated(updated);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-4">
      <div className="bg-white rounded-lg w-full max-w-md max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-line sticky top-0 bg-white z-10">
          <h2 className="text-lg font-semibold">Item Details</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-mist rounded-full">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="aspect-square rounded-lg overflow-hidden bg-mist">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.imageDataUrl} alt={item.name} className="w-full h-full object-cover" />
          </div>

          {/* Wear tracking */}
          <div className="flex items-center justify-between bg-olive-tint rounded-lg p-4">
            <div>
              <p className="text-2xl font-bold text-olive-dark">{item.timesWorn}×</p>
              <p className="text-xs text-olive">{relativeWorn(item.lastWorn)}</p>
            </div>
            <button
              onClick={handleWore}
              disabled={busy}
              className="flex items-center gap-2 bg-olive text-white px-4 py-2.5 rounded-md font-medium hover:bg-olive-dark transition-colors disabled:opacity-50"
            >
              {justWore ? <Check size={18} /> : <Shirt size={18} />}
              {justWore ? 'Logged!' : 'I wore this today'}
            </button>
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Brand</label>
            <input
              value={brand}
              onChange={e => setBrand(e.target.value)}
              placeholder="e.g. Uniqlo"
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-2 block">Category</label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`text-xs py-2 px-2 rounded-md border transition-colors capitalize ${
                    category === cat ? 'bg-olive text-white border-olive' : 'border-line hover:border-olive text-ash'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-2 block">Seasons</label>
            <div className="flex gap-2">
              {(['spring', 'summer', 'fall', 'winter'] as Season[]).map(s => (
                <button
                  key={s}
                  onClick={() => toggleSeason(s)}
                  className={`flex-1 text-xs py-2 rounded-md border transition-colors capitalize ${
                    seasons.includes(s) ? 'bg-olive text-white border-olive' : 'border-line hover:border-olive text-ash'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Notes</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive resize-none"
            />
          </div>

          {dirty && (
            <button
              onClick={handleSave}
              disabled={busy || !name.trim()}
              className="w-full bg-olive text-white py-3 rounded-md font-medium disabled:opacity-50 hover:bg-olive-dark transition-colors flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
              Save Changes
            </button>
          )}

          <button
            onClick={() => confirmDelete ? onDelete(item.id) : setConfirmDelete(true)}
            onBlur={() => setConfirmDelete(false)}
            className={`w-full py-3 rounded-md font-medium transition-colors flex items-center justify-center gap-2 ${
              confirmDelete ? 'bg-red-600 text-white' : 'text-red-500 hover:bg-red-50'
            }`}
          >
            <Trash2 size={18} />
            {confirmDelete ? 'Tap again to delete' : 'Delete item'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AddItemModal({ onAdded, onClose }: { onAdded: (item: ClothingItem) => void; onClose: () => void }) {
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<ClothingCategory>('other');
  const [colors, setColors] = useState<string[]>([]);
  const [colorNames, setColorNames] = useState<string[]>([]);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [seasonsTouched, setSeasonsTouched] = useState(false);
  const [reading, setReading] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      setImageDataUrl(dataUrl);
      setReady(false);
      setReading(true);
      try {
        const colorResult = await extractColors(dataUrl);
        const names = colorResult.map(c => c.name);
        setColors(colorResult.map(c => c.hex));
        setColorNames(names);
        if (!seasonsTouched) setSeasons(inferSeasons(category, names));
        setReady(true);
      } finally {
        setReading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Auto-guess category from whatever the user types (name / brand).
  const applyText = (text: string) => {
    const guess = guessCategory(text);
    if (guess && guess !== category) {
      setCategory(guess);
      if (!seasonsTouched) setSeasons(inferSeasons(guess, colorNames));
    }
  };

  const handleName = (value: string) => {
    setName(value);
    applyText(`${value} ${brand}`);
  };

  const pickCategory = (cat: ClothingCategory) => {
    setCategory(cat);
    if (!seasonsTouched) setSeasons(inferSeasons(cat, colorNames));
  };

  const toggleSeason = (s: Season) => {
    setSeasonsTouched(true);
    setSeasons(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const handleSave = async () => {
    if (!imageDataUrl || !name.trim()) return;
    setSaving(true);
    const item: ClothingItem = {
      id: crypto.randomUUID(),
      name: name.trim(),
      brand,
      notes,
      category,
      colors,
      colorNames,
      season: seasons,
      imageDataUrl,
      uploadedAt: new Date().toISOString(),
      timesWorn: 0,
    };
    await addClothingItem(item);
    onAdded(item);
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-4">
      <div className="bg-white rounded-lg w-full max-w-md max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-line sticky top-0 bg-white z-10">
          <h2 className="text-lg font-semibold">Add New Item</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-mist rounded-full">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Photo area */}
          <div className="relative aspect-square bg-paper border-2 border-dashed border-line rounded-lg overflow-hidden flex items-center justify-center">
            {imageDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={imageDataUrl} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center text-center text-ash px-6">
                <Camera size={28} strokeWidth={1.5} className="mb-2 text-line" />
                <p className="text-sm">Take a photo or choose one from your library</p>
              </div>
            )}
            {reading && (
              <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-2">
                <Loader2 className="animate-spin text-olive" size={28} />
                <p className="text-sm text-ash font-medium">Reading colors…</p>
              </div>
            )}
            {ready && !reading && (
              <div className="absolute top-2 right-2 bg-green-500 text-white rounded-full p-1">
                <Check size={14} />
              </div>
            )}
          </div>

          {/* Capture buttons — camera opens the rear camera on phones */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => cameraRef.current?.click()}
              className="flex items-center justify-center gap-2 py-2.5 border border-line rounded-md text-sm font-medium text-ink hover:border-olive transition-colors"
            >
              <Camera size={16} /> Take Photo
            </button>
            <button
              onClick={() => libraryRef.current?.click()}
              className="flex items-center justify-center gap-2 py-2.5 border border-line rounded-md text-sm font-medium text-ink hover:border-olive transition-colors"
            >
              <ImageIcon size={16} /> Library
            </button>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImage} />
            <input ref={libraryRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
          </div>

          {/* Detected colors */}
          {colors.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-ash">Detected colors:</span>
              {colors.map((hex, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded-full border border-line" style={{ backgroundColor: hex }} />
                  <span className="text-xs text-ash">{colorNames[i]}</span>
                </div>
              ))}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Name *</label>
            <input
              value={name}
              onChange={e => handleName(e.target.value)}
              placeholder="e.g. Blue Oxford Shirt"
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive"
            />
            <p className="text-[11px] text-ash mt-1">We&apos;ll auto-pick a category from the name — tweak it below if needed.</p>
          </div>

          {/* Brand */}
          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Brand (optional)</label>
            <input
              value={brand}
              onChange={e => { setBrand(e.target.value); }}
              placeholder="e.g. Uniqlo"
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive"
            />
          </div>

          {/* Category */}
          <div>
            <label className="text-xs font-medium text-ash mb-2 block">Category</label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => pickCategory(cat)}
                  className={`text-xs py-2 px-2 rounded-md border transition-colors capitalize ${
                    category === cat
                      ? 'bg-olive text-white border-olive'
                      : 'border-line hover:border-olive text-ash'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Seasons */}
          <div>
            <label className="text-xs font-medium text-ash mb-2 block">Seasons</label>
            <div className="flex gap-2">
              {(['spring', 'summer', 'fall', 'winter'] as Season[]).map(s => (
                <button
                  key={s}
                  onClick={() => toggleSeason(s)}
                  className={`flex-1 text-xs py-2 rounded-md border transition-colors capitalize ${
                    seasons.includes(s)
                      ? 'bg-olive text-white border-olive'
                      : 'border-line hover:border-olive text-ash'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any extra details..."
              rows={2}
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive resize-none"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={!imageDataUrl || !name.trim() || saving}
            className="w-full bg-olive text-white py-3 rounded-md font-medium disabled:opacity-50 hover:bg-olive-dark transition-colors flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
            {saving ? 'Saving...' : 'Add to Closet'}
          </button>
        </div>
      </div>
    </div>
  );
}
