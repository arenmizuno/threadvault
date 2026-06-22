'use client';

import { useState, useEffect } from 'react';
import { Plus, X, Trash2, Check, Loader2, Sparkles } from 'lucide-react';
import { ClothingItem, Outfit, Season, getAllClothes, getAllOutfits, saveOutfit, deleteOutfit } from '@/lib/db';

const OCCASION_EMOJIS: Record<string, string> = {
  casual: '😎', work: '💼', formal: '🎩', date: '❤️', sport: '🏃', party: '🎉', other: '✨'
};

export default function OutfitsPage() {
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [clothes, setClothes] = useState<ClothingItem[]>([]);
  const [showBuilder, setShowBuilder] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllOutfits(), getAllClothes()])
      .then(([o, c]) => { setOutfits(o); setClothes(c); })
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    await deleteOutfit(id);
    setOutfits(prev => prev.filter(o => o.id !== id));
  };

  const handleSaved = (outfit: Outfit) => {
    setOutfits(prev => [outfit, ...prev]);
    setShowBuilder(false);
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
          <h1 className="text-2xl font-bold text-gray-900">Outfits</h1>
          <p className="text-sm text-gray-500">{outfits.length} saved outfits</p>
        </div>
        <button
          onClick={() => setShowBuilder(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Plus size={18} /> Build Outfit
        </button>
      </div>

      {outfits.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-5xl mb-3">✨</div>
          <p className="text-lg font-medium">No outfits yet</p>
          <p className="text-sm">Combine your clothes into saved looks</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {outfits.map(outfit => (
            <OutfitCard key={outfit.id} outfit={outfit} clothes={clothes} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {showBuilder && (
        <OutfitBuilder clothes={clothes} onSaved={handleSaved} onClose={() => setShowBuilder(false)} />
      )}
    </div>
  );
}

function OutfitCard({ outfit, clothes, onDelete }: {
  outfit: Outfit; clothes: ClothingItem[]; onDelete: (id: string) => void
}) {
  const items = outfit.itemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">{outfit.name}</h3>
          {outfit.occasion && (
            <span className="text-xs text-gray-500">
              {OCCASION_EMOJIS[outfit.occasion] ?? '✨'} {outfit.occasion}
            </span>
          )}
        </div>
        <button
          onClick={() => confirm ? onDelete(outfit.id) : setConfirm(true)}
          onBlur={() => setConfirm(false)}
          className="p-1.5 hover:bg-red-50 hover:text-red-500 rounded-full transition-colors"
        >
          {confirm ? <Check size={16} /> : <Trash2 size={16} className="text-gray-400" />}
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map(item => (
          <div key={item.id} className="flex-shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageDataUrl}
              alt={item.name}
              className="w-20 h-20 object-cover rounded-xl border border-gray-100"
            />
            <p className="text-xs text-gray-500 text-center mt-1 w-20 truncate">{item.name}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-1">
        {outfit.season.map(s => (
          <span key={s} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full capitalize">{s}</span>
        ))}
      </div>

      {outfit.notes && <p className="text-xs text-gray-400 italic">{outfit.notes}</p>}
    </div>
  );
}

function OutfitBuilder({ clothes, onSaved, onClose }: {
  clothes: ClothingItem[];
  onSaved: (outfit: Outfit) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('casual');
  const [seasons, setSeasons] = useState<Season[]>(['spring', 'summer', 'fall', 'winter']);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  const toggleItem = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleSeason = (s: Season) => {
    setSeasons(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const suggestOutfit = () => {
    setSuggesting(true);
    setTimeout(() => {
      // Simple rule-based suggestion: one top, one bottom (or dress), one outerwear/shoes
      const tops = clothes.filter(c => c.category === 'tops');
      const bottoms = clothes.filter(c => c.category === 'bottoms');
      const dresses = clothes.filter(c => c.category === 'dresses');
      const shoes = clothes.filter(c => c.category === 'shoes');
      const outerwear = clothes.filter(c => c.category === 'outerwear');

      const pick = <T,>(arr: T[]): T | undefined => arr[Math.floor(Math.random() * arr.length)];

      const ids: string[] = [];
      if (dresses.length > 0 && Math.random() > 0.5) {
        ids.push((pick(dresses) as ClothingItem).id);
      } else {
        const top = pick(tops); if (top) ids.push((top as ClothingItem).id);
        const bot = pick(bottoms); if (bot) ids.push((bot as ClothingItem).id);
      }
      const shoe = pick(shoes); if (shoe) ids.push((shoe as ClothingItem).id);
      const outer = pick(outerwear); if (outer && Math.random() > 0.5) ids.push((outer as ClothingItem).id);

      setSelectedIds(ids.filter(Boolean));
      if (!name) setName('Suggested Look');
      setSuggesting(false);
    }, 600);
  };

  const handleSave = async () => {
    if (!name || selectedIds.length === 0) return;
    setSaving(true);
    const outfit: Outfit = {
      id: crypto.randomUUID(),
      name,
      itemIds: selectedIds,
      occasion,
      season: seasons,
      notes,
      createdAt: new Date().toISOString(),
      timesWorn: 0,
    };
    await saveOutfit(outfit);
    onSaved(outfit);
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold">Build an Outfit</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-full">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <button
            onClick={suggestOutfit}
            disabled={suggesting || clothes.length < 2}
            className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-indigo-300 text-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-50 transition-colors disabled:opacity-50"
          >
            {suggesting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {suggesting ? 'Suggesting...' : 'Suggest an Outfit for Me'}
          </button>

          <div>
            <label className="text-xs font-medium text-gray-600 mb-2 block">Select items ({selectedIds.length} selected)</label>
            <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto">
              {clothes.map(item => {
                const selected = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleItem(item.id)}
                    className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                      selected ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-gray-100 hover:border-gray-300'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.imageDataUrl} alt={item.name} className="w-full aspect-square object-cover" />
                    <p className="text-xs text-center py-1 text-gray-600 truncate px-1">{item.name}</p>
                    {selected && (
                      <div className="absolute top-1 right-1 bg-indigo-500 text-white rounded-full p-0.5">
                        <Check size={10} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Outfit Name *</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Sunday Brunch Look"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 mb-2 block">Occasion</label>
            <div className="flex gap-2 flex-wrap">
              {Object.entries(OCCASION_EMOJIS).map(([occ, emoji]) => (
                <button
                  key={occ}
                  onClick={() => setOccasion(occ)}
                  className={`text-xs py-1.5 px-3 rounded-full border transition-colors capitalize ${
                    occasion === occ ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-200 hover:border-indigo-300 text-gray-600'
                  }`}
                >
                  {emoji} {occ}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 mb-2 block">Seasons</label>
            <div className="flex gap-2">
              {(['spring', 'summer', 'fall', 'winter'] as Season[]).map(s => (
                <button
                  key={s}
                  onClick={() => toggleSeason(s)}
                  className={`flex-1 text-xs py-2 rounded-xl border transition-colors capitalize ${
                    seasons.includes(s) ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-200 hover:border-indigo-300 text-gray-600'
                  }`}
                >
                  {s === 'spring' ? '🌸' : s === 'summer' ? '☀️' : s === 'fall' ? '🍂' : '❄️'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Notes</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="When to wear this..."
              rows={2}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={!name || selectedIds.length === 0 || saving}
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-medium disabled:opacity-50 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {saving ? 'Saving...' : 'Save Outfit'}
          </button>
        </div>
      </div>
    </div>
  );
}
