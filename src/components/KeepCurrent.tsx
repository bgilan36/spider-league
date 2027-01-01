import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { AWAY, mainFile, whenToUpdate } from "@/lib/newVersion";

const KEY = "updated-to";
const tried = () => { try { return sessionStorage.getItem(KEY); } catch { return "storage is off"; } };
const typing = () => [...document.querySelectorAll<HTMLInputElement>("input:not([type=checkbox]):not([type=radio]):not([type=hidden]), textarea")].some((i) => i.value && i.value !== i.defaultValue);
const busy = () => !!document.querySelector("[role=dialog], [role=alertdialog]") || typing();

/** A tab left open for hours is still the old site. When someone comes back to one, this loads the new version, without interrupting anything. */
export default function KeepCurrent() {
  const { pathname } = useLocation();
  const here = useRef(pathname), waiting = useRef<string | null>(null);

  useEffect(() => {
    if (here.current === pathname) return;
    const from = here.current;
    here.current = pathname;
    // Straight after an upload there's a new spider to look at, so leave that moment alone.
    if (waiting.current && !/^\/upload/.test(from)) update(waiting.current);
  }, [pathname]);

  useEffect(() => {
    const mine = mainFile(document.querySelector<HTMLScriptElement>("script[src*='/assets/index-']")?.src ?? "");
    if (!mine) return;
    let left = 0;
    const look = async () => {
      if (document.visibilityState === "hidden") { left = Date.now(); return; }
      if (!left || Date.now() - left < AWAY) return;
      left = 0;
      try {
        const res = await fetch("/", { cache: "no-store" });
        const live = res.ok ? mainFile(await res.text()) : null;
        const when = whenToUpdate({ mine, live, tried: tried(), path: here.current, busy: busy() });
        if (when === "now") update(live!);
        else waiting.current = when === "no" ? null : live;
      } catch { /* No connection. It'll look again next time. */ }
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);

  return null;
}

/** Once per version, so a server that's still catching up can't send anyone round in circles. */
function update(to: string) {
  try { sessionStorage.setItem(KEY, to); } catch { return; }
  window.location.reload();
}
