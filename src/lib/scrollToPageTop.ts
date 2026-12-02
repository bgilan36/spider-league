/**
 * The app's scrolling element is `#root`, not the window: `index.css` gives
 * `html, body, #root` `height: 100%` plus `overflow-x: hidden`, and per CSS a
 * hidden overflow on one axis turns `visible` into `auto` on the other, so
 * `#root` becomes the scroll container. `window.scrollTo()` therefore does
 * nothing, which is why the page can stay parked part-way down after a modal
 * closes or a route changes. Scroll every candidate container instead.
 */
export function scrollToPageTop(behavior: ScrollBehavior = "auto") {
  const candidates: (Element | null)[] = [
    document.getElementById("root"),
    document.scrollingElement,
    document.documentElement,
    document.body,
  ];

  for (const el of candidates) {
    if (!el || el.scrollTop === 0) continue;
    el.scrollTo({ top: 0, behavior });
  }

  window.scrollTo({ top: 0, behavior });
}
