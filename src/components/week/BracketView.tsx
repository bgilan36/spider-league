import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import BracketRounds, { Waiting } from "@/components/week/BracketRounds";
import MatchRecap from "@/components/week/MatchRecap";
import { isCupWinner, type CupResult } from "@/lib/cupAward";
import { playbackAt } from "@/lib/playback";
import { matchMoment } from "@/lib/share/champion";
import { TOURNAMENT, roundLabels, type Bracket, type GameWeek, type Match, type Participant } from "@/lib/tournament";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { cn } from "@/lib/utils";

interface Props {
  bracket: Bracket;
  matches: Match[];
  myUserId?: string | null;
  /** Play it round by round. */
  playback?: boolean;
  onFinished?: () => void;
  /** The verified result, for the crown in the final. */
  result?: CupResult | null;
  /** The Cup's week. With it, a finished match can be shared. */
  week?: GameWeek | null;
  /** Start of a match's ID, from a shared link, to open right away. */
  openMatch?: string | null;
}

/** How long a round's results stay up before the next one starts. */
const HOLD_MS = 1700;

function MatchBox({ match: m, byId, known, revealed, live, crown, myUserId, order, onOpen }: {
  match: Match; byId: Map<string, Participant>; known: boolean; revealed: boolean;
  /** Being played now. */
  live: boolean;
  /** The verified result, only on the match that won the Cup. */
  crown: CupResult | null;
  myUserId?: string | null;
  /** Results come in one after another down the round. */
  order: number;
  onOpen: () => void;
}) {
  const delay = { transitionDelay: `${order * 90}ms`, animationDelay: `${order * 90}ms` };
  const bye = !m.spider_b_id;
  return (
    <button
      type="button"
      disabled={bye || !revealed}
      onClick={onOpen}
      className={cn("block w-full overflow-hidden rounded-xl border text-left text-sm transition-colors duration-300 enabled:hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", known ? "bg-card" : "bg-transparent", live ? "border-primary" : "border-border")}
    >
      {!known ? <Waiting slot={m.slot} /> : [m.spider_a_id, m.spider_b_id].map((id, i) => {
        const p = id ? byId.get(id) : undefined;
        const won = revealed && !!id && m.winner_id === id, lost = revealed && !!id && !won, mine = !!p && !!myUserId && p.owner_id === myUserId;
        return (
          <span key={i} className={cn("flex min-h-14 items-center gap-3 px-3 py-1.5", i === 0 && "border-b border-border", mine && "bg-primary/10")}>
            {!p ? <span className="text-muted-foreground">Bye, moves on</span> : (
              <>
                {p.image_url ? <SmallPhoto src={p.image_url} alt="" loading="lazy" style={delay} className={cn("h-10 w-10 shrink-0 rounded-lg object-cover transition-opacity duration-500", lost && "opacity-40")} /> : <span className="h-10 w-10 shrink-0 rounded-lg bg-secondary" />}
                <span style={delay} className={cn("min-w-0 flex-1 transition-colors duration-500", won && "font-semibold", lost && "text-muted-foreground")}>
                  <span className="flex items-center gap-2"><span className="truncate">{p.name}</span>{won && crown && <CupCrown result={crown} width={30} />}</span>
                  {won && crown && <CupTitle result={crown} className="mt-0.5 text-xs" />}
                  {mine && <span className="sr-only">, yours</span>}
                </span>
                {revealed && !bye && <span style={delay} className={cn("font-score text-lg font-bold animate-in fade-in fill-mode-backwards duration-300", won ? "text-foreground" : "text-muted-foreground")}>{m.rounds.filter((r) => r.winner === (i === 0 ? "a" : "b")).length}</span>}
                {won && !crown && <Check style={delay} className="h-4 w-4 shrink-0 text-success animate-in fade-in zoom-in-50 fill-mode-backwards duration-300" aria-label="Won" />}
              </>
            )}
          </span>
        );
      })}
    </button>
  );
}

export default function BracketView({ bracket, matches, myUserId, playback = true, onFinished, result, week, openMatch }: Props) {
  const totalRounds = Math.log2(bracket.size), labels = roundLabels(bracket.size);
  const [step, setStep] = useState(playback ? 0 : totalRounds * 2);
  const { revealed, known, current, waiting, playing } = playbackAt(step, totalRounds);
  const [full, setFull] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState<Match | null>(() => (openMatch && matches.find((m) => m.id.startsWith(openMatch) && m.spider_b_id)) || null);
  const byId = useMemo(() => new Map(bracket.participants.map((p) => [p.id, p])), [bracket]);

  useEffect(() => { setStep(playback ? 0 : totalRounds * 2); }, [bracket.id, playback, totalRounds]);
  // On a phone the round on show follows along, whatever was picked before.
  useEffect(() => setPicked(null), [current]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!playing) onFinished?.(); }, [playing]);
  // The rounds wait while someone reads about a match.
  const reading = !!open;
  useEffect(() => {
    if (!playing || reading) return;
    const last = current === totalRounds;
    // The final takes longer to call.
    const t = setTimeout(() => setStep((s) => s + 1), waiting ? TOURNAMENT.REVEAL_MS_PER_ROUND * (last ? 1.6 : 1) : HOLD_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, totalRounds, reading]);

  const mine = (id: string | null) => !!id && !!myUserId && byId.get(id)?.owner_id === myUserId;
  // Large brackets: show my path plus Sweet 16 onward.
  const focusFrom = bracket.size > TOURNAMENT.FOCUS_FROM_ROUND_OF ? Math.log2(bracket.size / TOURNAMENT.FOCUS_FROM_ROUND_OF) + 1 : 1;
  const inRound = (r: number) => matches.filter((m) => m.round_number === r).sort((a, b) => a.slot - b.slot);
  const crownFor = (m: Match) => (m.round_number === totalRounds && isCupWinner(result, { cupId: bracket.week_id, participantId: m.winner_id }) ? result ?? null : null);
  const box = (m: Match, order: number) => (
    <MatchBox key={m.id} match={m} byId={byId} known={m.round_number <= known} revealed={m.round_number <= revealed} live={waiting && m.round_number === current} crown={crownFor(m)} myUserId={myUserId} order={playing ? order : 0} onOpen={() => setOpen(m)} />
  );
  const rounds = Array.from({ length: totalRounds }, (_, i) => i + 1).filter((r) => full || r >= focusFrom).map((r) => ({ number: r, label: labels[r - 1], matches: inRound(r).map(box) }));
  const myEarly = !full && focusFrom > 1
    ? matches.filter((m) => m.round_number < focusFrom && m.round_number <= known && (mine(m.spider_a_id) || mine(m.spider_b_id))).sort((a, b) => a.round_number - b.round_number)
    : [];
  const upset = matches.find((m) => m.id === bracket.upset_match_id);

  return (
    <div className="space-y-5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold sm:text-2xl" aria-live="polite">{playing ? labels[current - 1] : "Bracket"}</h2>
          {!playing && <p className="mt-1 text-sm text-muted-foreground">Open any match to see how it was won.</p>}
        </div>
        {playing && <Button size="sm" variant="outline" className="shrink-0" onClick={() => setStep(totalRounds * 2)}>Skip to the result</Button>}
      </div>

      {myEarly.length > 0 && (
        <div>
          <h3 className="mb-3 font-semibold">Your path</h3>
          <div className="grid gap-3 sm:grid-cols-2">{myEarly.map((m) => <div key={m.id}><p className="mb-1.5 text-sm text-muted-foreground">{labels[m.round_number - 1]}</p>{box(m, 0)}</div>)}</div>
        </div>
      )}

      <BracketRounds rounds={rounds} current={current} playing={playing} picked={picked ?? current} onPick={setPicked} />

      {focusFrom > 1 && (
        <Button variant="ghost" size="sm" className="w-full" onClick={() => setFull((f) => !f)}>
          {full ? "Show highlights only" : "Show the whole bracket"}
        </Button>
      )}

      {upset && revealed >= upset.round_number && (
        <button type="button" onClick={() => setOpen(upset)} className="w-full rounded-xl bg-card p-4 text-left transition-colors hover:bg-accent">
          <div className="font-semibold">Upset of the week</div>
          <div className="mt-1 text-sm text-muted-foreground">{upset.commentary}</div>
        </button>
      )}

      {open && (() => {
        const a = byId.get(open.spider_a_id ?? ""), b = byId.get(open.spider_b_id ?? ""), stage = labels[open.round_number - 1];
        return a && b ? <MatchRecap match={open} a={a} b={b} stage={stage} result={crownFor(open)} share={matchMoment(open, a, b, stage, week ?? null, myUserId ?? undefined)} onClose={() => setOpen(null)} /> : null;
      })()}
    </div>
  );
}
