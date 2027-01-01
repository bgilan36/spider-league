import { supabase } from "@/integrations/supabase/client";
import { SITE } from "@/lib/site";
import { sourceOf } from "@/lib/trafficSource";

export type AppEvent =
  | "page_view" | "signed_up" | "demo_started" | "app_visit" | "email_visit"
  | "identify_page_try" | "photo_chosen" | "identified" | "identify_failed" | "spider_uploaded"
  | "species_opened" | "entry_changed" | "results_viewed" | "share_clicked" | "climb_started" | "climb_ended";

const VISITOR = "sl_visitor", FIRST = "sl_first", SESSION = "sl_session", HALF_HOUR = 30 * 60_000;

/** Crawlers load these pages too, and shouldn't count as people. */
const isRobot = () => navigator.webdriver || /bot\b|crawl|spider|slurp|headless|prerender|lighthouse|facebookexternalhit|embedly|preview/i.test(navigator.userAgent);
/** Browsers can ask not to be followed. We still count what happened, just not who. */
const isPrivate = () => !!(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl;

function visitorId(): string | null {
  if (isPrivate()) return null;
  let id = localStorage.getItem(VISITOR);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(VISITOR, id); }
  return id;
}

/** One visit: ends after half an hour without a new page or action, or when the tab closes. */
function sessionId(): { id: string; isNew: boolean } {
  const now = Date.now(), [id, at] = (sessionStorage.getItem(SESSION) ?? "").split("|");
  const live = !!id && now - Number(at) < HALF_HOUR, current = live ? id : crypto.randomUUID();
  sessionStorage.setItem(SESSION, `${current}|${now}`);
  return { id: current, isNew: !live };
}

/** Where someone first came from. Kept so a sign-up days later still counts for the link that brought them. */
export function firstTouch(): Record<string, string> {
  try {
    const kept = localStorage.getItem(FIRST);
    if (kept) return JSON.parse(kept);
    const from = { ...sourceOf(window.location.href, document.referrer, SITE), landing: window.location.pathname };
    if (!isPrivate()) localStorage.setItem(FIRST, JSON.stringify(from));
    return from;
  } catch { return {}; }
}

/** Saves one thing that happened, in our own database. Nothing goes to another company, and no name or email is stored with it. */
export async function track(event: AppEvent, props: Record<string, unknown> = {}, weekId?: string | null) {
  try {
    if (isRobot()) return;
    const session = sessionId();
    const details = event === "page_view" && session.isNew ? { ...props, ...sourceOf(window.location.href, document.referrer, SITE), landing: true } : props;
    const { data } = await supabase.auth.getSession();
    await supabase.from("app_events" as any).insert({
      event, props: details, week_id: weekId ?? null, user_id: event === "page_view" && isPrivate() ? null : data.session?.user?.id ?? null,
      visitor_id: visitorId(), session_id: session.id, path: pagePath(window.location.pathname),
    } as any);
  } catch {
    /* counting must never break the app */
  }
}

/** Pages about one player or spider are counted together; species, Cups and the rest by their own address. */
export function pagePath(path: string): string {
  return path.replace(/^\/(spiders|collection|spider|s)\/[^/]+.*$/, "/$1/…").replace(/\/+$/, "").slice(0, 120) || "/";
}
