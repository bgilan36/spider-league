import { useState } from "react";
import { cn } from "@/lib/utils";

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** One number per week. The last bar is the week we're in, so it's drawn lighter. */
export default function WeekBars({ title, hint, weeks, values, note }: { title: string; hint: string; weeks: string[]; values: number[]; note?: (i: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(1, ...values), last = values.length - 1, i = at ?? last;
  return (
    <figure className="rounded-2xl bg-card p-5" onMouseLeave={() => setAt(null)}>
      <figcaption>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      </figcaption>
      <p className="mt-4 flex items-baseline gap-2" aria-live="polite"><span className="font-score text-3xl font-bold leading-none">{values[i]?.toLocaleString("en-US")}</span><span className="text-sm text-muted-foreground">{i === last ? "this week so far" : `week of ${day(weeks[i])}`}{note && `, ${note(i)}`}</span></p>
      <div className="relative mt-3 flex h-28 items-end gap-0.5 border-b border-border" role="img" aria-label={`${title} by week. Highest ${top}, this week ${values[last]}.`}>
        <span className="pointer-events-none absolute left-0 top-0 text-xs text-muted-foreground">{top}</span>
        {values.map((v, k) => (
          <button key={weeks[k]} type="button" tabIndex={-1} aria-hidden onMouseEnter={() => setAt(k)} onFocus={() => setAt(k)} onClick={() => setAt(k)} className="group flex h-full min-w-0 flex-1 items-end pt-4">
            <span className={cn("block w-full rounded-t-[4px] transition-colors", k === at ? "bg-foreground" : k === last ? "bg-primary/50" : "bg-primary", v === 0 && "bg-transparent")} style={{ height: `${(v / top) * 100}%`, minHeight: v ? 3 : 0 }} />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted-foreground"><span>{day(weeks[0])}</span><span>{day(weeks[last])}</span></div>
    </figure>
  );
}
