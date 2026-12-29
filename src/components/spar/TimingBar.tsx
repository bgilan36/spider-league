import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Timing } from "./fight";

const GOOD = 0.13, PERFECT = 0.042;

/** Tap when the marker crosses the mark. Better timing adds more to the roll. */
export default function TimingBar({ round, label, onLock, onSkip }: { round: number; label: string; onLock: (t: Timing) => void; onSkip: () => void }) {
  const [target] = useState(() => 0.24 + Math.random() * 0.52);
  const [sweep] = useState(() => Math.max(850, 1450 - round * 90));
  const marker = useRef<HTMLSpanElement>(null);
  const start = useRef(0);
  const done = useRef(false);
  const where = (now: number) => { const p = ((now - start.current) % (sweep * 2)) / sweep; return p < 1 ? p : 2 - p; };

  useEffect(() => {
    start.current = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      if (marker.current && !done.current) marker.current.style.left = `${where(Math.max(now, start.current)) * 100}%`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lock = () => {
    if (done.current) return;
    const p = where(performance.now()), off = Math.abs(p - target);
    done.current = true;
    if (marker.current) marker.current.style.left = `${p * 100}%`;
    onLock(off <= PERFECT ? 2 : off <= GOOD ? 1 : 0);
  };

  return (
    <div>
      <div className="relative h-11 overflow-hidden rounded-lg bg-secondary" aria-hidden onPointerDown={lock}>
        <span className="absolute inset-y-0 bg-primary/35" style={{ left: `${(target - GOOD) * 100}%`, width: `${GOOD * 200}%` }} />
        <span className="absolute inset-y-0 bg-primary" style={{ left: `${(target - PERFECT) * 100}%`, width: `${PERFECT * 200}%` }} />
        <span ref={marker} className="absolute inset-y-0 -ml-0.5 w-1 rounded-full bg-foreground shadow-[0_0_0_2px_hsl(var(--background))]" style={{ left: 0 }} />
      </div>
      <Button autoFocus size="lg" className="mt-3 h-14 w-full text-base" onPointerDown={(e) => { e.preventDefault(); lock(); }} onClick={lock}>{label}</Button>
      <div className="mt-1 flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>Bright blue adds 4, dark blue adds 2</span>
        <button type="button" onClick={onSkip} className="shrink-0 rounded-md py-2 font-medium text-primary hover:underline">Always take +2</button>
      </div>
    </div>
  );
}
