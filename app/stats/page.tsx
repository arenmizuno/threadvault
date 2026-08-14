'use client';

import { useState, useEffect } from 'react';
import { Loader2, BarChart3, Shirt, Layers, Check, Tag } from 'lucide-react';
import { ClothingItem, getAllClothes } from '@/lib/db';

export default function StatsPage() {
  const [clothes, setClothes] = useState<ClothingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllClothes().then(setClothes).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-olive" size={32} />
    </div>
  );

  if (clothes.length === 0) return (
    <div className="flex flex-col items-center text-center py-20 text-ash">
      <BarChart3 size={32} strokeWidth={1.5} className="mb-3 text-line" />
      <p className="text-base font-medium text-ink">No data yet</p>
      <p className="text-sm mt-1">Add items to see your style stats</p>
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

  // Wear insights
  const totalWears = clothes.reduce((sum, c) => sum + (c.timesWorn || 0), 0);
  const neverWorn = clothes.filter(c => (c.timesWorn || 0) === 0);
  const mostWorn = [...clothes]
    .filter(c => (c.timesWorn || 0) > 0)
    .sort((a, b) => b.timesWorn - a.timesWorn)
    .slice(0, 4);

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
        <h1 className="text-2xl font-bold text-ink">Style Stats</h1>
        <p className="text-sm text-ash">{clothes.length} items in your vault</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total items', value: clothes.length, icon: Shirt },
          { label: 'Categories', value: Object.keys(categoryCount).length, icon: Layers },
          { label: 'Total wears', value: totalWears, icon: Check },
          { label: 'Brands', value: new Set(clothes.map(c => c.brand).filter(Boolean)).size, icon: Tag },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-panel rounded-lg border border-line p-4">
            <Icon size={18} strokeWidth={1.75} className="text-olive mb-3" />
            <div className="text-2xl font-semibold text-ink tnum">{value}</div>
            <div className="text-xs text-ash mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Category breakdown */}
      <div className="bg-white rounded-lg border border-line p-5">
        <h2 className="text-sm font-semibold text-ink mb-4 uppercase tracking-wide">By Category</h2>
        <div className="space-y-3">
          {sortedCategories.map(([cat, count]) => (
            <div key={cat} className="flex items-center gap-3">
              <span className="text-sm text-ash capitalize w-24">{cat}</span>
              <div className="flex-1 bg-mist rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full bg-olive transition-all"
                  style={{ width: `${(count / maxCount) * 100}%` }}
                />
              </div>
              <span className="text-sm font-medium text-ink w-6 text-right tnum">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Color palette */}
      <div className="bg-white rounded-lg border border-line p-5">
        <h2 className="text-sm font-semibold text-ink mb-4 uppercase tracking-wide">Your Color Palette</h2>
        <div className="flex gap-3 flex-wrap">
          {sortedColors.map(([name, { count, hex }]) => (
            <div key={name} className="flex flex-col items-center gap-1">
              <div
                className="w-10 h-10 rounded-full border-2 border-white shadow-md"
                style={{ backgroundColor: hex }}
                title={name}
              />
              <span className="text-xs text-ash">{name}</span>
              <span className="text-xs font-medium text-ink">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Season spread */}
      <div className="bg-white rounded-lg border border-line p-5">
        <h2 className="text-sm font-semibold text-ink mb-4 uppercase tracking-wide">Season Spread</h2>
        <div className="grid grid-cols-4 gap-3">
          {['spring', 'summer', 'fall', 'winter'].map(season => (
            <div key={season} className="bg-mist rounded-md p-3 text-center">
              <div className="text-xl font-semibold text-ink tnum">{seasonCount[season] || 0}</div>
              <div className="text-xs capitalize mt-0.5 text-ash">{season}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Wear insights */}
      <div className="bg-white rounded-lg border border-line p-5">
        <h2 className="text-sm font-semibold text-ink mb-4 uppercase tracking-wide">Most Worn</h2>
        {mostWorn.length === 0 ? (
          <p className="text-sm text-ash">Tap “I wore this today” on an item to start tracking wears.</p>
        ) : (
          <div className="flex gap-3 overflow-x-auto">
            {mostWorn.map(item => (
              <div key={item.id} className="flex-shrink-0 text-center relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageDataUrl} alt={item.name} className="w-20 h-20 object-cover rounded-md border border-line" />
                <span className="absolute -top-1.5 -right-1.5 bg-olive text-white text-xs font-bold rounded-full px-1.5 py-0.5 shadow">
                  {item.timesWorn}×
                </span>
                <p className="text-xs text-ash mt-1 w-20 truncate">{item.name}</p>
              </div>
            ))}
          </div>
        )}
        {neverWorn.length > 0 && (
          <p className="text-xs text-ash mt-4">
{neverWorn.length} item{neverWorn.length === 1 ? '' : 's'} you haven&apos;t worn yet — maybe give {neverWorn.length === 1 ? 'it' : 'them'} a spin.
          </p>
        )}
      </div>

      {/* Recent additions */}
      <div className="bg-white rounded-lg border border-line p-5">
        <h2 className="text-sm font-semibold text-ink mb-4 uppercase tracking-wide">Recently Added</h2>
        <div className="flex gap-3 overflow-x-auto">
          {recent.map(item => (
            <div key={item.id} className="flex-shrink-0 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageDataUrl} alt={item.name} className="w-20 h-20 object-cover rounded-md border border-line" />
              <p className="text-xs text-ash mt-1 w-20 truncate">{item.name}</p>
              <p className="text-xs text-ash">{new Date(item.uploadedAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly growth */}
      {months.length > 1 && (
        <div className="bg-white rounded-lg border border-line p-5">
          <h2 className="text-sm font-semibold text-ink mb-4 uppercase tracking-wide">Items Added Over Time</h2>
          <div className="flex items-end gap-2 h-24">
            {months.map(([month, count]) => {
              const maxM = Math.max(...months.map(m => m[1]));
              return (
                <div key={month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-medium text-ink">{count}</span>
                  <div
                    className="w-full bg-olive rounded-t-lg"
                    style={{ height: `${(count / maxM) * 64}px` }}
                  />
                  <span className="text-xs text-ash rotate-45 origin-left">{month.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
