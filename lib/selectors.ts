/**
 * GOOGLE MAPS DOM SELECTORS
 *
 * Strategy (priority order):
 *   1. aria-* attributes  — Google's accessibility layer, very stable
 *   2. data-* attributes  — tied to functionality, moderately stable
 *   3. Semantic class names — semi-stable
 *   4. Obfuscated class names — change most frequently, last resort
 *
 * Each selector group is an array; trySelectors() tries them in order.
 *
 * NOTE: All extraction happens on `document` (not a scoped sub-element)
 * because Google Maps renders the detail panel as the main page content.
 * The detail panel selector is only used to WAIT for load, not to scope queries.
 */

export const SELECTORS = {

  // ── RESULTS SIDEBAR ──────────────────────────────────────────────────────

  /**
   * The scrollable container in the left sidebar that holds all listing cards.
   */
  RESULTS_FEED: [
    'div[role="feed"]',
    'div[aria-label*="Results for"]',
    'div[aria-label*="Search results"]',
    '.m6QErb[aria-label]',
  ],

  /**
   * End-of-results sentinel — visible when all listings are loaded.
   */
  END_OF_RESULTS: [
    '.HlvSq',
    '[jslog*="17839"]',
    'span.HlvSq',
    'p.fontBodyMedium span',
  ],

  // ── DETAIL PANEL LOAD SENTINEL ────────────────────────────────────────────

  /**
   * Used ONLY to detect that the detail panel has loaded.
   * We do NOT scope extraction to this element — we use document.
   */
  DETAIL_PANEL: [
    'h1.DUwDvf',
    'h1[class*="fontHeadline"]',
    '[data-attrid="title"]',
    'h1',
  ],

  // ── BUSINESS FIELDS (extracted from document) ─────────────────────────────

  /**
   * Business name — h1 at top of detail panel.
   *
   * Current Google Maps DOM (2025):
   *   <h1 class="DUwDvf lfPIob">Hotel name</h1>
   */
  BUSINESS_NAME: [
    'h1.DUwDvf',
    'h1[class*="fontHeadline"]',
    'h1[data-attrid="title"]',
    '[data-attrid="title"]',
    'h1',
  ],

  /**
   * Star rating.
   *
   * Current DOM: <span aria-label="4.5 stars">4.5</span>
   * or: <div class="F7nice"><span>4.5</span><span aria-label="11,097 reviews">...</span></div>
   */
  RATING: [
    'span[aria-label*=" stars"]',
    'span[aria-label*=" star"]',
    '.F7nice span:first-child',
    '.MW4etd',
    'span.ceNzKf',
  ],

  /**
   * Review count.
   *
   * Current DOM: <span aria-label="11,097 reviews">(11,097)</span>
   * or wrapped in: <button aria-label="11,097 reviews">
   */
  REVIEW_COUNT: [
    'span[aria-label*=" reviews"]',
    'button[aria-label*=" reviews"]',
    '.F7nice span[aria-label]',
    '.UY7F9',
    'span[aria-label*=" Reviews"]',
  ],

  /**
   * Business category/type — appears below the name.
   *
   * Current DOM: <button class="DkEaL">Hotel</button>
   * or: <span class="mgr77e"><span>Hotel</span></span>
   */
  CATEGORY: [
    'button.DkEaL',
    '.DkEaL',
    'button[jsaction*="category"]',
    '[data-attrid="subtitle"]',
    '.skqShb span:first-child',
  ],

  /**
   * Full postal address.
   *
   * Current DOM uses data-item-id="address":
   *   <div data-item-id="address"><div class="Io6YTe">123 Main St</div></div>
   * Or tooltip approach:
   *   <button data-tooltip="Copy address"><div class="Io6YTe">...</div></button>
   */
  ADDRESS: [
    '[data-item-id="address"] .Io6YTe',
    'button[data-tooltip="Copy address"] .Io6YTe',
    '[data-item-id="address"] .fontBodyMedium',
    'button[aria-label*="Address"] .Io6YTe',
    '.rogA2c [data-item-id="address"]',
    // Fallback: any div with Io6YTe class that looks like an address
    '.Io6YTe',
  ],

  /**
   * Phone number.
   *
   * Current DOM: <div data-item-id="phone:tel:+91..."><div class="Io6YTe">+91 000 000 0000</div></div>
   */
  PHONE: [
    '[data-item-id^="phone:tel:"] .Io6YTe',
    'button[data-tooltip="Copy phone number"] .Io6YTe',
    'button[aria-label*="Phone"] .Io6YTe',
    '[data-attrid*="phone"] .Io6YTe',
  ],

  /**
   * Business website (anchor).
   *
   * Current DOM: <a data-item-id="authority" href="...">Visit website</a>
   */
  WEBSITE: [
    'a[data-item-id="authority"]',
    'a[data-tooltip="Open website"]',
    '[data-attrid="web_site"] a',
    'a[aria-label*="website" i]',
    'a[jsaction*="website"]',
  ],

  /**
   * Price range.
   * Appears inline after category in the subtitle area.
   */
  PRICE_RANGE: [
    'span[aria-label*="Price"]',
    '[aria-label*="price" i]',
    '.mgr77e span[aria-label]',
  ],

  /**
   * Opening hours.
   * The hours table is inside a collapsible — it may already be expanded.
   * Each row: <tr><td>Monday</td><td>8 AM–9 PM</td></tr>
   */
  HOURS_ROWS: [
    'table.WgFkxc tr',
    '.t39EBf table tr',
    'tr[aria-label]',
  ],

  /**
   * Hours toggle button — click to expand hours if not shown.
   */
  HOURS_TOGGLE: [
    '[data-item-id="oh"] button',
    'button[aria-label*="hours" i]',
    '[jsaction*="openhours"]',
    '.t39EBf button',
  ],

  /**
   * Business description / editorial summary.
   */
  DESCRIPTION: [
    '[data-attrid="description"] span',
    '.PYvSYb',
    '.MyEned',
    'div[aria-label*="About"] p',
  ],

  /**
   * Photos count.
   */
  PHOTOS_COUNT: [
    'button[aria-label*="photo" i]',
    'button[aria-label*="Photo" i]',
    '[data-photo-count]',
    '.ZKCDEc span',
  ],
};

/**
 * Try multiple selectors in priority order.
 * Returns the first matching element's text content (or specified attribute).
 */
export function trySelectors(
  root: Element | Document,
  selectors: string[],
  attribute?: string
): string {
  for (const sel of selectors) {
    try {
      const el = root.querySelector(sel);
      if (el) {
        if (attribute) {
          const val = el.getAttribute(attribute);
          if (val) return val.trim();
        }
        const text = el.textContent?.trim();
        if (text) return text;
      }
    } catch {
      // Bad selector syntax — skip
    }
  }
  return "";
}

/**
 * Try multiple selectors, returning the matched element (or null).
 */
export function trySelectorsEl(
  root: Element | Document,
  selectors: string[]
): Element | null {
  for (const sel of selectors) {
    try {
      const el = root.querySelector(sel);
      if (el) return el;
    } catch {
      continue;
    }
  }
  return null;
}
