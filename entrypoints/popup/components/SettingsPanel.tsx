import { useState } from "react";
import { setScrapeConfig } from "@/lib/storage";
import type { ScrapeConfig } from "@/lib/types";

interface Props {
  config: ScrapeConfig;
  onChange: (c: ScrapeConfig) => void;
}

export function SettingsPanel({ config, onChange }: Props) {
  const [open, setOpen] = useState(false);

  const update = async (partial: Partial<ScrapeConfig>) => {
    const updated = { ...config, ...partial };
    onChange(updated);
    await setScrapeConfig(updated);
  };

  return (
    <div className="bg-slate-800 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-300 hover:text-white transition-colors"
      >
        <span className="font-medium text-xs">Advanced Settings</span>
        <span className="text-slate-500 text-xs">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-4 border-t border-slate-700/50">
          {/* Delay slider */}
          <div className="pt-3">
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs text-slate-400">Delay between listings</label>
              <span className="text-xs text-emerald-400 font-mono">{config.delayMs}ms</span>
            </div>
            <input
              type="range"
              min={300}
              max={2000}
              step={100}
              value={config.delayMs}
              onChange={e => update({ delayMs: Number(e.target.value) })}
              className="w-full bg-slate-700 rounded-full"
            />
            <div className="flex justify-between text-xs text-slate-600 mt-0.5">
              <span>300ms (faster)</span>
              <span>2000ms (safer)</span>
            </div>
          </div>

          {/* Max results */}
          <div>
            <label className="text-xs text-slate-400 block mb-1.5">
              Max results{" "}
              <span className="text-slate-600">(0 = unlimited)</span>
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              value={config.maxResults}
              onChange={e => update({ maxResults: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-600 rounded text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Dedup toggle */}
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-xs text-slate-300">Skip duplicate businesses</p>
              <p className="text-xs text-slate-600">Filters by name + address</p>
            </div>
            <button
              onClick={() => update({ enableDedup: !config.enableDedup })}
              className={`w-8 h-4 rounded-full relative transition-colors flex-shrink-0 ${
                config.enableDedup ? "bg-emerald-500" : "bg-slate-600"
              }`}
            >
              <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
                config.enableDedup ? "translate-x-4" : "translate-x-0.5"
              }`} />
            </button>
          </label>
        </div>
      )}
    </div>
  );
}
