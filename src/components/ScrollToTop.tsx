import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { scrollToPageTop } from "@/lib/scrollToPageTop";

/** How far down each visited page was, by its place in the history. */
const places = new Map<string, number>();
const page = () => document.getElementById("root");

/** A new page opens at the top. Going back returns to where they were, once enough of the page has loaded to get there. */
export default function ScrollToTop() {
  const { pathname, key } = useLocation();
  const back = useNavigationType() === "POP";

  useLayoutEffect(() => {
    const el = page(), target = back ? places.get(key) : undefined;
    if (!el || !target) { scrollToPageTop(); return; }
    const until = performance.now() + 3000;
    let frame = 0, settled = 0;
    // Their own scrolling always wins.
    const stop = () => { cancelAnimationFrame(frame); for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) window.removeEventListener(e, stop); };
    const go = () => {
      el.scrollTop = target;
      settled = Math.abs(el.scrollTop - target) < 2 ? settled + 1 : 0;
      if (settled < 30 && performance.now() < until) frame = requestAnimationFrame(go); else stop();
    };
    for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(e, stop, { passive: true });
    go();
    return stop;
    // Only a change of page moves the scroll. A panel that adds itself to the address doesn't.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useLayoutEffect(() => {
    const el = page();
    if (!el) return;
    const save = () => places.set(key, el.scrollTop);
    el.addEventListener("scroll", save, { passive: true });
    return () => el.removeEventListener("scroll", save);
  }, [key]);

  return null;
}
