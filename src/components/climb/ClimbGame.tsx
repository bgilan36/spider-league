import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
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
import { CLIMB, climbOn, playTurn, powerOf, startRun, UPGRADES, wonCup, type ClimbSpider, type Run, type UpgradeId } from "@/lib/climb/climb";
import { addCup, clearRun, readCups, saveRun, type Whose } from "@/lib/climb/save";
import { useConfetti } from "@/hooks/useConfetti";
import { returning } from "@/lib/returning";
import { splitSpecies } from "@/lib/species.js";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import DemoChampion from "./DemoChampion";
import SilkLine from "./SilkLine";

const dice = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const ROUND = ["first match", "second match", "final"];

/** The run as the match screen wants to see it. */
function asMatch(run: Run): LiveFight {
  const done = run.over || !!run.offer, power = powerOf(run.stats);
  return {
    fight_id: `demo-${run.beaten.length}`, turn: run.turn, fight: run.fight, difficulty: "even",
    mine: { ...run.me, power_score: power }, opponent: run.foe,
    result: done ? { won: !run.over || wonCup(run), gains: {}, rounds: run.fight.round, power_before: power, power_after: power, room: 0 } : null,
  };
}

/** A whole demo tournament, from the first match to the Demo Cup or a knockout. The dice are rolled here: nothing is at stake, so there's no one to ask. */
export default function ClimbGame({ me, whose, field, resume, caught, onClose }: { me: ClimbSpider; whose: Whose; field: ClimbSpider[]; resume?: Run; /** How many spiders this player has caught. */ caught: number; onClose: () => void }) {
  const [run, setRun] = useState<Run>(() => resume ?? startRun(me, field, dice));
  /** Counts the matches shown, so each gets a fresh screen. */
  const [shown, setShown] = useState(0);
  const [ended, setEnded] = useState<Run | null>(null);
  /** The run as it really stands. `run` only moves on between matches, so the match on screen isn't disturbed. */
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
    if (next.over) { clearRun(); if (wonCup(next)) addCup(); } else saveRun(next, whose);
    const answer = { ...asMatch(next), events, note: saved ? `The safety line catches ${next.me.nickname}.` : undefined };
    last.current = { turn: at.turn, answer };
    return answer;
  }, [whose]);

  const first = useMemo(() => !resume && readCups() === 0, []); // eslint-disable-line react-hooks/exhaustive-deps
  const over = useCallback(() => {
    const end = now.current;
    if (!end.over) return;
    void track("climb_ended", { with: whose, beaten: end.beaten.length });
    timer.current = window.setTimeout(() => setEnded(end), wonCup(end) ? 1900 : 1500);
  }, [whose]);

  const take = (id: UpgradeId) => { const next = climbOn(now.current, id, field, dice); now.current = next; last.current = null; saveRun(next, whose); setRun(next); setShown((n) => n + 1); };
  const again = () => { const next = startRun(me, field, dice); now.current = next; last.current = null; setEnded(null); setRun(next); setShown((n) => n + 1); void track("climb_started", { with: whose, again: true }); };

  // A saved one can be picked up after a win, when the spider just beaten is already counted.
  const before = run.beaten.filter((s) => s.id !== run.foe.id), match = before.length + 1, final = match === CLIMB.MATCHES;

  return (
    <RingDialog onClose={onClose}>
      {ended ? <TheEnd me={me} whose={whose} caught={caught} run={ended} onAgain={again} onClose={onClose} /> : (
        <SparRing
          key={shown} live={asMatch(run)} play={play} pace={0.8} arrives={shown > 0 && before.length > 0} zone={run.owned.includes("eyes") ? 1.5 : 1} onOver={over}
          rested={() => (now.current.over ? now.current.fight.me.hp : now.current.hp)} hint={match === 1 && first ? `Choose an attack for ${me.nickname}, then time your tap.` : undefined}
          top={<div className="flex items-center justify-between gap-4 pr-10"><p className="font-display text-xl font-bold">{final ? "The final" : `Match ${match} of ${CLIMB.MATCHES}`}</p><SilkLine beaten={before} foe={run.foe} /></div>}
          closing={(at) => { if (!at.result?.won) return `${at.opponent.nickname} wins ${final ? "the final" : "this one"}.`; if (now.current.over) return `That's ${CLIMB.MATCHES} in a row. The Demo Cup goes to ${me.nickname}.`; const back = now.current.hp - at.fight.me.hp; return back > 0 ? `${at.opponent.nickname} is beaten. ${me.nickname} rests and gets ${back} HP back.` : `${at.opponent.nickname} is beaten, and ${me.nickname} is in perfect shape.`; }}
          ending={() => (now.current.offer ? <Upgrades run={now.current} onTake={take} /> : null)}
        />
      )}
    </RingDialog>
  );
}

function Upgrades({ run, onTake }: { run: Run; onTake: (id: UpgradeId) => void }) {
  return (
    <div className="space-y-2">
      <p className="px-4 text-sm text-muted-foreground">Choose an upgrade for the {run.beaten.length + 1 === CLIMB.MATCHES ? "final" : "next match"}</p>
      {(run.offer ?? []).map((id) => { const u = UPGRADES[id]; return (
        <button key={id} type="button" onClick={() => onTake(id)} className="w-full rounded-xl bg-card px-4 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{u.name}</span><span className="text-sm font-medium text-primary">{u.what}</span></span>
          <span className="block text-sm text-muted-foreground">{u.fact}</span>
        </button>
      ); })}
      {run.next && (
        <p className="flex min-w-0 items-center gap-2.5 px-4 pt-1 text-sm text-muted-foreground">
          <SmallPhoto src={run.next.image_url} className="h-8 w-8 shrink-0 rounded-full object-cover" />
          <span className="min-w-0 flex-1 truncate">{run.beaten.length + 1 === CLIMB.MATCHES ? "In the final" : "Next"}: <span className="font-medium text-foreground">{run.next.nickname}</span>, {splitSpecies(run.next.species).common}</span>
          <span className="shrink-0"><span className="font-score text-base font-bold text-foreground">{run.next.power_score}</span> Power</span>
        </p>
      )}
    </div>
  );
}

const list = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

function TheEnd({ me, whose, caught, run, onAgain, onClose }: { me: ClimbSpider; whose: Whose; caught: number; run: Run; onAgain: () => void; onClose: () => void }) {
  const won = wonCup(run), title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return won ? <Won me={me} whose={whose} caught={caught} run={run} title={title} onAgain={onAgain} onClose={onClose} /> : <Lost me={me} caught={caught} run={run} title={title} onAgain={onAgain} onClose={onClose} />;
}

interface EndProps { me: ClimbSpider; caught: number; run: Run; title: RefObject<HTMLHeadingElement>; onAgain: () => void; onClose: () => void }

/** They've just won something, so this is the moment to offer the real game. */
function Won({ me, whose, caught, run, title, onAgain, onClose }: EndProps & { whose: Whose }) {
  const { user, isDemo } = useAuth();
  const { fireConfetti } = useConfetti();
  useEffect(() => fireConfetti("champion"), [fireConfetti]);
  const cups = useMemo(readCups, []), visitor = !user || isDemo, next = visitor || caught === 0;
  return (
    <>
      <div className="flex flex-col items-center text-center max-sm:my-auto">
        <DemoChampion className="spar-arrive w-64 max-w-full max-sm:mt-6 sm:w-72" />
        <DialogTitle ref={title} tabIndex={-1} className="mt-6 font-display text-3xl font-extrabold leading-tight outline-none sm:text-4xl">{me.nickname} wins the Demo Cup</DialogTitle>
        <DialogDescription className="mt-2 max-w-[42ch] leading-relaxed text-muted-foreground">
          {cups > 1 ? `Three in a row again. That makes ${cups} Demo Cups for you.` : `Three in a row, over ${list(run.beaten.map((s) => s.nickname))}.`}
        </DialogDescription>
      </div>
      {next ? (
        <section aria-labelledby="real-one" className="rounded-2xl border border-primary/50 bg-primary/10 p-5 text-center sm:p-6">
          <h3 id="real-one" className="font-display text-xl font-bold leading-tight">Now win the real one</h3>
          <p className="mx-auto mt-1.5 max-w-[44ch] text-balance text-sm leading-relaxed text-foreground/85">Photograph a spider of your own, train it during the week, and send it into the Spider Cup on Sunday. It's free.</p>
          <div className="mt-4 space-y-3"><JoinIn /></div>
        </section>
      ) : <Button size="lg" className="w-full" onClick={onAgain}>Play again</Button>}
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
        {next && <button type="button" onClick={onAgain} className={TEXT_BUTTON}>Play again</button>}
        <button type="button" onClick={onClose} className={TEXT_BUTTON}>Choose another spider</button>
        <ShareButton size="sm" variant="ghost" label="Share the win" moment={{ kind: "climb", spider: me, mine: whose !== "borrowed" }} />
      </div>
    </>
  );
}
const TEXT_BUTTON = "min-h-11 rounded-md text-sm font-medium text-primary hover:underline";

/** The way into the real game, for whoever this is. */
function JoinIn() {
  const { user, isDemo } = useAuth();
  const wide = "w-full", logIn = { next: "/upload" };
  if (isDemo) return <CreateAccountButton from="demo_cup" size="lg" className={wide} />;
  if (user) return <Button asChild size="lg" className={wide}><Link to="/upload#where">Find your first spider</Link></Button>;
  // Someone who came from our email has an account already, with whatever they caught before in it.
  if (returning()) return <><Button asChild size="lg" className={wide}><Link to="/auth" state={logIn}>Log in and play for real</Link></Button><CreateAccountLink size="lg" variant="outline" className={cn(wide, "bg-background/60")} next="/upload" /></>;
  return <><CreateAccountLink size="lg" className={wide} next="/upload" /><p className="text-sm text-muted-foreground">Already have one? <Link to="/auth" state={logIn} className="font-medium text-primary hover:underline">Log in</Link></p></>;
}

function Lost({ me, caught, run, title, onAgain, onClose }: EndProps) {
  const { user, isDemo } = useAuth();
  const { beaten, foe } = run, lostIn = ROUND[beaten.length], visitor = !user || isDemo;
  const join = isDemo ? <CreateAccountButton from="climb" size="lg" variant="outline" />
    : !user ? (returning() ? <Button asChild size="lg" variant="outline"><Link to="/auth" state={{ next: "/upload" }}>Log in</Link></Button> : <CreateAccountLink size="lg" variant="outline" next="/upload" />)
    : <Button asChild size="lg" variant="outline"><Link to="/upload#where">Find a spider</Link></Button>;
  return (
    <>
      <div className="flex items-center gap-4 pr-10">
        <SmallPhoto src={me.image_url} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
        <p className="min-w-0 text-muted-foreground"><span className="block truncate font-semibold text-foreground">{me.nickname}</span>{splitSpecies(me.species).common}</p>
      </div>
      <div className="max-sm:my-auto">
        <DialogTitle ref={title} tabIndex={-1} className="font-display text-3xl font-extrabold leading-tight outline-none sm:text-4xl">Out in the {lostIn}</DialogTitle>
        <DialogDescription className="mt-3 max-w-[42ch] leading-relaxed text-muted-foreground">
          {lostIn === "final" ? `One win short. ${foe.nickname} takes the Demo Cup this time.` : `${foe.nickname} goes through. The dice will be different next time.`}
        </DialogDescription>
        {beaten.length > 0 && (
          <ul className="-ml-3 mt-5 flex gap-3" aria-label="Beaten along the way">
            {beaten.map((s) => <li key={s.id} className="w-20 text-center"><SmallPhoto src={s.image_url} className="mx-auto h-14 w-14 rounded-full object-cover" /><span className="mt-1.5 block truncate text-sm text-muted-foreground">{s.nickname}</span></li>)}
          </ul>
        )}
      </div>

      <div className="space-y-3 max-sm:mt-auto">
        {visitor || caught === 0 ? (
          <>
            <p className="text-sm leading-relaxed">That was the demo. In the real game you photograph your own spider, train it during the week, and enter it in the Spider Cup on Sunday.</p>
            <div className="grid gap-3 sm:grid-cols-2"><Button size="lg" onClick={onAgain}>Try again</Button>{join}</div>
          </>
        ) : <Button size="lg" className="w-full" onClick={onAgain}>Try again</Button>}
        <button type="button" onClick={onClose} className="rounded-md py-2 text-sm font-medium text-primary hover:underline">Choose another spider</button>
      </div>
    </>
  );
}
