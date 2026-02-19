import {
  getScrapeState,
  setScrapeState,
  resetScrapeState,
  getStoredResults,
  getScrapeConfig,
  appendRecord,
  clearResults,
  DEFAULT_STATE,
} from "@/lib/storage";
import { dedupKey } from "@/lib/utils";
import type { MessageType, ScrapeConfig, BusinessRecord, LogEntry } from "@/lib/types";
import { generateCSV, generateJSON, buildFilename } from "@/lib/csv-exporter";

// ── Phase 2 in-memory orchestration state ────────────────────────────────────
// The background service worker drives tab navigation for Phase 2.
// Using simple in-memory state is fine because SW lifetime covers the scrape.

interface Phase2State {
  hrefs:        string[];
  searchQuery:  string;
  config:       ScrapeConfig;
  tabId:        number;
  searchUrl:    string;
  index:        number;
  successCount: number;
  seenKeys:     string[];
  stopping:     boolean;
  processing:   boolean;   // guard against re-entrant onUpdated calls
  targetUrl:    string;    // the URL we navigated to; we only process when tab URL matches
}

let phase2: Phase2State | null = null;

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (message: unknown, _sender, sendResponse) => {
      handleMessage(message as MessageType).then(sendResponse);
      return true;
    }
  );

  // Drive Phase 2: fires each time the tab finishes loading a new URL.
  // We only act when the tab's URL matches the listing URL we navigated to,
  // and we guard against concurrent calls with the `processing` flag.
  browser.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (!phase2 || phase2.tabId !== tabId || changeInfo.status !== "complete") return;
    if (phase2.processing) return; // already handling this listing
    // Only process when the tab has landed on the expected place URL
    const tabUrl = tab.url || changeInfo.url || "";
    if (!tabUrl.includes("/maps/place/")) return;
    if (phase2.stopping) {
      await finishPhase2(true);
      return;
    }
    phase2.processing = true;
    await processCurrentListing();
  });
});

// ── MESSAGE HANDLER ───────────────────────────────────────────────────────────

async function handleMessage(message: MessageType): Promise<unknown> {
  switch (message.type) {

    case "GET_STATE":
      return await getScrapeState();

    case "GET_RESULTS":
      return await getStoredResults();

    case "CLEAR_RESULTS": {
      await clearResults();
      await resetScrapeState();
      phase2 = null;
      return { success: true };
    }

    case "START_SCRAPE": {
      await clearResults();
      await setScrapeState({
        ...DEFAULT_STATE,
        status:    "running",
        startedAt: Date.now(),
      });
      phase2 = null;

      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab  = tabs[0];

      if (!tab?.id || !tab.url?.match(/google\.com\/maps|maps\.google\.com/)) {
        await setScrapeState({
          ...(await getScrapeState()),
          status:       "error",
          errorMessage: "Navigate to a Google Maps search results page first.",
        });
        return { success: false, error: "No Google Maps tab found" };
      }

      try {
        await browser.tabs.sendMessage(tab.id, {
          type:   "BEGIN_SCRAPE",
          config: message.config,
        });
        return { success: true };
      } catch (err) {
        await setScrapeState({
          ...(await getScrapeState()),
          status:       "error",
          errorMessage: `Content script not ready: ${String(err)}. Refresh the Maps page.`,
        });
        return { success: false, error: String(err) };
      }
    }

    case "STOP_SCRAPE": {
      if (phase2) {
        // Phase 2 running — set flag; onUpdated handler will clean up
        phase2.stopping = true;
      } else {
        // Phase 1 still running — tell content script to abort
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        const tab  = tabs[0];
        if (tab?.id) {
          try { await browser.tabs.sendMessage(tab.id, { type: "ABORT_SCRAPE" }); } catch { /**/ }
        }
        const state = await getScrapeState();
        await setScrapeState({ ...state, status: "stopped", currentName: "" });
      }
      return { success: true };
    }

    case "EXPORT_CSV": {
      const results = await getStoredResults();
      if (!results.records.length) return { success: false, error: "No records to export" };
      const csv      = generateCSV(results.records, message.fields);
      const filename = buildFilename(results.searchQuery, "csv");
      const url      = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
      await browser.downloads.download({ url, filename, saveAs: false });
      return { success: true };
    }

    case "EXPORT_JSON": {
      const results  = await getStoredResults();
      if (!results.records.length) return { success: false, error: "No records to export" };
      const json     = generateJSON(results.records, message.fields);
      const filename = buildFilename(results.searchQuery, "json");
      const url      = `data:application/json;charset=utf-8,${encodeURIComponent(json)}`;
      await browser.downloads.download({ url, filename, saveAs: false });
      return { success: true };
    }

    // ── Content → Background ─────────────────────────────────────────────────

    case "SCRAPE_STARTED":
      return { success: true };

    case "HREFS_COLLECTED": {
      const { hrefs, searchQuery } = message;
      await bgLog("info", `Phase 1 complete: ${hrefs.length} listings. Starting extraction...`);

      if (hrefs.length === 0) {
        await bgLog("error", "No listings found. Search for businesses on Google Maps first.");
        const state = await getScrapeState();
        await setScrapeState({ ...state, status: "complete", currentName: "" });
        return { success: true };
      }

      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab  = tabs[0];
      if (!tab?.id) {
        await bgLog("error", "Maps tab not found for Phase 2.");
        const state = await getScrapeState();
        await setScrapeState({ ...state, status: "error", errorMessage: "Tab not found for Phase 2." });
        return { success: true };
      }

      const config = await getScrapeConfig();

      phase2 = {
        hrefs,
        searchQuery,
        config,
        tabId:        tab.id,
        searchUrl:    tab.url || "",
        index:        0,
        successCount: 0,
        seenKeys:     [],
        stopping:     false,
        processing:   false,
        targetUrl:    "",
      };

      // Navigate to first listing — onUpdated will fire when loaded
      await navigateToListing(phase2.hrefs[0]);
      return { success: true };
    }

    case "SCROLL_DONE": {
      const state = await getScrapeState();
      await setScrapeState({ ...state, totalInList: message.count });
      return { success: true };
    }

    // Legacy / direct path (Phase 2 now uses EXTRACT_NOW direct response)
    case "RECORD_SCRAPED": {
      await appendRecord(message.record);
      const state = await getScrapeState();
      await setScrapeState({
        ...state,
        totalFound:  state.totalFound + 1,
        currentName: message.record.businessName,
      });
      return { success: true };
    }

    case "SCRAPE_COMPLETE": {
      const state = await getScrapeState();
      await setScrapeState({ ...state, status: "complete", currentName: "" });
      return { success: true };
    }

    case "SCRAPE_ERROR": {
      const state = await getScrapeState();
      await setScrapeState({
        ...state,
        status:       "error",
        errorMessage: message.message,
        currentName:  "",
      });
      phase2 = null;
      return { success: true };
    }

    case "LOG_ENTRY": {
      const state = await getScrapeState();
      const entry: LogEntry = {
        timestamp: Date.now(),
        level:     message.level,
        message:   message.message,
      };
      const logs = [...state.logs, entry].slice(-100);
      await setScrapeState({ ...state, logs });
      return { success: true };
    }

    default:
      return { error: "Unknown message type" };
  }
}

// ── PHASE 2 NAVIGATION ────────────────────────────────────────────────────────

async function navigateToListing(relHref: string): Promise<void> {
  if (!phase2) return;
  const absUrl = relHref.startsWith("http")
    ? relHref
    : `https://www.google.com${relHref}`;
  phase2.targetUrl  = absUrl;
  phase2.processing = false; // reset guard for the upcoming navigation
  await bgLog("info", `[${phase2.index + 1}/${phase2.hrefs.length}] Navigating to listing...`);
  try {
    await browser.tabs.update(phase2.tabId, { url: absUrl });
  } catch (err) {
    await bgLog("error", `Tab navigation failed: ${String(err)}`);
    await finishPhase2(false);
  }
}

async function processCurrentListing(): Promise<void> {
  if (!phase2) return;

  const { tabId, index, config, searchQuery } = phase2;

  try {
    // Use scripting.executeScript instead of tabs.sendMessage to bypass BFCache
    // port-closed errors. The injected function runs directly in the page and
    // returns the extracted record — no message channel involved.
    const results = await browser.scripting.executeScript({
      target: { tabId },
      world:  "ISOLATED",
      func:   extractPageData,
    });

    const resp = results?.[0]?.result as {
      success: boolean;
      record?: BusinessRecord;
      error?: string;
    } | undefined;

    if (resp?.success && resp.record) {
      const record = resp.record;
      let skip = false;

      if (config.enableDedup) {
        const key = dedupKey(record.businessName, record.address);
        if (key && phase2.seenKeys.includes(key)) {
          await bgLog("info", `Duplicate: "${record.businessName}" — skipped.`);
          skip = true;
        } else if (key) {
          phase2.seenKeys.push(key);
        }
      }

      if (!skip) {
        await appendRecord(record);
        phase2.successCount++;

        // Persist searchQuery in results storage on first record
        if (searchQuery) {
          const stored = await getStoredResults();
          if (!stored.searchQuery) {
            stored.searchQuery = searchQuery;
            const { storage } = await import("wxt/storage");
            await storage.setItem("local:scrape_results", stored);
          }
        }

        const state = await getScrapeState();
        await setScrapeState({
          ...state,
          totalFound:  state.totalFound + 1,
          currentName: record.businessName,
          searchQuery: searchQuery || state.searchQuery,
        });
        await bgLog("info", `✓ ${record.businessName}${record.rating ? ` (${record.rating}★)` : ""}`);
      }
    } else {
      await bgLog("warn", `Listing ${index + 1}: ${resp?.error ?? "extraction returned no result"}`);
    }
  } catch (err) {
    await bgLog("error", `Listing ${index + 1} extraction error: ${String(err)}`);
  }

  // Advance index
  phase2.index++;

  if (phase2.stopping || phase2.index >= phase2.hrefs.length) {
    await finishPhase2(phase2.stopping);
    return;
  }

  // Delay before next navigation
  const delay = config.delayMs + Math.floor(Math.random() * 400);
  await new Promise(r => setTimeout(r, delay));

  await navigateToListing(phase2.hrefs[phase2.index]);
}

// ── SELF-CONTAINED PAGE EXTRACTION FUNCTION ──────────────────────────────────
// This function is injected directly into the Maps tab via scripting.executeScript.
// It MUST be completely self-contained — no closures, no imports, no module refs.
// It polls for the h1 to confirm the page has loaded, then extracts all fields.

function extractPageData(): Promise<{ success: boolean; record?: Record<string, string>; error?: string }> {
  return new Promise((resolve) => {
    const TIMEOUT  = 8000;
    const INTERVAL = 200;
    const deadline = Date.now() + TIMEOUT;

    function poll() {
      const h1 = document.querySelector("h1");
      if (h1?.textContent && h1.textContent.trim().length > 1) {
        // Extra wait for lazy-loaded fields (phone, website)
        setTimeout(() => resolve({ success: true, record: extract() }), 1200);
        return;
      }
      if (Date.now() >= deadline) {
        resolve({ success: false, error: "Timed out waiting for h1" });
        return;
      }
      setTimeout(poll, INTERVAL);
    }

    function extract(): Record<string, string> {
      const d = document;
      const url = location.href;

      // Business name
      let businessName = "";
      for (const sel of ["h1.DUwDvf", "h1[class*='fontHeadline']", "h1[data-attrid='title']", "h1"]) {
        try {
          const el = d.querySelector(sel);
          const t  = el?.textContent?.trim();
          if (t && t.length > 1 && t.length < 200) { businessName = t; break; }
        } catch { continue; }
      }

      // Rating
      let rating = "";
      for (const sp of Array.from(d.querySelectorAll("span[aria-label]"))) {
        const lbl = sp.getAttribute("aria-label") || "";
        const m   = lbl.match(/^(\d+\.?\d*)\s*star/i);
        if (m) { rating = m[1]; break; }
      }
      if (!rating) {
        const f7 = d.querySelector(".F7nice");
        if (f7) {
          const sp = f7.querySelector("span");
          const t  = sp?.textContent?.trim();
          if (t && /^\d+\.?\d*$/.test(t)) rating = t;
        }
      }
      if (!rating) {
        for (const sel of [".MW4etd", "span.ceNzKf"]) {
          try {
            const el = d.querySelector(sel);
            const t  = el?.textContent?.trim();
            if (t && /^\d+\.?\d*$/.test(t)) { rating = t; break; }
          } catch { continue; }
        }
      }

      // Review count
      let reviewCount = "";
      for (const el of Array.from(d.querySelectorAll("[aria-label]"))) {
        const lbl = el.getAttribute("aria-label") || "";
        const m   = lbl.match(/([\d,]+)\s*[Rr]eview/);
        if (m) { reviewCount = m[1].replace(/,/g, ""); break; }
      }
      if (!reviewCount) {
        const uy = d.querySelector(".UY7F9");
        const t  = uy?.textContent?.replace(/[(),\s]/g, "") || "";
        if (/^\d+$/.test(t)) reviewCount = t;
      }

      // Address
      let address = "";
      const addrItem = d.querySelector('[data-item-id="address"]');
      if (addrItem) {
        const inner = addrItem.querySelector(".Io6YTe") || addrItem.querySelector(".fontBodyMedium");
        const t = inner?.textContent?.trim() || addrItem.textContent?.trim() || "";
        if (t.length > 2) address = t;
      }
      if (!address) {
        const btn = d.querySelector('button[data-tooltip="Copy address"]');
        if (btn) {
          const t = btn.querySelector(".Io6YTe")?.textContent?.trim() || btn.textContent?.trim() || "";
          if (t.length > 2) address = t;
        }
      }
      if (!address) {
        const btn = d.querySelector('button[aria-label*="Address"]');
        if (btn) {
          const t = btn.querySelector(".Io6YTe")?.textContent?.trim() || "";
          if (t.length > 2) address = t;
        }
      }

      // Phone
      let phone = "";
      const phoneItem = d.querySelector('[data-item-id^="phone:tel:"]');
      if (phoneItem) {
        const t = phoneItem.querySelector(".Io6YTe")?.textContent?.trim() || phoneItem.textContent?.trim() || "";
        if (t) phone = t;
      }
      if (!phone) {
        const btn = d.querySelector('button[data-tooltip="Copy phone number"]');
        const t   = btn?.querySelector(".Io6YTe")?.textContent?.trim() || "";
        if (t) phone = t;
      }
      if (!phone) {
        const btn = d.querySelector('button[aria-label*="Phone"]');
        const t   = btn?.querySelector(".Io6YTe")?.textContent?.trim() || "";
        if (t) phone = t;
      }

      // Website
      let website = "";
      for (const sel of [
        'a[data-item-id="authority"]',
        'a[data-tooltip="Open website"]',
        '[data-attrid="web_site"] a',
        'a[aria-label*="website" i]',
      ]) {
        try {
          const el   = d.querySelector(sel) as HTMLAnchorElement | null;
          const href = el?.href || el?.getAttribute("href") || "";
          if (!href) continue;
          try {
            const u = new URL(href);
            const q = u.searchParams.get("q");
            if (q) { website = q; break; }
          } catch { /**/ }
          if (href.startsWith("http")) { website = href; break; }
        } catch { continue; }
      }

      // Category
      let category = "";
      for (const sel of ["button.DkEaL", ".DkEaL", 'button[jsaction*="category"]', '[data-attrid="subtitle"]']) {
        try {
          const el = d.querySelector(sel);
          const t  = el?.textContent?.trim();
          if (t && t.length > 0 && t.length < 60) { category = t; break; }
        } catch { continue; }
      }

      // Opening hours
      let openingHours = "";
      for (const sel of ["table.WgFkxc tr", ".t39EBf table tr", "tr[aria-label]"]) {
        try {
          const rows = d.querySelectorAll(sel);
          if (!rows.length) continue;
          const parts: string[] = [];
          rows.forEach(row => {
            const cells = row.querySelectorAll("td");
            if (cells.length >= 2) {
              const day   = cells[0].textContent?.trim() || "";
              const times = cells[1].textContent?.trim() || "";
              if (day) parts.push(`${day}: ${times}`);
            }
          });
          if (parts.length) { openingHours = parts.join(" | "); break; }
        } catch { continue; }
      }
      if (!openingHours) {
        const btn = d.querySelector('[data-item-id="oh"]');
        const t   = btn?.textContent?.trim() || "";
        if (t.length > 0 && t.length < 500) openingHours = t;
      }

      // Lat/Lng from URL
      let latLng = "";
      const atM = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atM) latLng = `${atM[1]},${atM[2]}`;
      else {
        try {
          const ll = new URL(url).searchParams.get("ll");
          if (ll) latLng = ll;
        } catch { /**/ }
      }

      // Price range
      let priceRange = "";
      for (const el of Array.from(d.querySelectorAll("[aria-label]"))) {
        const lbl = el.getAttribute("aria-label") || "";
        if (/price/i.test(lbl) && lbl.length < 50) {
          priceRange = lbl.replace(/^price:\s*/i, "").trim();
          break;
        }
      }

      // Description
      let description = "";
      for (const sel of ['[data-attrid="description"] span', ".PYvSYb", ".MyEned", 'div[aria-label*="About"] p']) {
        try {
          const el = d.querySelector(sel);
          const t  = el?.textContent?.trim();
          if (t && t.length > 10) { description = t; break; }
        } catch { continue; }
      }

      // Photos count
      let photosCount = "";
      for (const sel of ['button[aria-label*="photo" i]', 'button[aria-label*="Photo" i]', "[data-photo-count]"]) {
        try {
          const el  = d.querySelector(sel);
          const lbl = el?.getAttribute("aria-label") || el?.textContent || "";
          const m   = lbl.match(/([\d,]+)\s*photo/i);
          if (m) { photosCount = m[1].replace(/,/g, ""); break; }
          const dc = el?.getAttribute("data-photo-count");
          if (dc) { photosCount = dc; break; }
        } catch { continue; }
      }

      return {
        businessName, rating, reviewCount, address, phone, website,
        email: "", category, openingHours, mapsUrl: url, latLng,
        priceRange, description, photosCount,
        scrapedAt: new Date().toISOString(),
      };
    }

    poll();
  });
}

async function finishPhase2(stopped: boolean): Promise<void> {
  if (!phase2) return;
  const { successCount, hrefs, searchUrl, tabId } = phase2;
  const status = stopped ? "stopped" : "complete";

  await bgLog("info", `Done! Scraped ${successCount} / ${hrefs.length} records.`);

  const state = await getScrapeState();
  await setScrapeState({ ...state, status, currentName: "" });

  // Navigate back to search results
  try {
    if (searchUrl) await browser.tabs.update(tabId, { url: searchUrl });
  } catch { /* tab may have been closed */ }

  phase2 = null;
}

// ── BACKGROUND LOG HELPER ─────────────────────────────────────────────────────

async function bgLog(level: "info" | "warn" | "error", message: string): Promise<void> {
  console.log(`[MapCrab-BG][${level.toUpperCase()}] ${message}`);
  try {
    const state = await getScrapeState();
    const entry: LogEntry = { timestamp: Date.now(), level, message };
    const logs = [...state.logs, entry].slice(-100);
    await setScrapeState({ ...state, logs });
  } catch { /* state may be unavailable */ }
}
