'use client';

import { useState, useEffect } from 'react';
import { Plus, X, Trash2, Loader2, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { ClothingItem, Outfit, PackingList, Season, getAllClothes, getAllOutfits, getAllPackingLists, savePackingList, deletePackingList } from '@/lib/db';

const OCCASION_SEASONS: Record<string, Season[]> = {
  beach: ['summer'],
  ski: ['winter'],
  business: ['spring', 'summer', 'fall', 'winter'],
  casual: ['spring', 'summer', 'fall', 'winter'],
  formal: ['spring', 'summer', 'fall', 'winter'],
  outdoor: ['spring', 'summer', 'fall'],
  festival: ['summer', 'spring'],
};

export default function PackingPage() {
  const [lists, setLists] = useState<PackingList[]>([]);
  const [clothes, setClothes] = useState<ClothingItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [showBuilder, setShowBuilder] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllPackingLists(), getAllClothes(), getAllOutfits()])
      .then(([l, c, o]) => { setLists(l); setClothes(c); setOutfits(o); })
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    await deletePackingList(id);
    setLists(prev => prev.filter(l => l.id !== id));
  };

  const handleSaved = (list: PackingList) => {
    setLists(prev => [list, ...prev]);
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
          <h1 className="text-2xl font-bold text-gray-900">Packing Lists</h1>
          <p className="text-sm text-gray-500">{lists.length} lists</p>
        </div>
        <button
          onClick={() => setShowBuilder(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Plus size={18} /> New List
        </button>
      </div>

      {lists.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-5xl mb-3">🧳</div>
          <p className="text-lg font-medium">No packing lists yet</p>
          <p className="text-sm">Create a list for your next trip</p>
        </div>
      ) : (
        <div className="space-y-4">
          {lists.map(list => (
            <PackingListCard key={list.id} list={list} clothes={clothes} outfits={outfits} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {showBuilder && (
        <PackingBuilder
          clothes={clothes}
          outfits={outfits}
          onSaved={handleSaved}
          onClose={() => setShowBuilder(false)}
        />
      )}
    </div>
  );
}

function PackingListCard({ list, clothes, outfits, onDelete }: {
  list: PackingList; clothes: ClothingItem[]; outfits: Outfit[]; onDelete: (id: string) => void
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const selectedOutfits = list.outfitIds.map(id => outfits.find(o => o.id === id)).filter(Boolean) as Outfit[];
  const extraItems = list.extraItemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-4 flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">{list.name}</h3>
          <p className="text-sm text-gray-500">{list.tripDays} days · {list.occasion} · {list.outfitIds.length} outfits</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => confirm ? onDelete(list.id) : setConfirm(true)}
            onBlur={() => setConfirm(false)}
            className="p-1.5 hover:bg-red-50 hover:text-red-500 rounded-full transition-colors"
          >
            {confirm ? <Check size={16} /> : <Trash2 size={16} className="text-gray-400" />}
          </button>
          <button onClick={() => setExpanded(!expanded)} className="p-1.5 hover:bg-gray-100 rounded-full">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 p-4 space-y-4">
          {selectedOutfits.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Outfits</p>
              <div className="space-y-2">
                {selectedOutfits.map(outfit => {
                  const items = outfit.itemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];
                  return (
                    <div key={outfit.id} className="flex items-center gap-3">
                      <div className="flex -space-x-2">
                        {items.slice(0, 3).map(item => (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img key={item.id} src={item.imageDataUrl} alt={item.name} className="w-10 h-10 rounded-full object-cover border-2 border-white" />
                        ))}
                      </div>
                      <span className="text-sm text-gray-700">{outfit.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {extraItems.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Extra Items</p>
              <div className="flex gap-2 flex-wrap">
                {extraItems.map(item => (
                  <div key={item.id} className="flex items-center gap-1.5 bg-gray-50 rounded-full px-3 py-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.imageDataUrl} alt={item.name} className="w-5 h-5 rounded-full object-cover" />
                    <span className="text-xs text-gray-600">{item.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PackingBuilder({ clothes, outfits, onSaved, onClose }: {
  clothes: ClothingItem[]; outfits: Outfit[];
  onSaved: (list: PackingList) => void; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [tripDays, setTripDays] = useState(3);
  const [occasion, setOccasion] = useState('casual');
  const [selectedOutfitIds, setSelectedOutfitIds] = useState<string[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [autoSuggested, setAutoSuggested] = useState(false);

  const suggestPacking = () => {
    const targetSeasons = OCCASION_SEASONS[occasion] ?? ['spring', 'summer', 'fall', 'winter'];
    const suitableOutfits = outfits.filter(o => o.season.some(s => targetSeasons.includes(s)));
    const picked = suitableOutfits.slice(0, Math.min(tripDays + 1, suitableOutfits.length));
    setSelectedOutfitIds(picked.map(o => o.id));

    // Add shoes and accessories as extras
    const extras = clothes.filter(c =>
      (c.category === 'accessories' || c.category === 'shoes') &&
      c.season.some(s => targetSeasons.includes(s))
    ).slice(0, 4);
    setSelectedItemIds(extras.map(c => c.id));
    setAutoSuggested(true);
  };

  const toggleOutfit = (id: string) => {
    setSelectedOutfitIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleItem = (id: string) => {
    setSelectedItemIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSave = async () => {
    if (!name) return;
    setSaving(true);
    const list: PackingList = {
      id: crypto.randomUUID(),
      name,
      tripDays,
      occasion,
      outfitIds: selectedOutfitIds,
      extraItemIds: selectedItemIds,
      createdAt: new Date().toISOString(),
    };
    await savePackingList(list);
    onSaved(list);
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold">New Packing List</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-full"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1 block">Trip Name *</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. NYC Weekend Trip"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Days</label>
              <input
                type="number"
                min={1}
                max={30}
                value={tripDays}
                onChange={e => setTripDays(Number(e.target.value))}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>
            <div className="flex-1">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Occasion</label>
              <select
                value={occasion}
                onChange={e => setOccasion(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
              >
                {Object.keys(OCCASION_SEASONS).map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={suggestPacking}
            disabled={outfits.length === 0}
            className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-indigo-300 text-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-50 transition-colors disabled:opacity-50"
          >
            🧳 Auto-Suggest for {tripDays} Days
          </button>

          {outfits.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 mb-2 block">
                Outfits ({selectedOutfitIds.length} selected)
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {outfits.map(outfit => {
                  const selected = selectedOutfitIds.includes(outfit.id);
                  const items = outfit.itemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];
                  return (
                    <button
                      key={outfit.id}
                      onClick={() => toggleOutfit(outfit.id)}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-xl border transition-all text-left ${
                        selected ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex -space-x-1">
                        {items.slice(0, 3).map(item => (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img key={item.id} src={item.imageDataUrl} alt={item.name} className="w-8 h-8 rounded-full object-cover border-2 border-white" />
                        ))}
                      </div>
                      <span className="text-sm text-gray-700 flex-1">{outfit.name}</span>
                      {selected && <Check size={16} className="text-indigo-500 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {clothes.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 mb-2 block">
                Extra Items ({selectedItemIds.length} selected)
              </label>
              <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                {clothes.map(item => {
                  const selected = selectedItemIds.includes(item.id);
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
                      {selected && (
                        <div className="absolute top-0.5 right-0.5 bg-indigo-500 text-white rounded-full p-0.5">
                          <Check size={8} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={!name || saving}
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-medium disabled:opacity-50 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {saving ? 'Saving...' : 'Save Packing List'}
          </button>
        </div>
      </div>
    </div>
  );
}
