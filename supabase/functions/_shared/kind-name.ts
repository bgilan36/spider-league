const SMALL = new Set(["and", "of", "the"]);

/**
 * The one way to write a kind of spider, on the site and in emails: singular, in title case, "Orbweaver" as one word.
 * What's stored varies with when a spider was added and who named it: "Orbweavers", "Bold jumping spider", "Orb Weaver Spider".
 */
export function kindName(name: string): string {
  return name.trim().replace(/\s+/g, " ").replace(/\borb[ -]?weaver/gi, "orbweaver").replace(/(orbweavers?) spiders?$/i, "$1")
    .replace(/(spider|weaver|widow|jumper|recluse|tarantula|hunter)s$/i, "$1")
    .split(" ").map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}
