interface Props {
  count:        number;
  onExportCSV:  () => void;
  onExportJSON: () => void;
  onClear:      () => void;
}

export function ExportButtons({ count, onExportCSV, onExportJSON, onClear }: Props) {
  return (
    <div className="bg-slate-800 rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between mb-0.5">
        <h3 className="text-xs font-semibold text-white">Export Results</h3>
        <span className="text-xs text-slate-500">{count} records ready</span>
      </div>

      <div className="flex gap-2">
        <button
          onClick={onExportCSV}
          className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
            <path d="M14 4H10V2a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v2H2L0 8h2v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8h2l-2-4zm-4 0H6V2h4v2z"/>
          </svg>
          Download CSV
        </button>
        <button
          onClick={onExportJSON}
          className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
            <path d="M14 4H10V2a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v2H2L0 8h2v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8h2l-2-4zm-4 0H6V2h4v2z"/>
          </svg>
          Download JSON
        </button>
      </div>

      <button
        onClick={onClear}
        className="w-full py-1.5 text-slate-500 hover:text-red-400 text-xs transition-colors"
      >
        Clear results
      </button>
    </div>
  );
}
