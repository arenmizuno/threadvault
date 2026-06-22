'use client';

import { useState, useEffect } from 'react';
import { Loader2, MapPin, RefreshCw } from 'lucide-react';
import { getWeather, WeatherData } from '@/lib/weather';
import { ClothingItem, Outfit, getAllClothes, getAllOutfits } from '@/lib/db';

const CONDITION_TIPS: Record<WeatherData['condition'], { emoji: string; tip: string; seasons: string[]; categories: string[] }> = {
  hot:   { emoji: '🔥', tip: 'It\'s hot out! Go light and breezy.', seasons: ['summer'], categories: ['tops', 'bottoms', 'dresses', 'shoes'] },
  warm:  { emoji: '😎', tip: 'Perfect weather — almost anything works!', seasons: ['spring', 'summer'], categories: ['tops', 'bottoms', 'dresses', 'shoes', 'accessories'] },
  cool:  { emoji: '🍂', tip: 'Grab a light layer.', seasons: ['fall', 'spring'], categories: ['tops', 'bottoms', 'outerwear', 'shoes'] },
  cold:  { emoji: '🧣', tip: 'Bundle up! Time for layers.', seasons: ['winter', 'fall'], categories: ['tops', 'bottoms', 'outerwear', 'shoes'] },
  rainy: { emoji: '☔', tip: 'Don\'t forget rain-friendly shoes!', seasons: ['spring', 'fall'], categories: ['tops', 'bottoms', 'outerwear', 'shoes'] },
  snowy: { emoji: '❄️', tip: 'Warmth first — style second.', seasons: ['winter'], categories: ['tops', 'bottoms', 'outerwear', 'shoes'] },
};

export default function WeatherPage() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [clothes, setClothes] = useState<ClothingItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoadingWeather(true);
    setError(null);
    const [w, c, o] = await Promise.all([getWeather(), getAllClothes(), getAllOutfits()]);
    if (!w) setError('Could not get location. Please allow location access.');
    setWeather(w);
    setClothes(c);
    setOutfits(o);
    setLoadingWeather(false);
  };

  useEffect(() => { load(); }, []);

  const condition = weather?.condition;
  const tips = condition ? CONDITION_TIPS[condition] : null;

  const suggestedOutfits = outfits.filter(o => {
    if (!tips) return false;
    return o.season.some(s => tips.seasons.includes(s));
  }).slice(0, 3);

  const suggestedItems = clothes.filter(c => {
    if (!tips) return false;
    return tips.categories.includes(c.category) && c.season.some(s => tips.seasons.includes(s));
  }).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">What to Wear</h1>
        <button onClick={load} className="p-2 hover:bg-gray-100 rounded-full transition-colors" disabled={loadingWeather}>
          <RefreshCw size={18} className={`text-gray-500 ${loadingWeather ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Weather card */}
      {loadingWeather ? (
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-8 flex items-center justify-center">
          <Loader2 className="animate-spin text-white" size={32} />
        </div>
      ) : error ? (
        <div className="bg-gray-100 rounded-3xl p-8 text-center text-gray-500">
          <p className="text-4xl mb-2">📍</p>
          <p>{error}</p>
        </div>
      ) : weather && tips ? (
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-6 text-white">
          <div className="flex items-center gap-2 text-indigo-200 text-sm mb-4">
            <MapPin size={14} />
            <span>{weather.city}</span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-6xl font-bold">{weather.temp}°C</div>
              <div className="text-indigo-200 mt-1">{weather.description}</div>
            </div>
            <div className="text-7xl">{weather.icon}</div>
          </div>
          <div className="mt-4 bg-white/20 rounded-2xl p-3">
            <p className="text-sm font-medium">{tips.emoji} {tips.tip}</p>
          </div>
        </div>
      ) : null}

      {/* Suggested outfits */}
      {suggestedOutfits.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Saved Outfits for Today</h2>
          <div className="grid grid-cols-1 gap-3">
            {suggestedOutfits.map(outfit => {
              const items = outfit.itemIds.map(id => clothes.find(c => c.id === id)).filter(Boolean) as ClothingItem[];
              return (
                <div key={outfit.id} className="bg-white rounded-2xl border border-gray-100 p-4">
                  <p className="font-medium text-gray-900 mb-2">{outfit.name}</p>
                  <div className="flex gap-2 overflow-x-auto">
                    {items.map(item => (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img key={item.id} src={item.imageDataUrl} alt={item.name} className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Suggested individual items */}
      {suggestedItems.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Items From Your Closet</h2>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {suggestedItems.map(item => (
              <div key={item.id} className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageDataUrl} alt={item.name} className="w-full aspect-square object-cover rounded-xl border border-gray-100" />
                <p className="text-xs text-gray-500 mt-1 truncate">{item.name}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {!loadingWeather && !error && suggestedOutfits.length === 0 && suggestedItems.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <p className="text-4xl mb-2">👗</p>
          <p>Add items to your closet to get weather-based suggestions!</p>
        </div>
      )}
    </div>
  );
}
