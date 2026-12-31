import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { tell } from "@/components/spar/fight";
import ShareButton from "@/components/share/ShareButton";
import type { ShareMoment } from "@/lib/share/moments";
import { holdConfetti } from "@/hooks/useConfetti";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import type { CupResult } from "@/lib/cupAward";
import { STAT_KEYS, TOURNAMENT, type Match, type Participant } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import { boutEvents, whyItWon, type Bout } from "../../../supabase/functions/_shared/cup-fight.ts";

const NAMES: Record<string, string> = { hit_points: "HP", damage: "Damage", speed: "Speed", defense: "Defense", venom: "Venom", webcraft: "Webcraft" };

function Face({ p, won }: { p: Participant; won: boolean }) {
  return (
    <div className="min-w-0 text-center">
      {p.image_url ? <img src={p.image_url} alt="" className={cn("mx-auto aspect-square w-full max-w-36 rounded-xl object-cover", !won && "opacity-45")} /> : <span className="mx-auto block aspect-square w-full max-w-36 rounded-xl bg-secondary" />}
      <p className={cn("mt-2 -mx-2 break-words text-sm font-semibold leading-snug sm:mx-0 sm:text-base", !won && "text-muted-foreground")}>{p.name}</p>
      <p className="truncate text-sm text-muted-foreground">{p.owner_name ?? "Wild"}</p>
      {p.is_veteran && <p className="text-sm text-muted-foreground">Older spider, at {Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}%</p>}
    </div>
  );
}

/** A small hexagon with the die's face, blue for spider a and pale for spider b, as in sparring. */
function Pip({ n, side }: { n: number; side: "a" | "b" }) {
  return (
    <svg viewBox="0 0 24 26" aria-hidden className="h-7 w-[1.6rem] shrink-0">
      <polygon points="12,1 23,7 23,19 12,25 1,19 1,7" className={cn(n === 20 ? "fill-critical" : side === "a" ? "fill-primary" : "fill-foreground/80")} />
      <text x="12" y="17.5" textAnchor="middle" className="font-score fill-background text-[12px] font-extrabold">{n}</text>
    </svg>
  );
}

/** Both HP bars over the bout, as two lines falling toward zero. */
function HpRace({ bout }: { bout: Bout }) {
  const events = boutEvents(bout), hp = [...bout.max], points = [[...hp]];
  for (const e of events) { hp[e.type === "poison" ? (e.on === "me" ? 0 : 1) : e.by === "me" ? 1 : 0] = e.hp; points.push([...hp]); }
  const top = Math.max(...bout.max), W = 300, H = 64;
  const line = (i: 0 | 1) => points.map((p, k) => { const x = (k / (points.length - 1)) * W, y = 3 + (1 - p[i] / top) * (H - 6); return k ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `M0 ${y.toFixed(1)}`; }).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-16 w-full" aria-hidden>
      <line x1="0" x2={W} y1={H - 3} y2={H - 3} className="stroke-border" vectorEffect="non-scaling-stroke" />
      <path d={line(1)} className="fill-none stroke-foreground/70" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <path d={line(0)} className="fill-none stroke-primary" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function BoutCard({ bout, n, a, b }: { bout: Bout; n: number; a: Participant; b: Participant }) {
  const [open, setOpen] = useState(false);
  const w = bout.winner === "a" ? a : b, left = bout.hp[bout.winner === "a" ? 0 : 1];
  return (
    <li className="rounded-xl bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h4 className="min-w-0 break-words font-semibold">Bout {n}: {w.name}</h4>
        <span className="shrink-0 text-sm text-muted-foreground">{left} HP left, {bout.turns} {bout.turns === 1 ? "round" : "rounds"}</span>
      </div>
      <div className="mt-3"><HpRace bout={bout} /></div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="mt-2 flex min-h-9 items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline">{open ? "Hide the rolls" : "Show every roll"}<ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></button>
      {open && (
        <ol className="mt-2 divide-y divide-border text-sm">
          <li className="py-2 text-muted-foreground">{(bout.first === "a" ? a : b).name} is quicker and goes first.</li>
          {boutEvents(bout).map((e, i) => (
            <li key={i} className="flex items-center gap-3 py-2">
              {e.type === "clash" ? (
                <span className="flex w-[6.4rem] shrink-0 items-center gap-1.5" title="Attack roll, then defense roll">
                  <Pip n={e.attack.die} side={e.by === "me" ? "a" : "b"} /><Pip n={e.defend.die} side={e.by === "me" ? "b" : "a"} />
                  <span className="font-score whitespace-nowrap text-muted-foreground"><span className="sr-only">Totals </span>{e.attack.total}–{e.defend.total}</span>
                </span>
              ) : <span className="w-[6.4rem] shrink-0 font-medium text-stat-venom">Poison</span>}
              <span className="min-w-0 flex-1 leading-snug">{tell(e, { me: a.name, foe: b.name })}</span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

/** What happened in one Cup match, and why. */
export default function MatchRecap({ match, a, b, stage, played, result, share, onClose }: { match: Match; a: Participant; b: Participant; stage: string; played: boolean; /** The verified Cup result, only when this is the match that won it. */ result?: CupResult | null; share?: ShareMoment | null; onClose: () => void }) {
  useEffect(() => holdConfetti(), []);
  const score = [match.rounds.filter((r) => r.winner === "a").length, match.rounds.filter((r) => r.winner === "b").length];
  const aWon = match.winner_id === a.id, winner = aWon ? a : b;
  const bouts = match.rounds.every((r) => Array.isArray(r.log)) ? (match.rounds as unknown as Bout[]) : null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="block max-h-[92dvh] max-w-xl space-y-6 overflow-y-auto">
        <div className="pr-10">
          <DialogTitle className="font-display text-xl font-bold">{played ? `${winner.name} wins` : `${a.name} vs ${b.name}`}</DialogTitle>
          <DialogDescription>{stage}, best of three</DialogDescription>
          {played && result && <p className="mt-3 flex items-center gap-2.5"><CupCrown result={result} /><CupTitle result={result} /></p>}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
          <Face p={a} won={!played || aWon} />
          <p className="font-score pb-12 text-5xl font-extrabold leading-none">{played ? `${score[0]}–${score[1]}` : "vs"}</p>
          <Face p={b} won={!played || !aWon} />
        </div>
        {played && share && <div className="flex justify-center"><ShareButton moment={share} label="Share this match" /></div>}

        {!played ? <p className="text-center text-muted-foreground">This match hasn't been played yet.</p> : (
          <>
            {bouts && (
              <section aria-labelledby="why">
                <h3 id="why" className="font-semibold">Why {winner.name} won</h3>
                <ul className="mt-2 space-y-2">{whyItWon({ name: a.name, power: a.power, stats: a.stats as any }, { name: b.name, power: b.power, stats: b.stats as any }, bouts).map((r) => <li key={r} className="leading-relaxed">{r}</li>)}</ul>
              </section>
            )}

            <section aria-labelledby="paper">
              <h3 id="paper" className="font-semibold">On paper</h3>
              <dl className="mt-3 space-y-2 text-sm">
                {[...STAT_KEYS.map((k) => [NAMES[k], a.stats[k] ?? 0, b.stats[k] ?? 0, 100] as const), ["Power", a.power, b.power, Math.max(a.power, b.power)] as const].map(([name, x, y, max]) => (
                  <div key={name} className="grid grid-cols-[2.25rem_1fr_5rem_1fr_2.25rem] items-center gap-2">
                    <dd className={cn("font-score text-right text-base", x > y ? "font-bold" : "text-muted-foreground")}>{x}</dd>
                    <span className="flex h-2 justify-end overflow-hidden rounded-full bg-secondary" aria-hidden><span className="rounded-full bg-primary" style={{ width: `${(x / max) * 100}%` }} /></span>
                    <dt className="text-center text-muted-foreground">{name}</dt>
                    <span className="flex h-2 overflow-hidden rounded-full bg-secondary" aria-hidden><span className="rounded-full bg-foreground/70" style={{ width: `${(y / max) * 100}%` }} /></span>
                    <dd className={cn("font-score text-base", y > x ? "font-bold" : "text-muted-foreground")}>{y}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {bouts ? (
              <section aria-labelledby="bouts">
                <h3 id="bouts" className="font-semibold">Bout by bout</h3>
                <p className="mt-1 flex flex-wrap gap-x-5 text-sm text-muted-foreground"><span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-primary" />{a.name}'s HP</span><span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-foreground/70" />{b.name}'s HP</span></p>
                <ol className="mt-3 space-y-3">{bouts.map((x, i) => <BoutCard key={i} bout={x} n={i + 1} a={a} b={b} />)}</ol>
              </section>
            ) : (
              <section aria-labelledby="rounds">
                <h3 id="rounds" className="font-semibold">Round by round</h3>
                <ol className="mt-3 space-y-2">
                  {match.rounds.map((r, i) => (
                    <li key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg bg-card px-3 py-2.5 text-sm">
                      <span className={cn("truncate", r.winner === "a" ? "font-semibold" : "text-muted-foreground")}>{a.name}</span>
                      <span className="text-center"><span className="block text-xs text-muted-foreground">{NAMES[r.attribute] ?? r.attribute}</span><span className="font-score text-base font-semibold">{Math.round(r.a_value)} to {Math.round(r.b_value)}</span></span>
                      <span className={cn("truncate text-right", r.winner === "b" ? "font-semibold" : "text-muted-foreground")}>{b.name}</span>
                    </li>
                  ))}
                </ol>
                {match.commentary && <p className="mt-3 text-sm text-muted-foreground">{match.commentary}</p>}
              </section>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
