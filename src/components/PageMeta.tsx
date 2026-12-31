import { useEffect } from "react";
import { SITE } from "@/lib/site";

const DEFAULT_IMAGE = "/brand/spider-league/app/og-1200x630.png";

/** What a page is about, in the vocabulary search engines read (schema.org). Pass a value that stays the same between renders. */
type StructuredData = Record<string, unknown> | null;

/**
 * Sets the title, description and picture that link previews read, by changing the tags already in index.html.
 * Adding a second set wouldn't work: previews use the first one they find. The originals come back when the page is left.
 */
export default function PageMeta({ title, description, image, path, index = true, data = null, plainTitle = false }: { title: string; description: string; image?: string | null; path: string; index?: boolean; data?: StructuredData; plainTitle?: boolean }) {
  useEffect(() => {
    const url = `${SITE}${path}`, picture = image || `${SITE}${DEFAULT_IMAGE}`;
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
    document.title = plainTitle ? title : `${title} | Spider League`;
    undo.push(() => { document.title = oldTitle; });
    set('meta[name="description"]', "content", description);
    for (const [key, value] of [["og:title", title], ["og:description", description], ["og:image", picture], ["og:image:alt", title]]) set(`meta[property="${key}"]`, "content", value);
    for (const [key, value] of [["twitter:title", title], ["twitter:description", description], ["twitter:image", picture]]) set(`meta[name="${key}"]`, "content", value);
    // A plain photo isn't 1200 by 630, so don't claim it is.
    if (image && !/share-cards|cup-cards/.test(image)) for (const key of ["width", "height"]) {
      const el = document.head.querySelector(`meta[property="og:image:${key}"]`);
      if (el) { el.remove(); undo.push(() => document.head.append(el)); }
    }
    // These two aren't in index.html: there they would tell every crawler that every page is the home page.
    set('meta[property="og:url"]', "content", url, () => { const m = document.createElement("meta"); m.setAttribute("property", "og:url"); return m; });
    set('link[rel="canonical"]', "href", url, () => Object.assign(document.createElement("link"), { rel: "canonical" }));
    if (data) {
      const tag = Object.assign(document.createElement("script"), { type: "application/ld+json", textContent: JSON.stringify({ "@context": "https://schema.org", ...data }) });
      document.head.append(tag);
      undo.push(() => tag.remove());
    }
    if (!index) set('meta[name="robots"]', "content", "noindex", () => Object.assign(document.createElement("meta"), { name: "robots" }));
    return () => undo.reverse().forEach((f) => f());
  }, [title, description, image, path, index, data, plainTitle]);
  return null;
}
