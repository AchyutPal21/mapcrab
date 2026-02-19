import { storage } from "wxt/storage";
import type {
  ScrapeConfig,
  ScrapeState,
  StoredResults,
  FieldConfig,
  BusinessRecord,
} from "./types";
import { DEFAULT_SCRAPE_CONFIG, DEFAULT_FIELDS } from "./types";

const KEYS = {
  CONFIG:  "local:scrape_config",
  STATE:   "local:scrape_state",
  RESULTS: "local:scrape_results",
  FIELDS:  "sync:field_configs",
} as const;

// ── Default state ────────────────────────────────────────────────────────────

export const DEFAULT_STATE: ScrapeState = {
  status:       "idle",
  totalFound:   0,
  totalInList:  -1,
  currentName:  "",
  logs:         [],
  errorMessage: null,
  searchQuery:  "",
  startedAt:    null,
};

// ── Scrape config ────────────────────────────────────────────────────────────

export async function getScrapeConfig(): Promise<ScrapeConfig> {
  return (await storage.getItem<ScrapeConfig>(KEYS.CONFIG)) ?? { ...DEFAULT_SCRAPE_CONFIG };
}

export async function setScrapeConfig(config: ScrapeConfig): Promise<void> {
  await storage.setItem(KEYS.CONFIG, config);
}

// ── Scrape state ─────────────────────────────────────────────────────────────

export async function getScrapeState(): Promise<ScrapeState> {
  return (await storage.getItem<ScrapeState>(KEYS.STATE)) ?? { ...DEFAULT_STATE };
}

export async function setScrapeState(state: ScrapeState): Promise<void> {
  await storage.setItem(KEYS.STATE, state);
}

export async function resetScrapeState(): Promise<void> {
  await storage.setItem(KEYS.STATE, { ...DEFAULT_STATE });
}

// ── Results ──────────────────────────────────────────────────────────────────

export async function getStoredResults(): Promise<StoredResults> {
  return (await storage.getItem<StoredResults>(KEYS.RESULTS)) ?? {
    records:     [],
    searchQuery: "",
    exportedAt:  null,
  };
}

export async function appendRecord(record: BusinessRecord): Promise<void> {
  const current = await getStoredResults();
  current.records.push(record);
  await storage.setItem(KEYS.RESULTS, current);
}

export async function clearResults(): Promise<void> {
  await storage.setItem(KEYS.RESULTS, {
    records:     [],
    searchQuery: "",
    exportedAt:  null,
  });
}

// ── Field configs ─────────────────────────────────────────────────────────────

export async function getFieldConfigs(): Promise<FieldConfig[]> {
  return (await storage.getItem<FieldConfig[]>(KEYS.FIELDS)) ?? [...DEFAULT_FIELDS];
}

export async function setFieldConfigs(fields: FieldConfig[]): Promise<void> {
  await storage.setItem(KEYS.FIELDS, fields);
}

// ── Live watchers for popup reactive UI ──────────────────────────────────────

export function watchScrapeState(callback: (state: ScrapeState) => void): () => void {
  return storage.watch<ScrapeState>(KEYS.STATE, (newState) => {
    if (newState) callback(newState);
  });
}

export function watchResults(callback: (results: StoredResults) => void): () => void {
  return storage.watch<StoredResults>(KEYS.RESULTS, (newResults) => {
    if (newResults) callback(newResults);
  });
}
