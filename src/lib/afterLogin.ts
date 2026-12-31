/** Where to take someone once they've logged in: back to the page that asked them to. */
const KEY = "after-login", FRESH_MS = 30 * 60_000;
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Only this site's own pages, and never a log-in page. */
export const isPlace = (path: unknown): path is string => typeof path === "string" && /^\/[^/\\]/.test(path) && !/^\/(auth|reset-password)\b/.test(path);

export function rememberPlace(path: unknown, store: Store = sessionStorage, now = Date.now()) {
  try {
    if (isPlace(path)) store.setItem(KEY, JSON.stringify({ path, at: now }));
    else store.removeItem(KEY);
  } catch { /* They'll start at Home instead. */ }
}

/** The page to go back to, once. */
export function takePlace(store: Store = sessionStorage, now = Date.now()): string | null {
  try {
    const saved = JSON.parse(store.getItem(KEY) ?? "null");
    store.removeItem(KEY);
    return saved && isPlace(saved.path) && now - saved.at < FRESH_MS ? saved.path : null;
  } catch { return null; }
}
