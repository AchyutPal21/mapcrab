import type { BusinessRecord, FieldKey } from "./types";
import { csvEscape } from "./utils";

export const FIELD_LABELS: Record<FieldKey, string> = {
  businessName:  "Business Name",
  rating:        "Rating",
  reviewCount:   "Number of Reviews",
  address:       "Address",
  phone:         "Phone",
  website:       "Website",
  email:         "Email",
  category:      "Category",
  openingHours:  "Opening Hours",
  mapsUrl:       "Google Maps URL",
  latLng:        "Lat/Long",
  priceRange:    "Price Range",
  description:   "Description",
  photosCount:   "Photos Count",
};

/**
 * Generate a RFC 4180-compliant CSV string with UTF-8 BOM.
 * The BOM ensures Excel opens the file correctly with special characters.
 */
export function generateCSV(records: BusinessRecord[], fields: FieldKey[]): string {
  const BOM    = "\uFEFF";
  const header = fields.map(f => csvEscape(FIELD_LABELS[f])).join(",");
  const rows   = records.map(r =>
    fields.map(f => csvEscape((r[f] as string) ?? "")).join(",")
  );
  return BOM + [header, ...rows].join("\r\n");
}

/**
 * Generate a JSON array with human-readable field names.
 */
export function generateJSON(records: BusinessRecord[], fields: FieldKey[]): string {
  const filtered = records.map(record => {
    const obj: Record<string, string> = {};
    for (const f of fields) {
      obj[FIELD_LABELS[f]] = (record[f] as string) ?? "";
    }
    return obj;
  });
  return JSON.stringify(filtered, null, 2);
}

/**
 * Build the filename for the export.
 * Format: mapcrab_<query>_<date>.csv
 */
export function buildFilename(searchQuery: string, ext: "csv" | "json"): string {
  const safeQuery = searchQuery
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  const date = new Date().toISOString().slice(0, 10);
  return `mapcrab_${safeQuery || "export"}_${date}.${ext}`;
}
