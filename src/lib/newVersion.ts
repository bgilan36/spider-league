/** The site's main file, whose name changes with every version. */
export const mainFile = (html: string) => html.match(/\/assets\/index-[\w-]+\.js/)?.[0] ?? null;

/** Long enough that they've plainly been away, not just answering a message. */
export const AWAY = 30 * 60_000;
/** Pages where starting over could lose something: a photo, a climb, a half-filled form. */
const MID_TASK = /^\/(upload|climb|identify|auth|reset-password|delete-account)(\/|$)/;

/** Now, once they move to another page, or not at all. */
export function whenToUpdate(o: { mine: string | null; live: string | null; tried: string | null; path: string; busy: boolean }): "now" | "next page" | "no" {
  if (!o.mine || !o.live || o.mine === o.live || o.tried === o.live) return "no";
  return o.busy || MID_TASK.test(o.path) ? "next page" : "now";
}
