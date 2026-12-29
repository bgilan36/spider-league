import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Options {
  /** Called as the end of the row comes into view, to load more. */
  onNearEnd?: () => void;
  /** Changes when items are added, so the arrows update. */
  count: number;
}

/** State for one sideways-scrolling row: swipe or trackpad anywhere, arrows with a mouse, arrow keys when focused. */
export function useScrollRow({ onNearEnd, count }: Options) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const near = useRef(onNearEnd);
  near.current = onNearEnd;

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const rest = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setEdges({ start: el.scrollLeft < 8, end: rest < 8 });
    if (rest < el.clientWidth) near.current?.();
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, count]);

  const move = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  };

  return { ref, onScroll: measure, edges, move };
}

export function ScrollArrows({ edges, move, label }: { edges: { start: boolean; end: boolean }; move: (d: 1 | -1) => void; label: string }) {
  if (edges.start && edges.end) return null;
  return (
    <div className="hidden gap-2 sm:flex">
      <Button variant="outline" size="icon" className="rounded-full" aria-label={`Newer ${label}`} disabled={edges.start} onClick={() => move(-1)}><ChevronLeft /></Button>
      <Button variant="outline" size="icon" className="rounded-full" aria-label={`Older ${label}`} disabled={edges.end} onClick={() => move(1)}><ChevronRight /></Button>
    </div>
  );
}

export function ScrollRow({ row, label, children }: { row: ReturnType<typeof useScrollRow>; label: string; children: ReactNode }) {
  return (
    <div
      ref={row.ref}
      onScroll={row.onScroll}
      role="region"
      aria-label={label}
      tabIndex={0}
      className="scroll-row -mx-4 scroll-px-4 px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0"
    >
      {children}
    </div>
  );
}
