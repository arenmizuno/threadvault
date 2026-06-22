'use client';

import { useState, useEffect, useRef } from 'react';
import { Plus, Search, Trash2, Tag, X, Loader2, Check } from 'lucide-react';
import {
  ClothingItem, ClothingCategory, Season,
  getAllClothes, addClothingItem, deleteClothingItem
} from '@/lib/db';
import { classifyClothing, extractColors, inferSeasons } from '@/lib/classify';

const CATEGORIES: ClothingCategory[] = [
  'tops', 'bottoms', 'dresses', 'outerwear',
  'shoes', 'accessories', 'activewear', 'sleepwear', 'other'
];

const CATEGORY_EMOJI: Record<ClothingCategory, string> = {
  tops: '👕', bottoms: '👖', dresses: '👗', outerwear: '🧥',
  shoes: '👟', accessories: '💍', activewear: '🏃', sleepwear: '🌙', other: '📦'
};

export default function ClosetPage() {
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [filter, setFilter] = useState<ClothingCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllClothes().then(setItems).finally(() => setLoading(false));
  }, []);

  const filtered = items.filter(item => {
    const matchCat = filter === 'all' || item.category === filter;
    const matchSearch = !search || item.name.toLowerCase().includes(search.toLowerCase())
      || item.colorNames.join(' ').toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleDelete = async (id: string) => {
    await deleteClothingItem(id);
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const handleAdded = (item: ClothingItem) => {
    setItems(prev => [item, ...prev]);
    setShowAdd(false);
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-indigo-500" size={32} />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Closet</h1>
          <p className="text-sm text-gray-500">{items.length} items</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Plus size={18} /> Add Item
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name or color..."
          className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
        />
      </div>

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {(['all', ...CATEGORIES] as const).map(cat => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === cat
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-indigo-300'
            }`}
          >
            {cat === 'all' ? 'All' : `${CATEGORY_EMOJI[cat]} ${cat}`}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-5xl mb-3">👗</div>
          <p className="text-lg font-medium">No items yet</p>
          <p className="text-sm">Add your first piece to get started</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map(item => (
            <ClothingCard key={item.id} item={item} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {showAdd && <AddItemModal onAdded={handleAdded} onClose={() => setShowAdd(false)} />}
    </div>
  );
}

function ClothingCard({ item, onDelete }: { item: ClothingItem; onDelete: (id: string) => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="group relative bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-md transition-all">
      <div className="aspect-square overflow-hidden bg-gray-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.imageDataUrl} alt={item.name} className="w-full h-full object-cover" />
      </div>
      <div className="p-3">
        <p className="font-medium text-sm text-gray-900 truncate">{item.name}</p>
        <p className="text-xs text-gray-400 capitalize">{item.category}</p>
        <div className="flex gap-1 mt-2">
          {item.colors.slice(0, 3).map((hex, i) => (
            <div
              key={i}
              className="w-4 h-4 rounded-full border border-gray-200"
              style={{ backgroundColor: hex }}
              title={item.colorNames[i]}
            />
          ))}
        </div>
      </div>
      <button
        onClick={() => confirmDelete ? onDelete(item.id) : setConfirmDelete(true)}
        onBlur={() => setConfirmDelete(false)}
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white rounded-full p-1.5 shadow-sm border border-gray-100 hover:bg-red-50 hover:text-red-500"
      >
        {confirmDelete ? <Check size={14} /> : <Trash2 size={14} />}
      </button>
      <div className="absolute top-2 left-2">
        <span className="bg-white/90 backdrop-blur text-xs px-2 py-0.5 rounded-full text-gray-600 border border-gray-100 capitalize">
          {CATEGORY_EMOJI[item.category]}
        </span>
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
  const [classifying, setClassifying] = useState(false);
  const [classified, setClassified] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      setImageDataUrl(dataUrl);
      setClassifying(true);

      try {
        const [classResult, colorResult] = await Promise.all([
          classifyClothing(dataUrl),
          extractColors(dataUrl),
        ]);
        setCategory(classResult.category);
        setColors(colorResult.map(c => c.hex));
        setColorNames(colorResult.map(c => c.name));
        setSeasons(inferSeasons(classResult.category, colorResult.map(c => c.name)));
        if (!name) setName(classResult.rawLabel !== 'Unknown' ? classResult.rawLabel : '');
        setClassified(true);
      } finally {
        setClassifying(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleSeason = (s: Season) => {
    setSeasons(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const handleSave = async () => {
    if (!imageDataUrl || !name) return;
    setSaving(true);
    const item: ClothingItem = {
      id: crypto.randomUUID(),
      name,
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
      <div className="bg-white rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold">Add New Item</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-full">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Image upload */}
          <div
            onClick={() => fileRef.current?.click()}
            className="relative aspect-square bg-gray-50 border-2 border-dashed border-gray-200 rounded-2xl overflow-hidden cursor-pointer hover:border-indigo-300 transition-colors flex items-center justify-center"
          >
            {imageDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={imageDataUrl} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center text-gray-400">
                <div className="text-4xl mb-2">📸</div>
                <p className="text-sm">Tap to upload photo</p>
              </div>
            )}
            {classifying && (
              <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-2">
                <Loader2 className="animate-spin text-indigo-500" size={28} />
                <p className="text-sm text-gray-600 font-medium">Analyzing with AI...</p>
              </div>
            )}
            {classified && !classifying && (
              <div className="absolute top-2 right-2 bg-green-500 text-white rounded-full p-1">
                <Check size={14} />
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
          </div>

          {/* AI detected colors */}
          {colors.length > 0 && (
            <div className="flex items-center gap-2">
              <Tag size={14} className="text-gray-400" />
              <span className="text-xs text-gray-500">Detected colors:</span>
              {colors.map((hex, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className="w-4 h-4 rounded-full border border-gray-200" style={{ backgroundColor: hex }} />
                  <span className="text-xs text-gray-600">{colorNames[i]}</span>
                </div>
              ))}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Name *</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Blue Oxford Shirt"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>

          {/* Brand */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Brand (optional)</label>
            <input
              value={brand}
              onChange={e => setBrand(e.target.value)}
              placeholder="e.g. Uniqlo"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>

          {/* Category */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-2 block">Category</label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`text-xs py-2 px-2 rounded-xl border transition-colors capitalize ${
                    category === cat
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-gray-200 hover:border-indigo-300 text-gray-600'
                  }`}
                >
                  {CATEGORY_EMOJI[cat]} {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Seasons */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-2 block">Seasons</label>
            <div className="flex gap-2">
              {(['spring', 'summer', 'fall', 'winter'] as Season[]).map(s => (
                <button
                  key={s}
                  onClick={() => toggleSeason(s)}
                  className={`flex-1 text-xs py-2 rounded-xl border transition-colors capitalize ${
                    seasons.includes(s)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-gray-200 hover:border-indigo-300 text-gray-600'
                  }`}
                >
                  {s === 'spring' ? '🌸' : s === 'summer' ? '☀️' : s === 'fall' ? '🍂' : '❄️'} {s}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any extra details..."
              rows={2}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={!imageDataUrl || !name || saving}
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-medium disabled:opacity-50 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
            {saving ? 'Saving...' : 'Add to Closet'}
          </button>
        </div>
      </div>
    </div>
  );
}
