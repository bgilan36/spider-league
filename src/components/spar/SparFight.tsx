import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import ShareButton from "@/components/share/ShareButton";
import SpinningWeb from "@/components/upload/SpinningWeb";
import { STAT_KEYS } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import D20 from "./D20";
import SilkBurst from "./SilkBurst";
import TimingBar from "./TimingBar";
import { callSpar, SparError } from "./useSparring";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { FIGHT, followUp, guardsFor, GUARD_NAME, GUARD_STAT, movesFor, MOVE_NAME, MOVE_STAT, oddsToLand, oddsToStop, STAT_NAME, strengthOf, tell, type FightEvent, type FightState, type Guard, type LiveFight, type Move, type Roll, type Side, type SparCorner, type Timing, type TurnResult } from "./fight";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const STEADY = "spar-always-plus-two";
const readSteady = () => { try { const v = localStorage.getItem(STEADY); return v === null ? calm() : v === "1"; } catch { return calm(); } };

type Mood = "choose" | "timing" | "rolling" | "playing" | "stuck" | "over";
interface Look { hp: number; poison: boolean; tangled: boolean; float: { id: number; text: string } | null; burst?: "hit" | "block" }
const lookOf = (f: FightState["me"]): Look => ({ hp: f.hp, poison: !!f.poison, tangled: f.tangled, float: null });

function Corner({ who, look, max, side, lost }: { who: SparCorner; look: Look; max: number; side: Side; lost: boolean }) {
  const share = Math.max(0, look.hp / max);
  return (
    <div className={cn("min-w-0 transition-opacity duration-500", lost && "opacity-45")}>
      <div key={look.float?.id ?? "still"} className={cn("relative aspect-[4/3] overflow-hidden rounded-xl bg-secondary sm:aspect-square max-sm:[@media(min-height:740px)]:aspect-square max-sm:[@media(max-height:700px)]:aspect-[3/2] sm:[@media(max-height:940px)]:aspect-[5/4] sm:[@media(max-height:800px)]:aspect-[2/1]", look.float && look.burst !== "block" && "spar-hit")}>
        <SmallPhoto src={who.image_url} alt="" className="h-full w-full object-cover" />
        {look.poison && <span className="absolute inset-0 bg-stat-venom/25 shadow-[inset_0_0_0_3px_hsl(var(--stat-venom))]" />}
        {look.tangled && <SpinningWeb done={false} quick />}
        {look.burst === "block" && <span className="spar-shield absolute inset-0 rounded-xl" />}
        {look.burst && <SilkBurst className="left-1/2 top-1/2 h-[118%] w-[118%] max-w-none -translate-x-1/2 -translate-y-1/2" />}
        {look.float && <span className={cn("spar-float font-score absolute inset-x-0 top-1/3 text-center text-4xl font-extrabold [text-shadow:0_2px_10px_rgb(0_0_0/.9)]", look.burst ? "text-primary" : "text-white")}>{look.float.text}</span>}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <p className="truncate font-semibold">{who.nickname}</p>
        <p className="shrink-0 text-sm text-muted-foreground"><span className="font-score text-lg font-bold text-foreground">{look.hp}</span>/{max} HP</p>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-secondary" role="meter" aria-label={`${side === "me" ? "Your" : "Their"} HP`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={look.hp}>
        <div className={cn("h-full rounded-full transition-[width] duration-500", share > 0.5 ? "bg-stat-hp" : share > 0.25 ? "bg-stat-speed" : "bg-stat-damage")} style={{ width: `${share * 100}%` }} />
      </div>
      <p className="mt-1 flex min-h-5 gap-3 text-sm font-medium">
        {look.poison && <span className="text-stat-venom">Poisoned</span>}
        {look.tangled && <span className="text-stat-webcraft">Tangled</span>}
      </p>
    </div>
  );
}

function Sum({ roll, stat, right, perfect }: { roll: Roll | null; stat: string; right?: boolean; perfect?: boolean }) {
  if (!roll) return <div className="flex-1" />;
  const part = (n: number, label: string, best?: boolean) => n !== 0 && <span className={cn("block text-sm", best ? "font-medium text-primary" : "text-muted-foreground")}><span className={cn("font-medium", !best && "text-foreground")}>{n > 0 ? `+${n}` : `−${-n}`}</span> {label}</span>;
  return (
    <div className={cn("min-w-0 flex-1 leading-tight", right && "text-right")}>
      <span className="font-score block text-3xl font-extrabold leading-none">{roll.total}</span>
      <span className="mt-1 block">{part(roll.bonus, stat)}{part(roll.timing, "timing", perfect)}{part(roll.tangled, "tangled")}</span>
    </div>
  );
}

export type Choice = { move: Move; timing: Timing } | { guard: Guard; timing: Timing };
interface RingProps {
  live: LiveFight;
  /** Plays one turn. Sending the same turn twice has to give the same answer. */
  play: (at: LiveFight, choice: Choice) => Promise<TurnResult>;
  /** What goes under the two spiders once it's over. */
  ending: (at: LiveFight) => ReactNode;
  /** The line under the spiders once it's over. */
  closing?: (at: LiveFight) => string;
  /** Above the spiders. */
  top?: ReactNode;
  /** How much wider than usual the timing mark is. */
  zone?: number;
  /** Less than 1 shows each turn faster. */
  pace?: number;
  /** Set when a new opponent should arrive instead of being there already. */
  arrives?: boolean;
  onOver?: (at: LiveFight) => void;
  /** The HP my spider has once it's over, if it gets to rest. */
  rested?: () => number;
  /** Said in place of the usual line before the first move. */
  hint?: string;
}

/** One match, played turn by turn. It shows the dice; `play` rolls them. Goes inside a dialog. */
export function SparRing({ live, play: roll, ending, closing, top, zone, pace = 1, arrives, onOver, rested, hint }: RingProps) {
  const [at, setAt] = useState<LiveFight>(live);
  const [mood, setMood] = useState<Mood>(live.result ? "over" : "choose");
  const [choice, setChoice] = useState<Move | Guard | null>(null);
  const [me, setMe] = useState<Look>(() => ({ ...lookOf(live.fight.me), ...(live.result?.won && rested && { hp: rested(), poison: false, tangled: false }) }));
  const [foe, setFoe] = useState(() => lookOf(live.fight.foe));
  const [rolls, setRolls] = useState<{ mine: Roll | null; theirs: Roll | null; mineStat: string; theirsStat: string }>({ mine: null, theirs: null, mineStat: "", theirsStat: "" });
  const [line, setLine] = useState("");
  const [steady, setSteady] = useState(readSteady);
  /** The marker stopped dead center this turn. */
  const [perfect, setPerfect] = useState(false);
  const sent = useRef<{ timing: Timing; choice: Move | Guard } | null>(null);
  const alive = useRef(true);
  const floats = useRef(0);
  const explained = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const names: Record<Side, string> = { me: at.mine.nickname, foe: at.opponent.nickname };
  const defending = at.fight.phase === "defend";
  const set = (s: Side) => (s === "me" ? setMe : setFoe);

  const play = useCallback(async (r: TurnResult) => {
    const slow = (calm() ? 0.7 : 1) * pace;
    for (const e of r.events as FightEvent[]) {
      if (!alive.current) return;
      if (e.type === "clash") {
        const mineAttacks = e.by === "me";
        setRolls({ mine: mineAttacks ? e.attack : e.defend, theirs: mineAttacks ? e.defend : e.attack, mineStat: STAT_NAME[mineAttacks ? MOVE_STAT[e.move] : GUARD_STAT[e.guard]], theirsStat: STAT_NAME[mineAttacks ? GUARD_STAT[e.guard] : MOVE_STAT[e.move]] });
        setMood("playing");
        await wait(550 * slow);
        const hurt: Side = mineAttacks ? "foe" : "me";
        // Perfect timing pays off twice: when the marker stops, and again if the attack lands or the defense holds.
        const flawless = (mineAttacks ? e.attack : e.defend).timing === FIGHT.TIMING_BONUS[2] && e.landed === mineAttacks;
        set(hurt)((v) => ({ ...v, hp: e.hp, tangled: e.tangled, poison: e.poisoned || v.poison, burst: flawless ? (mineAttacks ? "hit" : "block") : undefined, float: { id: ++floats.current, text: e.damage ? `−${e.damage}` : "Dodged" } }));
        setLine(`${flawless ? (mineAttacks ? "Perfect hit. " : e.guard === "dodge" ? "Perfect dodge. " : "Perfect block. ") : ""}${tell(e, names)}`);
        await wait(1300 * slow);
      } else if (e.type === "poison") {
        set(e.on)((v) => ({ ...v, hp: e.hp, burst: undefined, float: { id: ++floats.current, text: `−${e.damage}` } }));
        setLine(tell(e, names));
        await wait(1000 * slow);
      }
    }
    if (!alive.current) return;
    if (r.note) {
      setMe({ ...lookOf(r.fight.me), burst: "block", float: { id: ++floats.current, text: `+${r.fight.me.hp}` } });
      setLine(r.note);
      await wait(1700 * slow);
      if (!alive.current) return;
    }
    setAt(r);
    setMe(lookOf(r.fight.me)); setFoe(lookOf(r.fight.foe));
    setChoice(null); sent.current = null; setPerfect(false);
    if (r.result) {
      setMood("over"); onOver?.(r);
      const hp = rested?.();
      if (hp !== undefined && hp > r.fight.me.hp) { await wait(500); if (alive.current) setMe({ ...lookOf(r.fight.me), poison: false, tangled: false, hp }); }
      return;
    }
    setRolls({ mine: null, theirs: null, mineStat: "", theirsStat: "" });
    setMood("choose");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async (picked: Move | Guard, timing: Timing) => {
    sent.current = { choice: picked, timing };
    setMood("rolling");
    setLine(steady ? "" : timing === 2 ? "Perfect timing" : timing === 1 ? "Good timing." : "Mistimed.");
    const began = performance.now();
    try {
      const r = await roll(at, defending ? { guard: picked as Guard, timing } : { move: picked as Move, timing });
      await wait(Math.max(0, (calm() ? 200 : 750) * pace - (performance.now() - began)));
      if (alive.current) await play(r);
    } catch (e) {
      if (!alive.current) return;
      setLine((e as SparError).message);
      setMood("stuck");
    }
  };
  const pick = (c: Move | Guard) => { if (swapped && !defending) explained.current = true; setChoice(c); if (steady) void send(c, 1); else setMood("timing"); };
  const keepSteady = (on: boolean) => { setSteady(on); try { localStorage.setItem(STEADY, on ? "1" : "0"); } catch { /* just for this match then */ } };

  const f = at.fight, over = mood === "over", won = !!at.result?.won;
  const incoming = f.incoming ? strengthOf(f.incoming, f.foe.stats, f.me.tangled) : null, about = Math.round(incoming?.hit ?? 0);
  // One dose is the limit, so say what replaced it the first time it's missing.
  const swapped = !!f.foe.poison && !explained.current;
  const title = over ? (won ? `${names.me} wins` : `${names.foe} wins`) : mood === "timing" || mood === "choose" ? (defending ? "Defend" : "Attack") : `Round ${f.round}`;
  const coming: Record<Move, string> = {
    bite: `lunges to bite, for about ${about}`, venom: `bares its venom: about ${about}, then ${incoming?.tick} every turn`, web: `throws a web: about ${about}, and it tangles`,
    wrap: `moves in to wrap ${names.me} in silk, for about ${about}`, pounce: `pounces, too fast to dodge: about ${about}`,
  };
  const prompt = defending && f.incoming ? `${names.foe} ${coming[f.incoming]}.`
    : swapped ? `The venom is in and working. ${MOVE_NAME[followUp(f.me.stats)]} takes its place.` : `${names.me}'s turn to attack.`;

  const options = defending
    ? guardsFor(f.incoming).map((g) => ({ id: g, name: GUARD_NAME[g], stat: STAT_NAME[GUARD_STAT[g]], value: f.me.stats[GUARD_STAT[g]], odds: oddsToStop(g, f.incoming ?? "bite", f.me, f.foe), what: g === "dodge" ? "Take nothing, or all of it" : `Take a little, or about half` }))
    : movesFor(f.me, f.foe).map((m) => { const s = strengthOf(m, f.me.stats, f.foe.tangled), hit = Math.round(s.hit); return { id: m, name: MOVE_NAME[m], stat: STAT_NAME[MOVE_STAT[m]], value: f.me.stats[MOVE_STAT[m]], odds: oddsToLand(m, f.me, f.foe), what: {
      bite: `Hits for about ${hit}`, venom: `About ${hit}, then ${s.tick} every turn. Works once`, web: `About ${hit}, and −${FIGHT.WEB.tangle} to its next rolls`,
      wrap: f.foe.tangled ? `About ${hit}. It's tangled, so this hits hard` : `About ${hit}, or ${Math.round(s.hit * FIGHT.WRAP.bound)} once it's tangled`, pounce: `About ${hit}, and it can't dodge`,
    }[m] }; });
  const cheering = perfect && (mood === "timing" || mood === "rolling");
  const special = (r: Roll | null) => (r?.die === 20 ? "best" : r?.die === 1 ? "worst" : null);

  return (
    <>
      {top}
      <DialogTitle className={cn("font-display min-h-7 pr-10 text-xl font-bold", top && "sr-only")}>{title}</DialogTitle>
      <DialogDescription className="sr-only">Fighting {names.foe}{at.opponent.owner_name ? `, caught by ${at.opponent.owner_name}` : ""}. The first to zero HP loses.</DialogDescription>

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Corner who={at.mine} look={me} max={f.me.max} side="me" lost={over && !won} />
        <div className={cn("min-w-0", arrives && "spar-arrive")}><Corner who={at.opponent} look={foe} max={f.foe.max} side="foe" lost={over && won} /></div>
      </div>

      {!over && (
        <div className={cn("flex items-center gap-2", (mood === "choose" || mood === "timing") && "[@media(max-height:640px)]:hidden sm:[@media(max-height:800px)]:hidden")} aria-hidden>
          <Sum roll={mood === "playing" ? rolls.mine : null} stat={rolls.mineStat} right perfect={perfect} />
          <D20 value={mood === "playing" ? rolls.mine?.die ?? null : null} rolling={mood === "rolling"} tone="mine" charged={perfect && (mood === "rolling" || mood === "playing")} special={mood === "playing" ? special(rolls.mine) : null} />
          <D20 value={mood === "playing" ? rolls.theirs?.die ?? null : null} rolling={mood === "rolling"} tone="theirs" special={mood === "playing" ? special(rolls.theirs) : null} />
          <Sum roll={mood === "playing" ? rolls.theirs : null} stat={rolls.theirsStat} />
        </div>
      )}

      <p role="status" className={cn("min-h-12 text-center leading-snug", cheering ? "spar-cheer font-display text-xl font-bold text-primary" : mood === "choose" || mood === "timing" ? "text-muted-foreground" : "font-semibold")}>{mood === "choose" ? (hint && at.turn === 0 ? hint : prompt) : cheering ? "Perfect timing" : mood === "timing" ? "Tap when the marker crosses the blue." : over ? (closing?.(at) ?? `It took ${at.result?.rounds === 1 ? "one round" : `${at.result?.rounds} rounds`}.`) : line}</p>

      <div className="min-h-[14.5rem] max-sm:mt-auto">
        {mood === "choose" && (
          <div className="space-y-2">
            <p className="flex justify-between px-4 text-sm text-muted-foreground"><span>{defending ? "Choose a defense" : "Choose an attack"}</span><span>{defending ? "Chance to hold" : "Chance to land"}</span></p>
            {options.map((o) => (
              <button key={o.id} type="button" onClick={() => pick(o.id)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-card px-4 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="min-w-0"><span className="font-semibold">{o.name}</span><span className="ml-2 text-sm text-muted-foreground">{o.stat} {o.value}</span><span className="block text-sm text-muted-foreground">{o.what}</span></span>
                <span className="font-score shrink-0 text-2xl font-bold">{Math.round(o.odds * 100)}%</span>
              </button>
            ))}
            {steady && <button type="button" onClick={() => keepSteady(false)} className="rounded-md py-1 text-sm font-medium text-primary hover:underline">Taking +2 every time. Turn timing back on</button>}
          </div>
        )}
        {mood === "timing" && choice && (
          <TimingBar key={at.turn} round={f.round} zone={zone} label={defending ? GUARD_NAME[choice as Guard] : { bite: "Bite", venom: "Inject venom", web: "Throw the web", wrap: "Wrap it in silk", pounce: "Pounce" }[choice as Move]} onLock={(t) => { setPerfect(t === 2); window.setTimeout(() => void send(choice, t), t === 2 ? 620 : 220); }} onSkip={() => { keepSteady(true); void send(choice, 1); }} />
        )}
        {mood === "stuck" && <Button size="lg" className="w-full" onClick={() => sent.current && void send(sent.current.choice, sent.current.timing)}>Try again</Button>}
        {over && at.result && ending(at)}
        {(mood === "rolling" || mood === "playing") && <p className="sr-only"><Loader2 />Rolling</p>}
      </div>
    </>
  );
}

/** The frame a match is shown in: the whole screen on a phone, a panel on a computer. */
export function RingDialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[100dvh] flex-col gap-3 max-sm:h-[100dvh] max-sm:w-screen max-sm:rounded-none max-sm:border-0 sm:max-h-[94dvh] sm:max-w-xl sm:gap-4">{children}</DialogContent>
    </Dialog>
  );
}

// The same turn can be sent again safely: the server answers with the same dice.
const askServer = (at: LiveFight, choice: Choice) => callSpar<TurnResult>({ action: "act", fight_id: at.fight_id, turn: at.turn, ...choice });

/** One sparring match. The server rolls, and a win earns points. */
export default function SparFight({ live, left, onClose }: { live: LiveFight; left: number; onClose: () => void }) {
  return (
    <RingDialog onClose={onClose}>
      <SparRing live={live} play={askServer} ending={(at) => <SparResult at={at} left={left} onClose={onClose} />} />
    </RingDialog>
  );
}

function SparResult({ at, left, onClose }: { at: LiveFight; left: number; onClose: () => void }) {
  const f = at.fight, result = at.result!, won = result.won, names: Record<Side, string> = { me: at.mine.nickname, foe: at.opponent.nickname };
  const gains = STAT_KEYS.filter((k) => result.gains[k]);
  return (
    <div className="space-y-4">
      {gains.length > 0 ? (
        <div className="rounded-xl border border-success/40 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {gains.map((k) => <span key={k} className="font-semibold"><span className="font-score mr-1.5 text-xl text-success">+{result.gains[k]}</span>{STAT_NAME[k]}</span>)}
            <span className="ml-auto text-sm text-muted-foreground">Power <span className="font-score text-base font-semibold text-foreground">{result.power_before} to {result.power_after}</span></span>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">{result.gains.hit_points ? "HP for hanging on by a thread, the rest for doing the most work." : "These did the most work in the fight."}</p>
        </div>
      ) : (
        <p className="rounded-xl bg-card px-4 py-3 text-sm">{won ? (result.no_points ? `${names.foe} was too far below ${names.me} for a win to earn points.` : `${names.me} has already earned all it can for now.`) : `${names.me} keeps every point. Losing a spar costs nothing.`}</p>
      )}
      <div className="flex gap-3">
        {won && <ShareButton size="lg" label="Share the win" className="flex-1" moment={{ kind: "spar", mine: at.mine, foe: at.opponent, rounds: result.rounds, hpLeft: f.me.hp, hpMax: f.me.max, gains: gains.map((k) => [STAT_NAME[k], result.gains[k]!]) }} />}
        <Button size="lg" className="flex-1" onClick={onClose}>{left > 0 && !won ? `Done, ${left} left today` : "Done"}</Button>
      </div>
      <CreateAccountButton from="spar" size="lg" variant="outline" className="w-full" />
      {won && left > 0 && <p className="text-center text-sm text-muted-foreground">{left === 1 ? "One more spar" : `${left} more spars`} left today</p>}
    </div>
  );
}
