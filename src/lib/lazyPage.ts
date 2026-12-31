import { lazy, type ComponentType, type LazyExoticComponent } from "react";

const KEY = "reloaded-for-update";

/**
 * A page fetched when it's first opened, so nobody waits for pages they aren't on.
 * Going live with a new version removes the old files. A tab left open since then reloads once to catch up.
 */
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>): LazyExoticComponent<T> & { preload: () => void } {
  const get = () => load().catch((e) => {
    let last = 0;
    try { last = Number(sessionStorage.getItem(KEY) ?? 0); sessionStorage.setItem(KEY, String(Date.now())); } catch { /* Storage is off, so don't risk reloading forever. */ last = Date.now(); }
    if (!navigator.onLine || Date.now() - last < 60_000) throw e;
    window.location.reload();
    return new Promise<never>(() => { /* The page is going away. */ });
  });
  return Object.assign(lazy(get), { preload: () => { void load().catch(() => { /* It'll be fetched when it's needed. */ }); } });
}
