// ── Field configuration ────────────────────────────────────────────────────

export type FieldKey =
  | "businessName"
  | "rating"
  | "reviewCount"
  | "address"
  | "phone"
  | "website"
  | "email"
  | "category"
  | "openingHours"
  | "mapsUrl"
  | "latLng"
  | "priceRange"
  | "description"
  | "photosCount";

export interface FieldConfig {
  key: FieldKey;
  label: string;
  enabled: boolean;
  description: string;
}

export const DEFAULT_FIELDS: FieldConfig[] = [
  { key: "businessName", label: "Business Name",   enabled: true,  description: "Official business name" },
  { key: "rating",       label: "Rating",          enabled: true,  description: "Star rating (1.0–5.0)" },
  { key: "reviewCount",  label: "No. of Reviews",  enabled: true,  description: "Total review count" },
  { key: "address",      label: "Address",         enabled: true,  description: "Full postal address" },
  { key: "phone",        label: "Phone",           enabled: true,  description: "Phone number" },
  { key: "website",      label: "Website",         enabled: true,  description: "Business website URL" },
  { key: "email",        label: "Email",           enabled: false, description: "Email (if listed)" },
  { key: "category",     label: "Category",        enabled: true,  description: "Business category/type" },
  { key: "openingHours", label: "Opening Hours",   enabled: false, description: "Full weekly schedule" },
  { key: "mapsUrl",      label: "Google Maps URL", enabled: true,  description: "Direct Maps link" },
  { key: "latLng",       label: "Lat/Long",        enabled: false, description: "GPS coordinates from URL" },
  { key: "priceRange",   label: "Price Range",     enabled: false, description: "Price level ($ – $$$$)" },
  { key: "description",  label: "Description",     enabled: false, description: "Business description" },
  { key: "photosCount",  label: "Photos Count",    enabled: false, description: "Number of uploaded photos" },
];

// ── Scraped business record ────────────────────────────────────────────────

export interface BusinessRecord {
  businessName:  string;
  rating:        string;
  reviewCount:   string;
  address:       string;
  phone:         string;
  website:       string;
  email:         string;
  category:      string;
  openingHours:  string;
  mapsUrl:       string;
  latLng:        string;
  priceRange:    string;
  description:   string;
  photosCount:   string;
  scrapedAt:     string;
}

// ── Scraping configuration ─────────────────────────────────────────────────

export interface ScrapeConfig {
  enabledFields:  FieldKey[];
  delayMs:        number;
  maxResults:     number;
  enableDedup:    boolean;
  retryAttempts:  number;
}

export const DEFAULT_SCRAPE_CONFIG: ScrapeConfig = {
  enabledFields:  DEFAULT_FIELDS.filter(f => f.enabled).map(f => f.key),
  delayMs:        500,
  maxResults:     0,
  enableDedup:    true,
  retryAttempts:  2,
};

// ── Scraper state machine ──────────────────────────────────────────────────

export type ScrapeStatus =
  | "idle"
  | "running"
  | "stopped"
  | "complete"
  | "error";

export interface LogEntry {
  timestamp: number;
  level:     "info" | "warn" | "error";
  message:   string;
}

export interface ScrapeState {
  status:       ScrapeStatus;
  totalFound:   number;
  totalInList:  number;
  currentName:  string;
  logs:         LogEntry[];
  errorMessage: string | null;
  searchQuery:  string;
  startedAt:    number | null;
}

// ── Stored results ─────────────────────────────────────────────────────────

export interface StoredResults {
  records:     BusinessRecord[];
  searchQuery: string;
  exportedAt:  number | null;
}

// ── Message types ─────────────────────────────────────────────────────────

export type MessageType =
  // Popup → Background
  | { type: "START_SCRAPE";  config: ScrapeConfig }
  | { type: "STOP_SCRAPE" }
  | { type: "GET_STATE" }
  | { type: "GET_RESULTS" }
  | { type: "CLEAR_RESULTS" }
  | { type: "EXPORT_CSV";  fields: FieldKey[] }
  | { type: "EXPORT_JSON"; fields: FieldKey[] }
  // Background → Content
  | { type: "BEGIN_SCRAPE"; config: ScrapeConfig }
  | { type: "ABORT_SCRAPE" }
  // Background → Content (Phase 2 extraction request)
  | { type: "EXTRACT_NOW" }
  // Content → Background
  | { type: "HREFS_COLLECTED"; hrefs: string[]; searchQuery: string }
  | { type: "RECORD_SCRAPED";  record: BusinessRecord; searchQuery?: string }
  | { type: "SCROLL_DONE";     count: number }
  | { type: "SCRAPE_ERROR";    message: string }
  | { type: "SCRAPE_COMPLETE" }
  | { type: "SCRAPE_STARTED" }
  | { type: "LOG_ENTRY"; level: "info" | "warn" | "error"; message: string };
