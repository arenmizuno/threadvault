'use client';

import { useEffect, useState } from 'react';
import { Check, Cpu, Sparkles } from 'lucide-react';
import { STYLIST_MODELS, getStylistModel, setStylistModel, DEFAULT_STYLIST_MODEL } from '@/lib/settings';

export default function SettingsPage() {
  const [selected, setSelected] = useState(DEFAULT_STYLIST_MODEL);
  const [changed, setChanged] = useState(false);

  useEffect(() => { setSelected(getStylistModel()); }, []);

  const choose = (id: string) => {
    setStylistModel(id);
    setSelected(id);
    setChanged(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Settings</h1>
        <p className="text-sm text-ash">Tune the on-device AI</p>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Cpu size={18} className="text-olive" />
          <h2 className="font-semibold text-ink">AI stylist model</h2>
        </div>
        <p className="text-sm text-ash">
          Powers <span className="font-medium text-ink">Suggest an Outfit</span> and the{' '}
          <span className="font-medium text-ink">Ask your stylist</span> prompts. Bigger models reason
          better but download more and need a newer device. Runs entirely on your phone — nothing is uploaded.
        </p>

        <div className="space-y-2">
          {STYLIST_MODELS.map((m) => {
            const active = selected === m.id;
            return (
              <button
                key={m.id}
                onClick={() => choose(m.id)}
                className={`w-full text-left rounded-lg border p-4 transition-colors ${
                  active ? 'border-olive bg-olive-tint ring-2 ring-olive-tint' : 'border-line bg-white hover:border-olive'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-ink">{m.label}</span>
                  <span className="text-xs font-medium text-ash">{m.sizeLabel}</span>
                </div>
                <p className="text-xs text-ash mt-1 pr-6">{m.tagline}</p>
                {active && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-olive mt-2">
                    <Check size={14} /> Selected
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {changed && (
          <p className="text-xs text-ash bg-mist rounded-md px-3 py-2 flex items-center gap-2">
            <Sparkles size={14} className="text-olive" />
            Saved. The new model downloads the next time you ask for a suggestion.
          </p>
        )}
      </section>

      <section className="text-xs text-ash border-t border-line pt-4 space-y-1">
        <p>The &ldquo;describe a vibe&rdquo; feature uses a separate image model (CLIP) that isn&apos;t configurable here.</p>
        <p>All models are cached after the first download and work offline afterwards.</p>
      </section>
    </div>
  );
}
