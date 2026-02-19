/**
 * Promise-based sleep.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Sleep with random jitter (±30%) to reduce bot-detection patterns.
 */
export function sleepJitter(baseMs: number): Promise<void> {
  const jitter = baseMs * 0.7 + Math.random() * baseMs * 0.6;
  return sleep(Math.round(jitter));
}

/**
 * Generate a deduplication key using name + address.
 */
export function dedupKey(name: string, address: string): string {
  return `${name.toLowerCase().trim()}|${address.toLowerCase().trim()}`;
}

/**
 * Escape a value for safe RFC 4180 CSV inclusion.
 */
export function csvEscape(value: string): string {
  if (!value) return "";
  const escaped = value.replace(/"/g, '""');
  if (/[",\n\r]/.test(escaped)) return `"${escaped}"`;
  return escaped;
}

/**
 * Wait for an element matching `selector` to appear in the DOM.
 * Uses MutationObserver for efficiency; falls back to timeout.
 */
export function waitForElement(
  selector: string,
  timeoutMs = 5000,
  root: Document | Element = document
): Promise<Element | null> {
  return new Promise((resolve) => {
    const existing = root.querySelector(selector);
    if (existing) { resolve(existing); return; }

    const observer = new MutationObserver(() => {
      const el = root.querySelector(selector);
      if (el) {
        observer.disconnect();
        clearTimeout(timer);
        resolve(el);
      }
    });

    observer.observe(root instanceof Document ? root.body : root, {
      childList: true,
      subtree:   true,
    });

    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeoutMs);
  });
}

/**
 * Wait until the DOM has been quiet (no mutations) for `quietMs` milliseconds.
 * Useful after clicking a listing to ensure the detail panel is fully rendered.
 */
export function waitForDOMQuiet(
  quietMs = 600,
  timeoutMs = 6000,
  root: Element | Document = document
): Promise<void> {
  return new Promise((resolve) => {
    let quietTimer: ReturnType<typeof setTimeout>;

    const totalTimer = setTimeout(() => {
      observer.disconnect();
      resolve();
    }, timeoutMs);

    const resetQuiet = () => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(() => {
        observer.disconnect();
        clearTimeout(totalTimer);
        resolve();
      }, quietMs);
    };

    const observer = new MutationObserver(resetQuiet);
    observer.observe(root instanceof Document ? root.body : root, {
      childList:  true,
      subtree:    true,
      attributes: false,
    });

    resetQuiet();
  });
}
