/** Wikimedia only serves linked photos at its own standard widths (20, 40, 60, 120, 250, 330, 500, 960, 1280…). Others are refused. */
export type PhotoWidth = 500 | 960;

/** Files renamed on Wikimedia since they were saved. */
const MOVED: Record<string, string> = {
  "e/eb/Crab_spider_%28Misumena_Vatia%29_with_prey_silver-spotted_skipper_%28Hesperia_comma%29.jpg": "7/7f/Crab_spider_%28Misumena_vatia%29_with_prey_silver-spotted_skipper_%28Hesperia_comma%29.jpg",
};
/** Photos since found to show another species: this forest wolf spider is Tigrosa georgicola. */
const WRONG = new Set(["5/58/Hogna_frondicola.jpg"]);

/** A species' reference photo at a width Wikimedia will serve, or null when there isn't a good one. */
export function speciesPhoto(url: string | null | undefined, width: PhotoWidth): string | null {
  if (!url) return null;
  const m = url.match(/^(https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/)([^/]+\/[^/]+\/([^/?]+))\/([^/?]*?)\d+px-([^/?]+)/);
  if (!m) return url;
  const [, base, file, name, prefix, saved] = m;
  if (WRONG.has(file)) return null;
  const now = MOVED[file] ?? file;
  return `${base}${now}/${prefix}${width}px-${saved.replace(name, now.split("/")[2])}`;
}
