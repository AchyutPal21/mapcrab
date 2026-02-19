import { sleep } from "@/lib/utils";
import { extractBusinessRecord } from "@/lib/extractor";
import { trySelectorsEl } from "@/lib/selectors";
import type { ScrapeConfig, MessageType, BusinessRecord } from "@/lib/types";

export default defineContentScript({
  matches: [
    "https://www.google.com/maps/*",
    "https://maps.google.com/*",
  ],
  runAt:  "document_idle",
  world:  "ISOLATED",

  main() {
    console.log("[MapCrab] Content script loaded");

    let isCollecting = false;
    let shouldStop   = false;

    browser.runtime.onMessage.addListener(
      (message: unknown, _sender, sendResponse) => {
        const msg = message as MessageType;

        // ── Phase 1: collect all listing hrefs by scrolling ──────────────────
        if (msg.type === "BEGIN_SCRAPE") {
          if (isCollecting) {
            sendResponse({ success: false, error: "Already collecting" });
            return false;
          }
          shouldStop   = false;
          isCollecting = true;

          collectAllHrefs(msg.config)
            .then(async ({ hrefs, searchQuery }) => {
              isCollecting = false;
              // Send collected hrefs to background so it can drive Phase 2
              await postToBackground({
                type: "HREFS_COLLECTED",
                hrefs,
                searchQuery,
              });
            })
            .catch(async (err) => {
              isCollecting = false;
              await postToBackground({
                type:    "SCRAPE_ERROR",
                message: String(err),
              });
            });

          sendResponse({ success: true });
          return false;
        }

        // ── Phase 2: extract from the currently loaded place page ─────────────
        // Background navigates the tab to each place URL and sends this message
        // once the tab has finished loading. We respond synchronously (well,
        // via the async-return-true pattern) with the extracted record.
        if (msg.type === "EXTRACT_NOW") {
          extractFromCurrentPage()
            .then((result) => sendResponse(result))
            .catch((err) => sendResponse({ success: false, error: String(err) }));
          return true; // keep the channel open for async response
        }

        if (msg.type === "ABORT_SCRAPE") {
          shouldStop = true;
          sendResponse({ success: true });
          return false;
        }
      }
    );

    // ── EXTRACT FROM CURRENT PAGE ────────────────────────────────────────────

    async function extractFromCurrentPage(): Promise<{
      success: boolean;
      record?: BusinessRecord;
      error?: string;
    }> {
      // Wait up to 8 s for the business name h1 to appear
      const loaded = await waitForH1(8000);
      if (!loaded) {
        return { success: false, error: "h1 not found — page may not be a place detail page" };
      }

      // Give lazy-loaded fields (phone, website, hours) a moment to settle
      await sleep(1200);

      const mapsUrl = window.location.href;
      const record  = extractBusinessRecord(document, mapsUrl);

      if (!record.businessName) {
        return { success: false, error: "No business name extracted" };
      }

      return { success: true, record };
    }

    // ── WAIT FOR H1 ──────────────────────────────────────────────────────────

    async function waitForH1(timeoutMs: number): Promise<boolean> {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const h1 = document.querySelector("h1");
        if (h1?.textContent && h1.textContent.trim().length > 1) return true;
        await sleep(200);
      }
      return false;
    }

    // ── PHASE 1: COLLECT ALL LISTING HREFS BY SCROLLING ─────────────────────

    async function collectAllHrefs(
      config: ScrapeConfig
    ): Promise<{ hrefs: string[]; searchQuery: string }> {

      await postToBackground({ type: "SCRAPE_STARTED" });
      const searchQuery = getSearchQuery();
      await log("info", `Started. Query: "${searchQuery}"`);
      await log("info", "Phase 1: Collecting listing URLs...");

      let feed: Element | null = null;
      const feedSelectors = [
        'div[role="feed"]',
        'div[aria-label*="Results for"]',
        'div[aria-label*="Search results"]',
        '.m6QErb[aria-label]',
        '#QA0Szd .m6QErb',
        '.m6QErb.DxyBCb',
        '.m6QErb',
      ];

      for (const sel of feedSelectors) {
        const candidate = document.querySelector(sel);
        if (candidate && candidate.scrollHeight > candidate.clientHeight + 10) {
          feed = candidate;
          await log("info", `Feed: ${sel} (scroll=${candidate.scrollHeight})`);
          break;
        } else if (candidate && !feed) {
          feed = candidate;
        }
      }

      if (!feed) {
        await log("error", "Sidebar not found. Search for businesses on Google Maps first.");
        return { hrefs: [], searchQuery };
      }

      const seenHrefs:    Set<string> = new Set();
      const orderedHrefs: string[]    = [];
      let   prevCount                 = -1;
      let   sameRounds                = 0;
      const MAX_STALL                 = 5;

      await sleep(500);

      while (!shouldStop) {
        const anchors = document.querySelectorAll<HTMLAnchorElement>(
          'a[href^="/maps/place/"], a[href*="google.com/maps/place/"]'
        );

        let newThisRound = 0;
        anchors.forEach(a => {
          let href = a.getAttribute("href") || "";
          if (href.startsWith("https://www.google.com")) {
            href = href.replace("https://www.google.com", "");
          }
          if (href && !seenHrefs.has(href)) {
            seenHrefs.add(href);
            orderedHrefs.push(href);
            newThisRound++;
          }
        });

        await postToBackground({ type: "SCROLL_DONE", count: orderedHrefs.length });

        if (newThisRound > 0) {
          await log("info", `Collected ${orderedHrefs.length} listings (+${newThisRound} new)`);
        }

        // End-of-results sentinel
        const endEl = trySelectorsEl(document, [
          '.HlvSq', '[jslog*="17839"]', 'span.HlvSq', 'p.fontBodyMedium span',
        ]);
        if (endEl && endEl.getBoundingClientRect().height > 0) {
          await log("info", "End of results detected.");
          break;
        }

        if (config.maxResults > 0 && orderedHrefs.length >= config.maxResults) {
          await log("info", `Max results reached (${config.maxResults}).`);
          break;
        }

        if (orderedHrefs.length === prevCount) {
          sameRounds++;
          await log("info", `Stall ${sameRounds}/${MAX_STALL} (${orderedHrefs.length} total)`);
          if (sameRounds >= MAX_STALL) {
            await log("warn", "No new listings after scrolling — done.");
            break;
          }
        } else {
          sameRounds = 0;
        }
        prevCount = orderedHrefs.length;

        feed.scrollTop += 1200;
        if (feed.scrollTop === 0) {
          feed.dispatchEvent(new WheelEvent("wheel", { deltaY: 1200, bubbles: true }));
        }
        await sleep(1200);
      }

      const finalHrefs = config.maxResults > 0
        ? orderedHrefs.slice(0, config.maxResults)
        : orderedHrefs;

      await log("info", `Phase 1 complete: ${finalHrefs.length} listing URLs collected.`);
      return { hrefs: finalHrefs, searchQuery };
    }

    // ── HELPERS ──────────────────────────────────────────────────────────────

    function getSearchQuery(): string {
      const pathMatch = window.location.pathname.match(/\/maps\/search\/([^/]+)/);
      if (pathMatch) return decodeURIComponent(pathMatch[1].replace(/\+/g, " "));
      const input = document.querySelector<HTMLInputElement>('input[aria-label*="Search"]');
      return input?.value || "";
    }

    async function log(level: "info" | "warn" | "error", message: string): Promise<void> {
      console.log(`[MapCrab][${level.toUpperCase()}] ${message}`);
      await postToBackground({ type: "LOG_ENTRY", level, message });
    }

    async function postToBackground(msg: Record<string, unknown>): Promise<void> {
      try {
        await browser.runtime.sendMessage(msg);
      } catch { /* popup closed or SW not ready */ }
    }
  },
});
