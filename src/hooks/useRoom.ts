import { useEffect, useRef, useState } from "react";

/**
 * Remembers how tall a panel was last time on this device, so its placeholder takes the same room
 * and the page below doesn't jump when the real thing arrives. Forgotten when the screen's width changes.
 */
export function useRoom<T extends HTMLElement>(name: string) {
  const key = `room:${name}`;
  const ref = useRef<T>(null);
  const [room] = useState<number | undefined>(() => {
    try {
      const [width, height] = JSON.parse(localStorage.getItem(key) ?? "[]");
      return width === window.innerWidth && height > 0 && height < 4000 ? height : undefined;
    } catch { return undefined; }
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(() => { try { localStorage.setItem(key, JSON.stringify([window.innerWidth, Math.round(el.offsetHeight)])); } catch { /* Only smooths the next visit. */ } });
    watch.observe(el);
    return () => watch.disconnect();
  });
  return { ref, room };
}
