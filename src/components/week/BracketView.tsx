import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check } from "lucide-react";
import { TOURNAMENT, roundLabels, type Bracket, type Match } from "@/lib/tournament";
import { cn } from "@/lib/utils";

interface Props {
  bracket: Bracket;
  matches: Match[];
  myUserId?: string | null;
  /** Animate round by round. */
  playback?: boolean;
  onFinished?: () => void;
}

const NAMES: Record<string, string> = { hit_points: "HP", damage: "Damage", speed: "Speed", defense: "Defense", venom: "Venom", webcraft: "Webcraft" };

export default function BracketView({ bracket, matches, myUserId, playback = true, onFinished }: Props) {
  const totalRounds = Math.log2(bracket.size);
  const [shown, setShown] = useState(playback ? 0 : totalRounds);
  const [banner, setBanner] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState<Match | null>(null);
  const byId = useMemo(() => new Map(bracket.participants.map((p) => [p.id, p])), [bracket]);
  const labels = roundLabels(bracket.size);

  useEffect(() => { setShown(playback ? 0 : totalRounds); setBanner(null); }, [bracket.id, playback, totalRounds]);
  useEffect(() => {
    if (shown >= totalRounds) { setBanner(null); onFinished?.(); return; }
    // Cinematic: flash the round's title card, then reveal its results.
    setBanner(labels[Math.min(shown, totalRounds - 1)]);
    // Drumroll: the Final lingers longer before the champion is known.
    const ms = shown === totalRounds - 1 ? TOURNAMENT.REVEAL_MS_PER_ROUND * 1.6 : TOURNAMENT.REVEAL_MS_PER_ROUND;
    const t = setTimeout(() => { setBanner(null); setShown((s) => s + 1); }, ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, totalRounds]);

  const mine = (id: string | null) => !!id && !!myUserId && byId.get(id)?.owner_id === myUserId;
  // Large brackets: show my path plus Sweet 16 onward.
  const focusFrom = bracket.size > TOURNAMENT.FOCUS_FROM_ROUND_OF ? Math.log2(bracket.size / TOURNAMENT.FOCUS_FROM_ROUND_OF) + 1 : 1;
  const rounds = Array.from({ length: totalRounds }, (_, i) => i + 1).filter((r) => full || r >= focusFrom);
  const myEarly = !full && focusFrom > 1
    ? matches.filter((m) => m.round_number < focusFrom && (mine(m.spider_a_id) || mine(m.spider_b_id))).sort((a, b) => a.round_number - b.round_number)
    : [];

  const upset = matches.find((m) => m.id === bracket.upset_match_id);

  const MatchBox = ({ m }: { m: Match }) => {
    const revealed = m.round_number <= shown;
    const isBye = !m.spider_b_id;
    const own = mine(m.spider_a_id) || mine(m.spider_b_id);
    return (
      <button
        type="button"
        disabled={isBye}
        onClick={() => setOpen(m)}
        className={cn("block w-full overflow-hidden rounded-xl border bg-card text-left text-sm transition-colors enabled:hover:bg-accent", own ? "border-primary/70" : "border-border", !revealed && "opacity-60")}
      >
        {[m.spider_a_id, m.spider_b_id].map((id, i) => {
          const p = id ? byId.get(id) : undefined;
          const won = revealed && !!id && m.winner_id === id;
          const lost = revealed && !!id && !won;
          return (
            <span key={i} className={cn("flex h-14 items-center gap-3 px-3", i === 0 && "border-b border-border")}>
              {!p ? <span className="text-muted-foreground">Bye, moves on</span> : (
                <>
                  {p.image_url ? <img src={p.image_url} alt="" loading="lazy" className={cn("h-10 w-10 shrink-0 rounded-lg object-cover", lost && "opacity-40")} /> : <span className="h-10 w-10 shrink-0 rounded-lg bg-secondary" />}
                  <span className={cn("min-w-0 flex-1 truncate", won && "font-semibold", lost && "text-muted-foreground")}>{p.name}</span>
                  {won && <Check className="h-4 w-4 shrink-0 text-success" aria-label="Won" />}
                </>
              )}
            </span>
          );
        })}
      </button>
    );
  };

  const playing = shown < totalRounds;
  return (
    <div className="space-y-5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold sm:text-2xl" aria-live="polite">{playing ? banner ?? labels[Math.min(shown, totalRounds - 1)] : "Bracket"}</h2>
        {playing && <Button size="sm" variant="outline" onClick={() => setShown(totalRounds)}>Skip to the result</Button>}
      </div>

      {myEarly.length > 0 && (
        <div>
          <h3 className="mb-3 font-semibold">Your path</h3>
          <div className="grid gap-3 sm:grid-cols-2">{myEarly.map((m) => <div key={m.id}><p className="mb-1.5 text-sm text-muted-foreground">{labels[m.round_number - 1]}</p><MatchBox m={m} /></div>)}</div>
        </div>
      )}

      <div className="-mx-4 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="Bracket rounds">
        <div className="flex min-w-max gap-5">
          {rounds.map((r) => (
            <div key={r} className="flex w-64 shrink-0 flex-col">
              <h3 className={cn("mb-3 text-sm font-semibold", r === shown + 1 && playing ? "text-primary" : r > shown && "text-muted-foreground")}>{labels[r - 1]}</h3>
              <div className="flex flex-1 flex-col justify-around gap-4">
                {matches.filter((m) => m.round_number === r).sort((a, b) => a.slot - b.slot).map((m) => <MatchBox key={m.id} m={m} />)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {focusFrom > 1 && (
        <Button variant="ghost" size="sm" className="w-full" onClick={() => setFull((f) => !f)}>
          {full ? "Show highlights only" : "View full bracket"}
        </Button>
      )}

      {upset && shown >= upset.round_number && (
        <button type="button" onClick={() => setOpen(upset)} className="w-full rounded-xl bg-card p-4 text-left transition-colors hover:bg-accent">
          <div className="font-semibold">Upset of the week</div>
          <div className="mt-1 text-sm text-muted-foreground">{upset.commentary}</div>
        </button>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {open && (() => {
            const a = open.spider_a_id ? byId.get(open.spider_a_id) : undefined;
            const b = open.spider_b_id ? byId.get(open.spider_b_id) : undefined;
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="font-display text-xl font-bold">{a?.name} vs {b?.name}</DialogTitle>
                  <DialogDescription>{labels[open.round_number - 1]}, best of three</DialogDescription>
                </DialogHeader>
                {open.round_number <= shown ? (
                  <div className="space-y-2">
                    {open.rounds.map((r, i) => (
                      <div key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg bg-secondary/60 px-3 py-2.5 text-sm">
                          <span className={cn("truncate", r.winner === "a" ? "font-semibold" : "text-muted-foreground")}>{a?.name}</span>
                          <span className="text-center"><span className="block text-xs text-muted-foreground">{NAMES[r.attribute] ?? r.attribute}</span><span className="font-score text-base font-semibold">{Math.round(r.a_value)} to {Math.round(r.b_value)}</span></span>
                          <span className={cn("truncate text-right", r.winner === "b" ? "font-semibold" : "text-muted-foreground")}>{b?.name}</span>
                        </div>
                    ))}
                    {open.commentary && <p className="pt-1 text-sm text-muted-foreground">{open.commentary}</p>}
                  </div>
                ) : <p className="text-sm text-muted-foreground">This match hasn't been played yet.</p>}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
