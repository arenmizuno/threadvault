'use client';

import { useState, useEffect } from 'react';
import { Plus, X, Trash2, Check, Loader2, Shirt, Layers } from 'lucide-react';
import { ClothingItem, Outfit, Season, getAllClothes, getAllOutfits, saveOutfit, deleteOutfit, recordOutfitWear, setItemEmbedding } from '@/lib/db';
import { loadVibeModel, embedText, embedImage, buildFit, MODEL_ID } from '@/lib/vibe';
import { suggestOutfit as llmSuggestOutfit } from '@/lib/stylist';
import { getWeather } from '@/lib/weather';

const VIBE_EXAMPLES = ['what to wear today', 'night out in the city', 'gym then brunch', 'first day at a new job', 'beach vacation'];

const OCCASIONS = ['casual', 'work', 'formal', 'date', 'sport', 'party', 'other'];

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

  const handleWore = async (outfit: Outfit) => {
    const { outfit: updatedOutfit, items } = await recordOutfitWear(outfit);
    setOutfits(prev => prev.map(o => (o.id === updatedOutfit.id ? updatedOutfit : o)));
    // Reflect the bumped item wear counts locally too.
    setClothes(prev => prev.map(c => items.find(i => i.id === c.id) ?? c));
  };

  // Merge freshly-embedded items back into local state so we don't recompute.
  const handleClothesUpdated = (updated: ClothingItem[]) => {
    const map = new Map(updated.map(i => [i.id, i]));
    setClothes(prev => prev.map(c => map.get(c.id) ?? c));
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-olive" size={32} />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Outfits</h1>
          <p className="text-sm text-ash">{outfits.length} saved outfits</p>
        </div>
        <button
          onClick={() => setShowBuilder(true)}
          className="flex items-center gap-2 bg-olive text-white px-4 py-2 rounded-md font-medium hover:bg-olive-dark transition-colors shadow-sm"
        >
          <Plus size={18} /> Build Outfit
        </button>
      </div>

      <VibeStylist clothes={clothes} onClothesUpdated={handleClothesUpdated} onOutfitSaved={handleSaved} />

      {outfits.length === 0 ? (
        <div className="flex flex-col items-center text-center py-20 text-ash">
          <Layers size={32} strokeWidth={1.5} className="mb-3 text-line" />
          <p className="text-base font-medium text-ink">No outfits yet</p>
          <p className="text-sm mt-1">Combine your clothes into saved looks</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {outfits.map(outfit => (
            <OutfitCard key={outfit.id} outfit={outfit} clothes={clothes} onDelete={handleDelete} onWore={handleWore} />
          ))}
        </div>
      )}

      {showBuilder && (
        <OutfitBuilder clothes={clothes} onSaved={handleSaved} onClose={() => setShowBuilder(false)} />
      )}
    </div>
  );
}

function VibeStylist({ clothes, onClothesUpdated, onOutfitSaved }: {
  clothes: ClothingItem[];
  onClothesUpdated: (items: ClothingItem[]) => void;
  onOutfitSaved: (outfit: Outfit) => void;
}) {
  const [vibe, setVibe] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [result, setResult] = useState<{ items: ClothingItem[]; name: string; why?: string; match?: number } | null>(null);
  const [weatherLine, setWeatherLine] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  // Phrases that mean "dress me for the weather" rather than a style vibe.
  const WEATHER_INTENT = /\b(weather|today|tonight|outside|forecast|temperature|degrees?|cold|hot|chilly|rain|rainy|snow|snowy|wind|windy|humid|sunny|cloudy)\b/i;

  // Vibe path: CLIP matches the typed mood to the user's clothes.
  const runVibe = async (query: string) => {
    await loadVibeModel(setStatus);

    // Backfill CLIP embeddings for any item that doesn't have one yet.
    const need = clothes.filter(c => !c.embedding || c.embModel !== MODEL_ID);
    const updated: ClothingItem[] = [];
    for (let i = 0; i < need.length; i++) {
      setStatus(`Analyzing your closet… ${i + 1}/${need.length}`);
      const embedding = await embedImage(need[i].imageDataUrl);
      await setItemEmbedding(need[i].id, embedding, MODEL_ID);
      updated.push({ ...need[i], embedding, embModel: MODEL_ID });
    }
    if (updated.length) onClothesUpdated(updated);

    const merged = clothes.map(c => updated.find(u => u.id === c.id) ?? c);
    setStatus('Matching the vibe…');
    const fit = buildFit(await embedText(query), merged);
    if (!fit) { setError('Could not build a fit from your closet yet — add a few more pieces.'); return; }
    setResult({ items: fit.items, name: query.slice(0, 60), match: fit.match });
  };

  // Weather path: fetch current conditions, let the on-device LLM reason about them.
  const runWeather = async () => {
    setStatus('Checking the weather…');
    const w = await getWeather();
    if (!w) { setError('Couldn’t get your location — allow location access and try again.'); return; }
    setWeatherLine(`${w.city} · ${w.temp}°C, ${w.description}`);
    const context = `Current weather: ${w.temp}°C, ${w.description} (${w.condition}) in ${w.city}. Choose an outfit appropriate for this weather.`;
    const sugg = await llmSuggestOutfit(clothes, context, setStatus);
    const items = sugg.itemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];
    if (items.length === 0) { setError('Could not build a weather-ready look yet — add a few more pieces.'); return; }
    setResult({ items, name: `${w.condition} in ${w.city}`, why: sugg.why });
  };

  const run = async (mode: 'vibe' | 'weather', query = '') => {
    if (busy) return;
    if (clothes.length < 2) { setError('Add a couple of clothes to your closet first.'); return; }
    setBusy(true); setError(''); setResult(null); setSaved(false); setWeatherLine('');
    try {
      // Typing a weather question re-routes to the weather path automatically.
      if (mode === 'weather' || WEATHER_INTENT.test(query)) await runWeather();
      else await runVibe(query);
    } catch (e) {
      console.error(e);
      setError('The AI stylist failed to load. Check your connection and try again.');
    } finally {
      setBusy(false); setStatus('');
    }
  };

  const generate = (text: string) => {
    const query = text.trim();
    if (query) run('vibe', query);
  };

  const saveResult = async () => {
    if (!result) return;
    const seasons = Array.from(new Set(result.items.flatMap(i => i.season))) as Season[];
    const outfit: Outfit = {
      id: crypto.randomUUID(),
      name: result.name || 'Stylist fit',
      itemIds: result.items.map(i => i.id),
      occasion: 'other',
      season: seasons.length ? seasons : ['all'],
      notes: result.why ?? (weatherLine || `Styled for “${result.name}”`),
      createdAt: new Date().toISOString(),
      timesWorn: 0,
    };
    await saveOutfit(outfit);
    onOutfitSaved(outfit);
    setSaved(true);
    setResult(null);
    setVibe('');
  };

  return (
    <div className="bg-panel rounded-lg border border-line p-5">
      <h2 className="font-semibold text-ink mb-1">Ask your stylist</h2>
      <p className="text-xs text-ash mb-4">
        Describe a vibe, or ask what to wear today. Runs on your device.
      </p>

      <div className="flex gap-2">
        <input
          value={vibe}
          onChange={e => setVibe(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') generate(vibe); }}
          placeholder="e.g. cozy autumn coffee run"
          disabled={busy}
          className="flex-1 px-3 py-2.5 rounded-md text-sm text-ink bg-white border border-line focus:outline-none focus:ring-2 focus:ring-olive disabled:opacity-60"
        />
        <button
          onClick={() => generate(vibe)}
          disabled={busy || !vibe.trim()}
          className="flex items-center gap-1.5 whitespace-nowrap bg-olive text-white px-4 py-2.5 rounded-md text-sm font-semibold hover:bg-olive-dark transition-colors disabled:opacity-60"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          {busy ? 'Working' : 'Make it'}
        </button>
      </div>

      {!busy && !result && (
        <div className="flex gap-1.5 flex-wrap mt-3">
          {VIBE_EXAMPLES.map(ex => (
            <button
              key={ex}
              onClick={() => { setVibe(ex); generate(ex); }}
              className="text-xs bg-mist hover:bg-olive-tint text-ash hover:text-olive-dark transition-colors px-2.5 py-1 rounded-md"
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      {busy && status && (
        <p className="text-xs text-ash mt-3 flex items-center gap-2">
          <Loader2 size={12} className="animate-spin" /> {status}
        </p>
      )}

      {error && <p className="text-xs text-ash bg-mist rounded-md px-3 py-2 mt-3">{error}</p>}
      {saved && <p className="text-xs text-olive-dark bg-olive-tint rounded-md px-3 py-2 mt-3 flex items-center gap-1.5"><Check size={14} /> Saved to your outfits below.</p>}

      {result && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-ink">Your fit</span>
            {result.match != null && (
              <span className="text-xs font-medium bg-olive-tint text-olive-dark px-2 py-0.5 rounded-md tnum">
                {result.match}% match
              </span>
            )}
          </div>
          {weatherLine && <p className="text-xs text-ash -mt-2 mb-3">{weatherLine}</p>}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {result.items.map(item => (
              <div key={item.id} className="flex-shrink-0 text-center w-20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageDataUrl} alt={item.name} className="w-20 h-20 object-cover rounded-md border border-line" />
                <p className="text-xs text-ash mt-1 truncate">{item.name}</p>
              </div>
            ))}
          </div>
          {result.why && <p className="text-xs text-ash italic mt-3">{result.why}</p>}
          <div className="flex gap-2 mt-3">
            <button
              onClick={saveResult}
              className="flex-1 flex items-center justify-center gap-1.5 bg-olive text-white py-2 rounded-md text-sm font-medium hover:bg-olive-dark transition-colors"
            >
              <Check size={16} /> Save as outfit
            </button>
            <button
              onClick={() => setResult(null)}
              className="px-4 py-2 rounded-md text-sm font-medium text-ash hover:bg-mist transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OutfitCard({ outfit, clothes, onDelete, onWore }: {
  outfit: Outfit; clothes: ClothingItem[]; onDelete: (id: string) => void; onWore: (outfit: Outfit) => void | Promise<void>;
}) {
  const items = outfit.itemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];
  const [confirm, setConfirm] = useState(false);
  const [wearing, setWearing] = useState(false);
  const [justWore, setJustWore] = useState(false);

  const handleWore = async () => {
    setWearing(true);
    await onWore(outfit);
    setWearing(false);
    setJustWore(true);
    setTimeout(() => setJustWore(false), 1500);
  };

  return (
    <div className="bg-white rounded-lg border border-line shadow-sm p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-ink">{outfit.name}</h3>
          {outfit.occasion && (
            <span className="text-xs text-ash">
              {outfit.occasion}
            </span>
          )}
        </div>
        <button
          onClick={() => confirm ? onDelete(outfit.id) : setConfirm(true)}
          onBlur={() => setConfirm(false)}
          className="p-1.5 hover:bg-red-50 hover:text-red-500 rounded-full transition-colors"
        >
          {confirm ? <Check size={16} /> : <Trash2 size={16} className="text-ash" />}
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map(item => (
          <div key={item.id} className="flex-shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageDataUrl}
              alt={item.name}
              className="w-20 h-20 object-cover rounded-md border border-line"
            />
            <p className="text-xs text-ash text-center mt-1 w-20 truncate">{item.name}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-1 flex-wrap">
        {outfit.season.map(s => (
          <span key={s} className="text-xs bg-mist text-ash px-2 py-0.5 rounded-full capitalize">{s}</span>
        ))}
      </div>

      {outfit.notes && <p className="text-xs text-ash italic">{outfit.notes}</p>}

      <div className="flex items-center justify-between pt-1 border-t border-line">
        <span className="text-xs text-ash">
          {outfit.timesWorn > 0 ? `Worn ${outfit.timesWorn}×` : 'Not worn yet'}
        </span>
        <button
          onClick={handleWore}
          disabled={wearing}
          className="flex items-center gap-1.5 text-xs font-medium bg-olive-tint text-olive px-3 py-1.5 rounded-full hover:bg-olive-tint transition-colors disabled:opacity-50"
        >
          {wearing ? <Loader2 size={14} className="animate-spin" /> : justWore ? <Check size={14} /> : <Shirt size={14} />}
          {justWore ? 'Logged!' : 'Wore this today'}
        </button>
      </div>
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
  const [suggestStatus, setSuggestStatus] = useState('');
  const [suggestWhy, setSuggestWhy] = useState('');

  const toggleItem = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleSeason = (s: Season) => {
    setSeasons(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const suggestOutfit = async () => {
    if (suggesting || clothes.length < 2) return;
    setSuggesting(true);
    setSuggestWhy('');
    try {
      const seasonText = seasons.length && seasons.length < 4 ? ` for ${seasons.join('/')}` : '';
      const context = `A ${occasion} outfit${seasonText}.`;
      const result = await llmSuggestOutfit(clothes, context, setSuggestStatus);
      setSelectedIds(result.itemIds);
      setSuggestWhy(result.why);
      if (!name) setName(`${occasion.charAt(0).toUpperCase() + occasion.slice(1)} Look`);
    } catch {
      setSuggestWhy('');
    } finally {
      setSuggesting(false);
      setSuggestStatus('');
    }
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
      <div className="bg-white rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-line">
          <h2 className="text-lg font-semibold">Build an Outfit</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-mist rounded-full">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <button
            onClick={suggestOutfit}
            disabled={suggesting || clothes.length < 2}
            className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-olive text-olive rounded-md text-sm font-medium hover:bg-olive-tint transition-colors disabled:opacity-50"
          >
            {suggesting && <Loader2 size={16} className="animate-spin" />}
            {suggesting ? (suggestStatus || 'Styling…') : 'Suggest an Outfit for Me'}
          </button>
          {suggestWhy && (
            <p className="text-xs text-ash italic -mt-2">{suggestWhy}</p>
          )}

          <div>
            <label className="text-xs font-medium text-ash mb-2 block">Select items ({selectedIds.length} selected)</label>
            <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto">
              {clothes.map(item => {
                const selected = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleItem(item.id)}
                    className={`relative rounded-md overflow-hidden border-2 transition-all ${
                      selected ? 'border-olive ring-2 ring-olive-tint' : 'border-line hover:border-line'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.imageDataUrl} alt={item.name} className="w-full aspect-square object-cover" />
                    <p className="text-xs text-center py-1 text-ash truncate px-1">{item.name}</p>
                    {selected && (
                      <div className="absolute top-1 right-1 bg-olive text-white rounded-full p-0.5">
                        <Check size={10} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-1 block">Outfit Name *</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Sunday Brunch Look"
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-ash mb-2 block">Occasion</label>
            <div className="flex gap-2 flex-wrap">
              {OCCASIONS.map(occ => (
                <button
                  key={occ}
                  onClick={() => setOccasion(occ)}
                  className={`text-xs py-1.5 px-3 rounded-md border transition-colors capitalize ${
                    occasion === occ ? 'bg-olive text-white border-olive' : 'border-line hover:border-olive text-ash'
                  }`}
                >
                  {occ}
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
              placeholder="When to wear this..."
              rows={2}
              className="w-full px-3 py-2.5 border border-line rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-olive resize-none"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={!name || selectedIds.length === 0 || saving}
            className="w-full bg-olive text-white py-3 rounded-md font-medium disabled:opacity-50 hover:bg-olive-dark transition-colors flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {saving ? 'Saving...' : 'Save Outfit'}
          </button>
        </div>
      </div>
    </div>
  );
}
