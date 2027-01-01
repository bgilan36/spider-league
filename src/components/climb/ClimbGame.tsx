import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import CreateAccountLink from "@/components/auth/CreateAccountLink";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";
import ShareButton from "@/components/share/ShareButton";
import { RingDialog, SparRing, type Choice } from "@/components/spar/SparFight";
import type { LiveFight, TurnResult } from "@/components/spar/fight";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { climbOn, playTurn, powerOf, startRun, UPGRADES, type ClimbSpider, type Run, type UpgradeId } from "@/lib/climb/climb";
import { clearRun, readBest, saveBest, saveRun, type Whose } from "@/lib/climb/save";
import { returning } from "@/lib/returning";
import { splitSpecies } from "@/lib/species.js";
import { track } from "@/lib/track";
import SilkLine from "./SilkLine";

const dice = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const spiders = (n: number) => (n === 1 ? "1 spider" : `${n} spiders`);

/** The run as the match screen wants to see it. */
function asMatch(run: Run): LiveFight {
  const done = run.over || !!run.offer, power = powerOf(run.stats);
  return {
    fight_id: `climb-${run.beaten.length}`, turn: run.turn, fight: run.fight, difficulty: "even",
    mine: { ...run.me, power_score: power }, opponent: run.foe,
    result: done ? { won: !run.over, gains: {}, rounds: run.fight.round, power_before: power, power_after: power, room: 0 } : null,
  };
}

/** A whole climb, from the first fight to the last. The dice are rolled here: nothing is at stake, so there's no one to ask. */
export default function ClimbGame({ me, whose, field, resume, caught, onClose }: { me: ClimbSpider; whose: Whose; field: ClimbSpider[]; resume?: Run; /** How many spiders this player has caught. */ caught: number; onClose: () => void }) {
  const [run, setRun] = useState<Run>(() => resume ?? startRun(me, field, dice));
  const [climb, setClimb] = useState(0);
  /** Counts the fights shown, so each gets a fresh screen. */
  const [shown, setShown] = useState(0);
  const [ended, setEnded] = useState<{ beaten: ClimbSpider[]; best: number } | null>(null);
  /** The run as it really stands. `run` only moves on between fights, so the match on screen isn't disturbed. */
  const now = useRef(run);
  const last = useRef<{ turn: number; answer: TurnResult } | null>(null);
  const timer = useRef<number>();
  const began = useRef(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (!resume && !began.current) { began.current = true; void track("climb_started", { with: whose }); } }, [resume, whose]);

  const play = useCallback(async (at: LiveFight, choice: Choice): Promise<TurnResult> => {
    if (last.current?.turn === at.turn && last.current.answer.fight_id === at.fight_id) return last.current.answer;
    const { run: next, events, saved } = playTurn(now.current, choice, dice);
    now.current = next;
    if (next.over) { clearRun(); saveBest(next.beaten.length); } else saveRun(next, whose);
    const answer = { ...asMatch(next), events, note: saved ? `The safety line catches ${next.me.nickname}.` : undefined };
    last.current = { turn: at.turn, answer };
    return answer;
  }, [whose]);

  const best = useMemo(readBest, [climb]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = useCallback((at: LiveFight) => {
    if (at.result?.won) return;
    const { beaten } = now.current;
    void track("climb_ended", { with: whose, beaten: beaten.length });
    timer.current = window.setTimeout(() => setEnded({ beaten, best }), 1500);
  }, [whose, best]);

  const take = (id: UpgradeId) => { const next = climbOn(now.current, id, field, dice); now.current = next; last.current = null; saveRun(next, whose); setRun(next); setShown((n) => n + 1); };
  const again = () => { const next = startRun(me, field, dice); now.current = next; last.current = null; setEnded(null); setRun(next); setShown((n) => n + 1); setClimb((c) => c + 1); void track("climb_started", { with: whose, again: true }); };

  // A saved climb can be picked up after a win, when the one just beaten is already counted.
  const before = run.beaten.filter((s) => s.id !== run.foe.id);

  return (
    <RingDialog onClose={onClose}>
      {ended ? <TheEnd me={me} whose={whose} caught={caught} beaten={ended.beaten} best={ended.best} onAgain={again} onClose={onClose} /> : (
        <SparRing
          key={shown} live={asMatch(run)} play={play} pace={0.8} arrives={shown > 0 && before.length > 0} zone={run.owned.includes("eyes") ? 1.5 : 1} onOver={over}
          rested={() => (now.current.over ? 0 : now.current.hp)} hint={before.length === 0 && best === 0 ? `Choose an attack for ${me.nickname}, then time your tap.` : undefined}
          top={<div className="flex items-center gap-4 pr-9"><p className="font-display shrink-0 text-xl font-bold">Spider {before.length + 1}</p><SilkLine beaten={before} foe={run.foe} /></div>}
          closing={(at) => { if (!at.result?.won) return `${at.opponent.nickname} ends the climb.`; const back = now.current.hp - at.fight.me.hp; return back > 0 ? `${at.opponent.nickname} is beaten. ${me.nickname} rests and gets ${back} HP back.` : `${at.opponent.nickname} is beaten, and ${me.nickname} is in perfect shape.`; }}
          ending={(at) => (at.result?.won ? <Upgrades run={now.current} onTake={take} /> : null)}
        />
      )}
    </RingDialog>
  );
}

function Upgrades({ run, onTake }: { run: Run; onTake: (id: UpgradeId) => void }) {
  return (
    <div className="space-y-2">
      <p className="px-4 text-sm text-muted-foreground">Choose an upgrade to climb on</p>
      {(run.offer ?? []).map((id) => { const u = UPGRADES[id]; return (
        <button key={id} type="button" onClick={() => onTake(id)} className="w-full rounded-xl bg-card px-4 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{u.name}</span><span className="text-sm font-medium text-primary">{u.what}</span></span>
          <span className="block text-sm text-muted-foreground">{u.fact}</span>
        </button>
      ); })}
      {run.next && (
        <p className="flex min-w-0 items-center gap-2.5 px-4 pt-1 text-sm text-muted-foreground">
          <SmallPhoto src={run.next.image_url} className="h-8 w-8 shrink-0 rounded-full object-cover" />
          <span className="min-w-0 flex-1 truncate">Next: <span className="font-medium text-foreground">{run.next.nickname}</span>, {splitSpecies(run.next.species).common}</span>
          <span className="shrink-0"><span className="font-score text-base font-bold text-foreground">{run.next.power_score}</span> Power</span>
        </p>
      )}
    </div>
  );
}

function TheEnd({ me, whose, caught, beaten, best, onAgain, onClose }: { me: ClimbSpider; whose: Whose; caught: number; beaten: ClimbSpider[]; best: number; onAgain: () => void; onClose: () => void }) {
  const { user, isDemo } = useAuth();
  const n = beaten.length, record = n > best, mine = whose !== "borrowed";
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const toughest = [...beaten].sort((a, b) => b.power_score - a.power_score)[0];
  return (
    <>
      <div className="flex items-center gap-4 pr-10">
        <SmallPhoto src={me.image_url} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
        <p className="min-w-0 text-muted-foreground"><span className="block truncate font-semibold text-foreground">{me.nickname}</span>{splitSpecies(me.species).common}</p>
      </div>
      <div className="max-sm:my-auto">
        <DialogTitle ref={title} tabIndex={-1} className="font-display text-3xl font-extrabold leading-tight outline-none sm:text-4xl">
          {n === 0 ? "Beaten by the first one" : <><span className="font-score mb-1 block text-[6.5rem] font-extrabold leading-[0.85] text-primary sm:text-[8rem]">{n}</span>{n === 1 ? "spider beaten" : "spiders beaten"}</>}
        </DialogTitle>
        <DialogDescription className="mt-3 max-w-[42ch] leading-relaxed text-muted-foreground">
          {n === 0 ? "It happens to the best of them. The dice will be different next time." : `${record && best > 0 ? `That's your best climb yet. It was ${best}.` : record ? "That's the one to beat." : n === best ? "That ties your best climb." : `Your best is ${best}.`} ${n > 1 ? `The toughest was ${toughest.nickname}, at ${toughest.power_score} Power.` : ""}`}
        </DialogDescription>
        {n > 0 && (
          <ul className="relative mt-6 flex flex-wrap gap-x-2 gap-y-3" aria-label="Beaten on the way up">
            <span aria-hidden className="absolute inset-x-0 top-6 h-px bg-foreground/30" />
            {beaten.slice(0, 12).map((s) => <li key={s.id} className="relative"><SmallPhoto src={s.image_url} alt={s.nickname} className="h-12 w-12 rounded-full object-cover ring-4 ring-background" /></li>)}
            {n > 12 && <li className="relative grid h-12 place-items-center bg-background px-2 text-sm text-muted-foreground">and {n - 12} more</li>}
          </ul>
        )}
      </div>

      <div className="space-y-3 max-sm:mt-auto">
        {!user || isDemo ? (
          <>
            <p className="text-sm leading-relaxed">{n > 0 ? "Now find one of your own." : "Your own spider might do better."} Any spider you photograph can climb, and it goes into Sunday's Spider Cup too.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {isDemo ? <CreateAccountButton from="climb" size="lg" /> : returning() ? <Button asChild size="lg"><Link to="/auth" state={{ next: "/upload" }}>Log in</Link></Button> : <CreateAccountLink size="lg" next="/upload" />}
              <Button size="lg" variant="outline" onClick={onAgain}>Climb again</Button>
            </div>
          </>
        ) : caught === 0 ? (
          <>
            <p className="text-sm leading-relaxed">{n > 0 ? "Now find one of your own." : "Your own spider might do better."} Any spider you photograph can climb, and it goes into Sunday's Spider Cup too.</p>
            <div className="grid gap-3 sm:grid-cols-2"><Button asChild size="lg"><Link to="/upload#where">Find a spider</Link></Button><Button size="lg" variant="outline" onClick={onAgain}>Climb again</Button></div>
          </>
        ) : <Button size="lg" className="w-full" onClick={onAgain}>Climb again</Button>}
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <button type="button" onClick={onClose} className="rounded-md py-2 text-sm font-medium text-primary hover:underline">Choose another spider</button>
          {n > 0 && <ShareButton size="sm" variant="ghost" label={`Share ${spiders(n)}`} moment={{ kind: "climb", spider: me, mine, beaten: n }} />}
        </div>
      </div>
    </>
  );
}
