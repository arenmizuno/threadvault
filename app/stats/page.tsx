'use client';

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { ClothingItem, ClothingCategory, getAllClothes } from '@/lib/db';

const CATEGORY_EMOJI: Record<ClothingCategory, string> = {
  tops: '👕', bottoms: '👖', dresses: '👗', outerwear: '🧥',
  shoes: '👟', accessories: '💍', activewear: '🏃', sleepwear: '🌙', other: '📦'
};

export default function StatsPage() {
  const [clothes, setClothes] = useState<ClothingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllClothes().then(setClothes).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-indigo-500" size={32} />
    </div>
  );

  if (clothes.length === 0) return (
    <div className="text-center py-20 text-gray-400">
      <div className="text-5xl mb-3">📊</div>
      <p className="text-lg font-medium">No data yet</p>
      <p className="text-sm">Add items to see your style stats</p>
    </div>
  );

  // Category breakdown
  const categoryCount = clothes.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});

  const sortedCategories = Object.entries(categoryCount).sort((a, b) => b[1] - a[1]);
  const maxCount = sortedCategories[0]?.[1] || 1;

  // Color frequency
  const colorFreq: Record<string, { count: number; hex: string }> = {};
  for (const item of clothes) {
    item.colorNames.forEach((name, i) => {
      if (!colorFreq[name]) colorFreq[name] = { count: 0, hex: item.colors[i] };
      colorFreq[name].count++;
    });
  }
  const sortedColors = Object.entries(colorFreq).sort((a, b) => b[1].count - a[1].count).slice(0, 8);

  // Season distribution
  const seasonCount: Record<string, number> = { spring: 0, summer: 0, fall: 0, winter: 0 };
  for (const item of clothes) {
    item.season.forEach(s => { seasonCount[s] = (seasonCount[s] || 0) + 1; });
  }

  // Recent additions
  const recent = [...clothes]
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
    .slice(0, 4);

  // Timeline: items added per month
  const monthMap: Record<string, number> = {};
  for (const item of clothes) {
    const d = new Date(item.uploadedAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthMap[key] = (monthMap[key] || 0) + 1;
  }
  const months = Object.entries(monthMap).sort((a, b) => a[0].localeCompare(b[0])).slice(-6);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Style Stats</h1>
        <p className="text-sm text-gray-500">{clothes.length} items in your vault</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Items', value: clothes.length, emoji: '👗' },
          { label: 'Categories', value: Object.keys(categoryCount).length, emoji: '🗂️' },
          { label: 'Colors', value: Object.keys(colorFreq).length, emoji: '🎨' },
          { label: 'Brands', value: new Set(clothes.map(c => c.brand).filter(Boolean)).size, emoji: '🏷️' },
        ].map(({ label, value, emoji }) => (
          <div key={label} className="bg-white rounded-2xl border border-gray-100 p-4 text-center">
            <div className="text-3xl mb-1">{emoji}</div>
            <div className="text-2xl font-bold text-gray-900">{value}</div>
            <div className="text-xs text-gray-500">{label}</div>
          </div>
        ))}
      </div>

      {/* Category breakdown */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">By Category</h2>
        <div className="space-y-3">
          {sortedCategories.map(([cat, count]) => (
            <div key={cat} className="flex items-center gap-3">
              <span className="text-lg w-6">{CATEGORY_EMOJI[cat as ClothingCategory]}</span>
              <span className="text-sm text-gray-600 capitalize w-24">{cat}</span>
              <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${(count / maxCount) * 100}%` }}
                />
              </div>
              <span className="text-sm font-medium text-gray-700 w-6 text-right">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Color palette */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Your Color Palette</h2>
        <div className="flex gap-3 flex-wrap">
          {sortedColors.map(([name, { count, hex }]) => (
            <div key={name} className="flex flex-col items-center gap-1">
              <div
                className="w-10 h-10 rounded-full border-2 border-white shadow-md"
                style={{ backgroundColor: hex }}
                title={name}
              />
              <span className="text-xs text-gray-500">{name}</span>
              <span className="text-xs font-medium text-gray-700">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Season spread */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Season Spread</h2>
        <div className="grid grid-cols-4 gap-3">
          {[
            { season: 'spring', emoji: '🌸', color: 'bg-pink-100 text-pink-700' },
            { season: 'summer', emoji: '☀️', color: 'bg-yellow-100 text-yellow-700' },
            { season: 'fall',   emoji: '🍂', color: 'bg-orange-100 text-orange-700' },
            { season: 'winter', emoji: '❄️', color: 'bg-blue-100 text-blue-700' },
          ].map(({ season, emoji, color }) => (
            <div key={season} className={`${color} rounded-2xl p-3 text-center`}>
              <div className="text-2xl mb-1">{emoji}</div>
              <div className="text-xl font-bold">{seasonCount[season] || 0}</div>
              <div className="text-xs capitalize mt-0.5">{season}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent additions */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Recently Added</h2>
        <div className="flex gap-3 overflow-x-auto">
          {recent.map(item => (
            <div key={item.id} className="flex-shrink-0 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageDataUrl} alt={item.name} className="w-20 h-20 object-cover rounded-xl border border-gray-100" />
              <p className="text-xs text-gray-500 mt-1 w-20 truncate">{item.name}</p>
              <p className="text-xs text-gray-400">{new Date(item.uploadedAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly growth */}
      {months.length > 1 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Items Added Over Time</h2>
          <div className="flex items-end gap-2 h-24">
            {months.map(([month, count]) => {
              const maxM = Math.max(...months.map(m => m[1]));
              return (
                <div key={month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-medium text-gray-700">{count}</span>
                  <div
                    className="w-full bg-indigo-400 rounded-t-lg"
                    style={{ height: `${(count / maxM) * 64}px` }}
                  />
                  <span className="text-xs text-gray-400 rotate-45 origin-left">{month.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
