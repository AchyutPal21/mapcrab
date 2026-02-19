interface Props {
  recordCount: number;
}

export function Header({ recordCount }: Props) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <img src="/crab.svg" alt="MapCrab" className="w-8 h-8" />
        <div>
          <h1 className="text-base font-bold text-white leading-tight">MapCrab</h1>
          <p className="text-xs text-slate-500 leading-tight">Google Maps Scraper</p>
        </div>
      </div>
      {recordCount > 0 && (
        <div className="bg-emerald-500/20 border border-emerald-500/30 rounded-full px-3 py-1">
          <span className="text-emerald-400 text-xs font-semibold">
            {recordCount} records
          </span>
        </div>
      )}
    </div>
  );
}
