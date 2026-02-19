import type { BusinessRecord } from "./types";
import { SELECTORS } from "./selectors";

/**
 * Extract all business fields from the Google Maps detail panel.
 *
 * IMPORTANT: Pass `document` as root — Google Maps renders the detail panel
 * as the main page content, not inside a scoped sub-element.
 *
 * Call this AFTER waitForDetailPanel() confirms the h1 is present.
 *
 * @param root    - document (always)
 * @param mapsUrl - window.location.href at time of extraction
 */
export function extractBusinessRecord(
  root: Element | Document,
  mapsUrl: string
): BusinessRecord {
  return {
    businessName:  extractBusinessName(root),
    rating:        extractRating(root),
    reviewCount:   extractReviewCount(root),
    address:       extractAddress(root),
    phone:         extractPhone(root),
    website:       extractWebsite(root),
    email:         "",
    category:      extractCategory(root),
    openingHours:  extractOpeningHours(root),
    mapsUrl:       mapsUrl,
    latLng:        extractLatLng(mapsUrl),
    priceRange:    extractPriceRange(root),
    description:   extractDescription(root),
    photosCount:   extractPhotosCount(root),
    scrapedAt:     new Date().toISOString(),
  };
}

// ── BUSINESS NAME ──────────────────────────────────────────────────────────

function extractBusinessName(root: Element | Document): string {
  for (const sel of SELECTORS.BUSINESS_NAME) {
    try {
      const el = root.querySelector(sel);
      if (el) {
        const text = el.textContent?.trim();
        if (text && text.length > 1 && text.length < 200) return text;
      }
    } catch { continue; }
  }
  return "";
}

// ── RATING ─────────────────────────────────────────────────────────────────

function extractRating(root: Element | Document): string {
  // Pattern 1: span with aria-label like "4.5 stars"
  const starSpans = root.querySelectorAll('span[aria-label]');
  for (const span of Array.from(starSpans)) {
    const label = span.getAttribute("aria-label") || "";
    const m = label.match(/^(\d+\.?\d*)\s*star/i);
    if (m) return m[1];
  }

  // Pattern 2: .F7nice container — first span is the rating number
  const f7 = root.querySelector(".F7nice");
  if (f7) {
    const first = f7.querySelector("span");
    if (first) {
      const t = first.textContent?.trim();
      if (t && /^\d+\.?\d*$/.test(t)) return t;
    }
  }

  // Pattern 3: direct class selectors
  for (const sel of [".MW4etd", "span.ceNzKf"]) {
    try {
      const el = root.querySelector(sel);
      const t  = el?.textContent?.trim();
      if (t && /^\d+\.?\d*$/.test(t)) return t;
    } catch { continue; }
  }

  return "";
}

// ── REVIEW COUNT ────────────────────────────────────────────────────────────

function extractReviewCount(root: Element | Document): string {
  // Pattern 1: span/button with aria-label like "11,097 reviews"
  const allAria = root.querySelectorAll('[aria-label]');
  for (const el of Array.from(allAria)) {
    const label = el.getAttribute("aria-label") || "";
    const m = label.match(/([\d,]+)\s*[Rr]eview/);
    if (m) return m[1].replace(/,/g, "");
  }

  // Pattern 2: .UY7F9 class (review count text like "(11,097)")
  const uy = root.querySelector(".UY7F9");
  if (uy) {
    const t = uy.textContent?.replace(/[(),\s]/g, "") || "";
    if (/^\d+$/.test(t)) return t;
  }

  return "";
}

// ── ADDRESS ─────────────────────────────────────────────────────────────────

function extractAddress(root: Element | Document): string {
  // Most reliable: data-item-id="address"
  const addrItem = root.querySelector('[data-item-id="address"]');
  if (addrItem) {
    // The .Io6YTe div inside contains the address text
    const inner = addrItem.querySelector(".Io6YTe") || addrItem.querySelector(".fontBodyMedium");
    if (inner) {
      const t = inner.textContent?.trim();
      if (t && t.length > 2) return t;
    }
    const t = addrItem.textContent?.trim();
    if (t && t.length > 2) return t;
  }

  // Fallback: button with "Copy address" tooltip
  const copyBtn = root.querySelector('button[data-tooltip="Copy address"]');
  if (copyBtn) {
    const inner = copyBtn.querySelector(".Io6YTe");
    const t = inner?.textContent?.trim() || copyBtn.textContent?.trim();
    if (t && t.length > 2) return t;
  }

  // Fallback: aria-label containing "Address"
  const ariaBtn = root.querySelector('button[aria-label*="Address"]');
  if (ariaBtn) {
    const inner = ariaBtn.querySelector(".Io6YTe");
    const t = inner?.textContent?.trim();
    if (t && t.length > 2) return t;
  }

  return "";
}

// ── PHONE ───────────────────────────────────────────────────────────────────

function extractPhone(root: Element | Document): string {
  // Most reliable: data-item-id starts with "phone:tel:"
  const phoneItem = root.querySelector('[data-item-id^="phone:tel:"]');
  if (phoneItem) {
    const inner = phoneItem.querySelector(".Io6YTe");
    const t = inner?.textContent?.trim() || phoneItem.textContent?.trim();
    if (t) return t;
  }

  // Fallback: tooltip "Copy phone number"
  const copyBtn = root.querySelector('button[data-tooltip="Copy phone number"]');
  if (copyBtn) {
    const inner = copyBtn.querySelector(".Io6YTe");
    const t = inner?.textContent?.trim();
    if (t) return t;
  }

  // Fallback: aria-label "Phone:"
  const ariaBtn = root.querySelector('button[aria-label*="Phone"]');
  if (ariaBtn) {
    const inner = ariaBtn.querySelector(".Io6YTe");
    const t = inner?.textContent?.trim();
    if (t) return t;
  }

  return "";
}

// ── WEBSITE ─────────────────────────────────────────────────────────────────

function extractWebsite(root: Element | Document): string {
  for (const sel of SELECTORS.WEBSITE) {
    try {
      const el = root.querySelector(sel);
      if (el) {
        // .href gives the absolute URL including any Google redirect wrapper
        const href = (el as HTMLAnchorElement).href || el.getAttribute("href") || "";
        if (!href) continue;

        // Google wraps links: https://www.google.com/url?q=https://example.com&...
        try {
          const u = new URL(href);
          const q = u.searchParams.get("q");
          if (q) return q;
        } catch { /* not a wrapped URL */ }

        // Return as-is if it looks like a real URL
        if (href.startsWith("http")) return href;
      }
    } catch { continue; }
  }
  return "";
}

// ── CATEGORY ────────────────────────────────────────────────────────────────

function extractCategory(root: Element | Document): string {
  for (const sel of SELECTORS.CATEGORY) {
    try {
      const el = root.querySelector(sel);
      if (el) {
        const t = el.textContent?.trim();
        // Category text is short (< 60 chars) and not empty
        if (t && t.length > 0 && t.length < 60) return t;
      }
    } catch { continue; }
  }
  return "";
}

// ── OPENING HOURS ────────────────────────────────────────────────────────────

function extractOpeningHours(root: Element | Document): string {
  // Try table rows approach
  for (const sel of SELECTORS.HOURS_ROWS) {
    try {
      const rows = root.querySelectorAll(sel);
      if (rows.length === 0) continue;
      const hours: string[] = [];
      rows.forEach((row) => {
        const cells = row.querySelectorAll("td");
        if (cells.length >= 2) {
          const day   = cells[0].textContent?.trim() || "";
          const times = cells[1].textContent?.trim() || "";
          if (day) hours.push(`${day}: ${times}`);
        }
      });
      if (hours.length > 0) return hours.join(" | ");
    } catch { continue; }
  }

  // Fallback: look for the open/closed status text + "See more hours"
  const hoursBtn = root.querySelector('[data-item-id="oh"]');
  if (hoursBtn) {
    const t = hoursBtn.textContent?.trim();
    if (t && t.length > 0 && t.length < 500) return t;
  }

  return "";
}

// ── LAT/LNG ──────────────────────────────────────────────────────────────────

function extractLatLng(url: string): string {
  // Format: @19.7966755,85.8121209,15z — most common
  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return `${atMatch[1]},${atMatch[2]}`;

  // Format: ?ll=lat,lng
  try {
    const u = new URL(url);
    const ll = u.searchParams.get("ll");
    if (ll) return ll;
  } catch { /* ignore */ }

  return "";
}

// ── PRICE RANGE ───────────────────────────────────────────────────────────────

function extractPriceRange(root: Element | Document): string {
  // Check all aria-labeled elements for price
  const allAria = root.querySelectorAll('[aria-label]');
  for (const el of Array.from(allAria)) {
    const label = el.getAttribute("aria-label") || "";
    if (/price/i.test(label) && label.length < 50) {
      return label.replace(/^price:\s*/i, "").trim();
    }
  }
  return "";
}

// ── DESCRIPTION ───────────────────────────────────────────────────────────────

function extractDescription(root: Element | Document): string {
  for (const sel of SELECTORS.DESCRIPTION) {
    try {
      const el = root.querySelector(sel);
      if (el) {
        const t = el.textContent?.trim();
        if (t && t.length > 10) return t;
      }
    } catch { continue; }
  }
  return "";
}

// ── PHOTOS COUNT ──────────────────────────────────────────────────────────────

function extractPhotosCount(root: Element | Document): string {
  for (const sel of SELECTORS.PHOTOS_COUNT) {
    try {
      const el = root.querySelector(sel);
      if (el) {
        const label = el.getAttribute("aria-label") || el.textContent || "";
        const m = label.match(/([\d,]+)\s*photo/i);
        if (m) return m[1].replace(/,/g, "");
        const dc = el.getAttribute("data-photo-count");
        if (dc) return dc;
      }
    } catch { continue; }
  }
  return "";
}
