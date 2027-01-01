import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

export function Section({ title, hint, children, className }: { title: string; hint: string; children: ReactNode; className?: string }) {
  return <section className={className}><h2 className="font-display text-xl font-bold">{title}</h2><p className="mb-4 mt-1 max-w-[70ch] text-sm text-muted-foreground">{hint}</p>{children}</section>;
}

export interface Step { label: string; n: number; of?: number; what?: string }

/** One bar per step, each with its share of the group it's measured against. */
export function Steps({ steps }: { steps: Step[] }) {
  const most = Math.max(1, ...steps.map((s) => s.n));
  return (
    <ol className="space-y-3 rounded-2xl bg-card p-5">
      {steps.map(({ label, n, of, what }) => (
        <li key={label} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[15rem_1fr_9rem]">
          <span className="text-sm">{label}</span>
          <span className="h-5 rounded-r-[4px] bg-primary" style={{ width: `${(n / most) * 100}%`, minWidth: n ? 3 : 0 }} />
          <span className="text-sm sm:text-right"><b className="font-score text-lg">{n}</b>{!!of && <span className="text-muted-foreground"> {pct(n, of)}% {what}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

export function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-2xl bg-card">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-muted-foreground">{head.map((h, i) => <th key={h} scope="col" className={cn("px-2 py-3 align-bottom font-medium first:pl-4 last:pr-4 sm:whitespace-nowrap sm:px-3", i ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, k) => <tr key={k} className="border-b border-border last:border-0">{r.map((c, i) => <td key={i} className={cn("px-2 py-2.5 first:pl-4 last:pr-4 sm:px-3", i ? "whitespace-nowrap text-right tabular-nums" : "min-w-20 break-words sm:min-w-40")}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
