/** How someone who came from the relaunch email joined, as far as the link says. They have an account already, so the front page greets them as such. */
export type Joined = "google" | "email" | "unknown";
const KEY = "sl_returning";

export function rememberReturn(how: string | null) {
  try { sessionStorage.setItem(KEY, how === "google" || how === "email" ? how : "unknown"); } catch { /* The ordinary front page is fine too. */ }
}
export function returning(): Joined | null {
  try { return sessionStorage.getItem(KEY) as Joined | null; } catch { return null; }
}
