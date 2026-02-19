import { useEffect, useState } from "react";
import type { ScrapeState } from "@/lib/types";

interface Props {
  state: ScrapeState;
}

export function ProgressPanel({ state }: Props) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!state.startedAt) return;
    const interval = setInterval(() => {
      setElapsed(Math.round((Date.now() - (state.startedAt ?? Date.now())) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [state.startedAt]);

  const hasTotal  = state.totalInList > 0;
  const percent   = hasTotal
    ? Math.min(100, Math.round((state.totalFound / state.totalInList) * 100))
    : null;

  const formatTime = (s: number) => {
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  };

  return (
    <div className="bg-slate-800 rounded-lg p-3 space-y-2.5">
      {/* Status row */}
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
        <span className="text-sm text-emerald-400 font-semibold">Scraping in progress</span>
        <span className="ml-auto text-xs text-slate-500 font-mono">
          {formatTime(elapsed)}
        </span>
      </div>

      {/* Count row */}
      <div className="flex justify-between items-center">
        <span className="text-xs text-slate-300">
          <span className="text-white font-semibold text-sm">{state.totalFound}</span>
          {hasTotal && (
            <span className="text-slate-500"> / {state.totalInList}</span>
          )}
          {" "}scraped
        </span>
        {percent !== null && (
          <span className="text-xs text-slate-400">{percent}%</span>
        )}
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
        {percent !== null ? (
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        ) : (
          <div className="h-full bg-emerald-500/60 rounded-full animate-pulse w-full" />
        )}
      </div>

      {/* Current business name */}
      {state.currentName && (
        <p className="text-xs text-slate-500 truncate">
          Last scraped:{" "}
          <span className="text-slate-300">{state.currentName}</span>
        </p>
      )}
    </div>
  );
}
