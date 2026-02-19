import type { ScrapeStatus } from "@/lib/types";

interface Props {
  status:   ScrapeStatus;
  onStart:  () => void;
  onStop:   () => void;
  disabled?: boolean;
}

export function ScrapeControls({ status, onStart, onStop, disabled }: Props) {
  const isRunning = status === "running";

  if (isRunning) {
    return (
      <button
        onClick={onStop}
        className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
      >
        <span className="w-3 h-3 bg-white rounded-sm inline-block" />
        Stop Scraping
      </button>
    );
  }

  return (
    <button
      onClick={onStart}
      disabled={disabled}
      className={`w-full py-2.5 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 ${
        disabled
          ? "bg-slate-700 text-slate-500 cursor-not-allowed"
          : "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
      }`}
    >
      {/* Play icon */}
      <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
        <path d="M2 1.5v9L10 6z" />
      </svg>
      {status === "complete" ? "Scrape Again" : status === "stopped" ? "Resume / Restart" : "Start Scraping"}
    </button>
  );
}
