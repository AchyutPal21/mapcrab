import { useState, useEffect } from "react";
import {
  watchScrapeState,
  watchResults,
  getFieldConfigs,
  getScrapeConfig,
  DEFAULT_STATE,
} from "@/lib/storage";
import type { ScrapeState, FieldConfig, StoredResults, ScrapeConfig } from "@/lib/types";
import { Header }        from "./components/Header";
import { FieldToggles }  from "./components/FieldToggles";
import { SettingsPanel } from "./components/SettingsPanel";
import { ScrapeControls } from "./components/ScrapeControls";
import { ProgressPanel } from "./components/ProgressPanel";
import { LogConsole }    from "./components/LogConsole";
import { ExportButtons } from "./components/ExportButtons";

export default function App() {
  const [state,   setState]   = useState<ScrapeState>(DEFAULT_STATE);
  const [results, setResults] = useState<StoredResults>({ records: [], searchQuery: "", exportedAt: null });
  const [fields,  setFields]  = useState<FieldConfig[]>([]);
  const [config,  setConfig]  = useState<ScrapeConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [onMaps,  setOnMaps]  = useState(false);

  useEffect(() => {
    async function hydrate() {
      const [st, res, flds, cfg] = await Promise.all([
        browser.runtime.sendMessage({ type: "GET_STATE" }),
        browser.runtime.sendMessage({ type: "GET_RESULTS" }),
        getFieldConfigs(),
        getScrapeConfig(),
      ]);
      setState((st as ScrapeState) ?? DEFAULT_STATE);
      setResults((res as StoredResults) ?? { records: [], searchQuery: "", exportedAt: null });
      setFields(flds);
      setConfig(cfg);
      setLoading(false);
    }

    void hydrate();

    // Check if current tab is on Google Maps
    browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      const url = tabs[0]?.url ?? "";
      setOnMaps(url.includes("google.com/maps") || url.includes("maps.google.com"));
    });

    // Subscribe to live storage updates (no polling needed)
    const unwatchState   = watchScrapeState(s => setState(s));
    const unwatchResults = watchResults(r => setResults(r));
    return () => {
      unwatchState();
      unwatchResults();
    };
  }, []);

  const handleStart = async () => {
    if (!config) return;
    const enabledFields = fields.filter(f => f.enabled).map(f => f.key);
    if (enabledFields.length === 0) {
      alert("Please enable at least one field before scraping.");
      return;
    }
    await browser.runtime.sendMessage({
      type:   "START_SCRAPE",
      config: { ...config, enabledFields },
    });
  };

  const handleStop = async () => {
    await browser.runtime.sendMessage({ type: "STOP_SCRAPE" });
  };

  const handleClear = async () => {
    await browser.runtime.sendMessage({ type: "CLEAR_RESULTS" });
  };

  const handleExportCSV = async () => {
    const enabledFields = fields.filter(f => f.enabled).map(f => f.key);
    await browser.runtime.sendMessage({ type: "EXPORT_CSV", fields: enabledFields });
  };

  const handleExportJSON = async () => {
    const enabledFields = fields.filter(f => f.enabled).map(f => f.key);
    await browser.runtime.sendMessage({ type: "EXPORT_JSON", fields: enabledFields });
  };

  if (loading) {
    return (
      <div className="w-[380px] h-48 bg-slate-900 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-500">
          <div className="w-4 h-4 border-2 border-slate-600 border-t-emerald-500 rounded-full animate-spin" />
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    );
  }

  const isRunning  = state.status === "running";
  const hasResults = results.records.length > 0;

  return (
    <div className="w-[380px] bg-slate-900 text-white p-4 space-y-3 min-h-[500px]">
      <Header recordCount={results.records.length} />

      {/* Not on Maps warning */}
      {!onMaps && !isRunning && (
        <div className="bg-amber-900/20 border border-amber-700/40 rounded-lg p-3">
          <p className="text-amber-400 text-xs font-semibold">Not on Google Maps</p>
          <p className="text-amber-300/60 text-xs mt-0.5">
            Open Google Maps and search for businesses (e.g. "hotels in Puri"), then click Start Scraping.
          </p>
        </div>
      )}

      {/* Running view */}
      {isRunning ? (
        <>
          <ProgressPanel state={state} />
          <ScrapeControls status={state.status} onStart={handleStart} onStop={handleStop} />
          <LogConsole logs={state.logs} />
        </>
      ) : (
        <>
          {/* Idle / complete / stopped / error view */}
          {config && (
            <SettingsPanel config={config} onChange={setConfig} />
          )}

          <FieldToggles fields={fields} onChange={setFields} />

          <ScrapeControls
            status={state.status}
            onStart={handleStart}
            onStop={handleStop}
            disabled={!onMaps}
          />

          {/* Error message */}
          {state.status === "error" && state.errorMessage && (
            <div className="bg-red-900/20 border border-red-700/40 rounded-lg p-3">
              <p className="text-red-400 text-xs font-semibold">Error</p>
              <p className="text-red-300/70 text-xs mt-0.5">{state.errorMessage}</p>
            </div>
          )}

          {/* Completion summary */}
          {state.status === "complete" && (
            <div className="bg-emerald-900/20 border border-emerald-700/40 rounded-lg p-3">
              <p className="text-emerald-400 text-xs font-semibold">
                Scraping complete — {state.totalFound} records collected
              </p>
            </div>
          )}

          {/* Export section (visible when there are results) */}
          {hasResults && (
            <ExportButtons
              count={results.records.length}
              onExportCSV={handleExportCSV}
              onExportJSON={handleExportJSON}
              onClear={handleClear}
            />
          )}

          {/* Log console shown when stopped/complete/error too */}
          {state.logs.length > 0 && (
            <LogConsole logs={state.logs} />
          )}
        </>
      )}
    </div>
  );
}
