import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/** Tells screen readers which page they've arrived on. Waits a moment, so the page has had time to set its own title. */
export default function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [announcement, setAnnouncement] = useState("");
  const first = useRef(true);

  useEffect(() => {
    // The browser reads out the first page itself.
    if (first.current) { first.current = false; return; }
    const t = window.setTimeout(() => setAnnouncement(document.title), 700);
    return () => window.clearTimeout(t);
  }, [pathname]);

  return <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>;
}
