import { useEffect, useRef, type ReactNode } from "react";
import Segmented from "@/components/ui/segmented";
import { cn } from "@/lib/utils";

export interface Round { number: number; label: string; matches: ReactNode[] }

/** A match whose spiders aren't known yet. */
export function Waiting({ slot, className }: { /** Counts from 0, within its round. */ slot: number; className?: string }) {
  return <>{[1, 2].map((n) => <span key={n} className={cn("flex min-h-14 items-center px-3 text-sm text-muted-foreground", n === 1 && "border-b border-border", className)}>Winner of match {slot * 2 + n}</span>)}</>;
}

/** The rounds side by side, keeping the one that matters in view. On a phone, one round at a time. */
export default function BracketRounds({ rounds, current, playing, picked, onPick, tail }: {
  rounds: Round[];
  /** The round being played, or the one to open on. */
  current: number;
  playing?: boolean;
  /** The round chosen on a phone. */
  picked: number;
  /** Leave out to show only that round on a phone. */
  onPick?: (round: number) => void;
  /** A last column, after the final. */
  tail?: ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);
  // Only needed when the bracket is wider than the page.
  useEffect(() => {
    const el = row.current, column = el?.querySelector<HTMLElement>(`[data-round="${current}"]`);
    if (!playing || !el || !column || el.scrollWidth <= el.clientWidth) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: column.offsetLeft - 24, behavior: calm ? "auto" : "smooth" });
  }, [current, playing]);
  const onPhone = rounds.find((r) => r.number === picked) ?? rounds[0];

  return (
    <>
      <div className="sm:hidden">
        {onPick && rounds.length > 1
          ? <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none]"><Segmented label="Round" value={String(onPhone.number)} onChange={(v) => onPick(Number(v))} options={rounds.map((r) => ({ value: String(r.number), label: r.label }))} className="min-w-full" /></div>
          : <h3 className="mb-3 text-sm font-semibold">{onPhone.label}</h3>}
        <ol key={onPhone.number} className="space-y-3 animate-in fade-in duration-300">{onPhone.matches.map((m, i) => <li key={i}>{m}</li>)}</ol>
      </div>

      <div ref={row} className="relative hidden overflow-x-auto overscroll-x-contain pb-2 sm:block" tabIndex={0} role="region" aria-label="Bracket rounds">
        <div className="flex min-w-full gap-5">
          {rounds.map((r, i) => (
            <div key={r.number} data-round={r.number} className="flex min-w-56 flex-1 flex-col">
              <h3 className={cn("mb-3 text-sm font-semibold transition-colors", playing && (r.number === current ? "text-primary" : r.number > current && "text-muted-foreground"))}>{r.label}</h3>
              <ol className="flex flex-1 flex-col justify-around gap-4">
                {r.matches.map((m, k) => <li key={k} className={cn("relative", (i < rounds.length - 1 || tail) && "after:absolute after:-right-5 after:top-1/2 after:w-5 after:border-t after:border-border")}>{m}</li>)}
              </ol>
            </div>
          ))}
          {tail}
        </div>
      </div>
    </>
  );
}
