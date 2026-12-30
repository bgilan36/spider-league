import { useEffect } from "react";

const DEFAULT_IMAGE = "/brand/spider-league/app/og-1200x630.png";

/**
 * Sets the title, description and picture that link previews read, by changing the tags already in index.html.
 * Adding a second set wouldn't work: previews use the first one they find. The originals come back when the page is left.
 */
export default function PageMeta({ title, description, image, path, index = true }: { title: string; description: string; image?: string | null; path: string; index?: boolean }) {
  useEffect(() => {
    const url = `https://www.spiderleague.app${path}`, picture = image || `https://www.spiderleague.app${DEFAULT_IMAGE}`;
    const undo: (() => void)[] = [];
    const set = (selector: string, attribute: string, value: string, make?: () => HTMLElement) => {
      let el = document.head.querySelector<HTMLElement>(selector);
      if (!el && make) { el = make(); document.head.append(el); const added = el; undo.push(() => added.remove()); }
      if (!el) return;
      const before = el.getAttribute(attribute), target = el;
      el.setAttribute(attribute, value);
      undo.push(() => (before === null ? target.removeAttribute(attribute) : target.setAttribute(attribute, before)));
    };
    const oldTitle = document.title;
    document.title = `${title} | Spider League`;
    undo.push(() => { document.title = oldTitle; });
    set('meta[name="description"]', "content", description);
    for (const [key, value] of [["og:title", title], ["og:description", description], ["og:image", picture], ["og:image:alt", title], ["og:url", url]]) set(`meta[property="${key}"]`, "content", value);
    for (const [key, value] of [["twitter:title", title], ["twitter:description", description], ["twitter:image", picture]]) set(`meta[name="${key}"]`, "content", value);
    // A plain photo isn't 1200 by 630, so don't claim it is.
    if (image && !/share-cards|cup-cards/.test(image)) for (const key of ["width", "height"]) {
      const el = document.head.querySelector(`meta[property="og:image:${key}"]`);
      if (el) { el.remove(); undo.push(() => document.head.append(el)); }
    }
    set('link[rel="canonical"]', "href", url);
    if (!index) set('meta[name="robots"]', "content", "noindex", () => Object.assign(document.createElement("meta"), { name: "robots" }));
    return () => undo.reverse().forEach((f) => f());
  }, [title, description, image, path, index]);
  return null;
}
