import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { firstTouch, pagePath, track } from "@/lib/track";

/** Counts pages, sign-ups, daily visits and visits from emails, for the admin's Growth page. */
export default function UtmCapture() {
  const { search, pathname, hash, state } = useLocation();
  const navigate = useNavigate();
  const { user, isDemo, loading } = useAuth();
  const last = useRef("");

  useEffect(() => {
    const page = pagePath(pathname);
    if (loading || page === last.current || page.startsWith("/admin")) return;
    last.current = page;
    firstTouch();
    void track("page_view", { device: window.matchMedia("(max-width: 767px)").matches ? "phone" : "computer" });
  }, [pathname, loading]);

  // An account made in the last few minutes, by any sign-in option, is a new player. Counted once.
  useEffect(() => {
    if (!user || Date.now() - new Date(user.created_at).getTime() > 10 * 60_000) return;
    const key = `joined:${user.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    void track(isDemo ? "demo_started" : "signed_up", { ...firstTouch(), ...(isDemo ? {} : { with: user.app_metadata?.provider ?? "email" }) });
  }, [user, isDemo]);

  useEffect(() => {
    // One "app_visit" per signed-in user per day, for weekly-active counts.
    const day = new Date().toISOString().slice(0, 10);
    if (!user || localStorage.getItem(`visit:${user.id}`) === day) return;
    localStorage.setItem(`visit:${user.id}`, day);
    void track("app_visit");
  }, [pathname, user]);

  // Waits like the page count above, which has to go first: whatever is counted first in a visit is what says where it came from.
  useEffect(() => {
    const p = new URLSearchParams(search);
    if (loading || p.get("utm_source") !== "email") return;
    const key = `utm:${p.get("utm_campaign")}:${pathname}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      const weekMatch = pathname.match(/^\/week\/([^/]+)/);
      void track("email_visit", { campaign: p.get("utm_campaign"), medium: p.get("utm_medium"), path: pathname }, weekMatch?.[1] ?? null);
    }
    // It's been counted, so leave them with the plain address.
    for (const k of [...p.keys()]) if (k.startsWith("utm_")) p.delete(k);
    navigate({ pathname, search: p.toString(), hash }, { replace: true, state });
  }, [search, pathname, hash, state, loading, navigate]);
  return null;
}
