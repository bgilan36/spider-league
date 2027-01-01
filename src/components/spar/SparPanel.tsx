import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import LoadFailed from "@/components/LoadFailed";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import SmallPhoto from "@/components/visual/SmallPhoto";
import SpeciesName from "@/components/visual/SpeciesName";
import StatBar, { type StatKey as BarKey } from "@/components/visual/StatBar";
import { useAuth } from "@/auth/AuthProvider";
import { useRoom } from "@/hooks/useRoom";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { LiveFight } from "./fight";
import SparFight from "./SparFight";
import { callSpar, SparError, untilReset, useSparring, type Opponent, type SparringSpider } from "./useSparring";

const BARS: [BarKey, keyof SparringSpider][] = [["hp", "hit_points"], ["damage", "damage"], ["speed", "speed"], ["defense", "defense"], ["venom", "venom"], ["webcraft", "webcraft"]];
const DIFFICULTY = { easier: "Easier", even: "Even match", tougher: "Tougher, +1 bonus" } as const;

const OPPONENT_WAITING = "h-[7.9rem] animate-pulse rounded-xl bg-secondary/60 sm:h-[24rem]";

/** The panel's shape, so the page below doesn't move when it arrives. */
function Loading({ room }: { room?: number }) {
  return (
    <section role="status" aria-label="Loading sparring" className="overflow-hidden" style={{ height: room }}>
      <SectionHeading title="Sparring" hint="A win makes your spider stronger." />
      <div className="rounded-2xl bg-card p-4 sm:p-6 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8" aria-hidden>
        <div className="flex animate-pulse gap-4 lg:block"><div className="aspect-square w-28 rounded-xl bg-secondary/60 lg:aspect-[5/4] lg:w-full" /><div className="flex-1 space-y-3 lg:mt-4"><div className="h-6 w-3/4 rounded bg-secondary/60" /><div className="h-4 w-1/2 rounded bg-secondary/60" /></div></div>
        <div className="mt-[8.25rem] lg:mt-9"><ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">{[0, 1, 2].map((i) => <li key={i} className={OPPONENT_WAITING} />)}</ul><div className="mt-4 h-5 w-64 max-w-full animate-pulse rounded bg-secondary/60" /></div>
      </div>
    </section>
  );
}

/** Weekday sparring: pick a spider, pick one of three opponents, fight it out, win small gains. */
export default function SparPanel({ onChanged, startWith }: { onChanged?: () => void; startWith?: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data, isPending, isError, refresh, refetch } = useSparring(user?.id, startWith);
  const [chosen, setChosen] = useState<string | null>(startWith ?? null);
  const { ref: top, room } = useRoom<HTMLElement>("sparring");
  const [fighting, setFighting] = useState<string | null>(null);
  const [match, setMatch] = useState<LiveFight | null>(null);
  const requestId = useRef<{ key: string; id: string } | null>(null);

  const spiders = data?.spiders ?? [];
  const mine = spiders.find((s) => s.id === (data?.live?.mine.id ?? chosen)) ?? spiders[0];
  useEffect(() => { if (!chosen && spiders[0]) setChosen(spiders[0].id); }, [chosen, spiders]);

  // Arriving from a spider's "Spar now" button: go straight to the opponents once they can be shown.
  const ready = !!data;
  useEffect(() => {
    if (!startWith || !ready) return;
    const go = () => top.current?.scrollIntoView({ block: "start" });
    go();
    const again = window.setTimeout(go, 450); // the card above may still be settling
    return () => window.clearTimeout(again);
  }, [startWith, ready]);

  const offer = useQuery({
    enabled: !!mine && !!data && data.left > 0 && !data.live,
    queryKey: ["spar", "opponents", mine?.id, data?.left],
    queryFn: () => callSpar<{ opponents: Opponent[] }>({ action: "opponents", spider_id: mine!.id }),
    staleTime: Infinity, retry: 1,
  });

  // A page left open overnight picks up the new day's matches by itself.
  const resetsAt = data?.resetsAt;
  useEffect(() => {
    if (!resetsAt) return;
    const wait = new Date(resetsAt).getTime() - Date.now() + 3000;
    if (wait <= 0 || wait > 2 ** 31 - 1) return;
    const t = window.setTimeout(refresh, wait);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetsAt]);

  if (isPending) return <Loading room={room} />;

  const fight = async (o: Opponent) => {
    if (!mine || fighting) return;
    setFighting(o.id);
    // The same id is reused if this exact match is retried, so a dropped connection can't spend two turns.
    const key = `${mine.id}:${o.id}:${data?.left}`;
    if (requestId.current?.key !== key) requestId.current = { key, id: crypto.randomUUID() };
    try {
      setMatch(await callSpar<LiveFight>({ action: "start", spider_id: mine.id, opponent_id: o.id, request_id: requestId.current.id }));
    } catch (e) {
      const err = e as SparError;
      toast({ title: "That match didn't start", description: err.message, variant: "destructive" });
      if (err.code) refresh();
    } finally { setFighting(null); }
  };

  const inCup = mine && data && new Date(mine.created_at) >= new Date(data.weekFrom);
  const heading = (
    <SectionHeading
      id="spar-title"
      title="Sparring"
      hint={data && data.left === 0 ? undefined : "A win makes your spider stronger."}
      action={data && spiders.length > 0 && (data.left > 0 || data.live) ? (
        <span className="text-right text-sm text-muted-foreground"><span className="font-score block text-2xl font-bold leading-none text-foreground">{data.left}/{data.perDay}</span>left today</span>
      ) : undefined}
    />
  );

  if (isError || !data) {
    return <section aria-labelledby="spar-title">{heading}<LoadFailed what="Sparring" onRetry={refetch} /></section>;
  }
  if (!mine) {
    return <section aria-labelledby="spar-title">{heading}<div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card p-6"><p className="max-w-[48ch] text-muted-foreground">Sparring takes a spider you caught yourself. Until then, your starter can play in the demo tournament.</p><Button asChild><Link to="/demo">Play the demo</Link></Button></div></section>;
  }

  const picker = spiders.length > 1 && (
    <div className="mt-4">
      <p className="mb-2 text-sm text-muted-foreground">Switch spider</p>
      <div className="scroll-row -mx-1 !gap-2 px-1 py-1" role="group" aria-label="Choose your spider">
        {spiders.map((s) => (
          <button key={s.id} type="button" onClick={() => setChosen(s.id)} aria-pressed={s.id === mine.id} aria-label={`${s.nickname}, ${s.power_score} Power`} className={cn("h-14 w-14 shrink-0 snap-start overflow-hidden rounded-lg transition-opacity", s.id === mine.id ? "ring-2 ring-primary" : "opacity-60 hover:opacity-100")}>
            <SmallPhoto src={s.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );

  const ring = match && <SparFight key={match.fight_id} live={match} left={Math.max(0, data.left - (data.live?.fight_id === match.fight_id ? 0 : 1))} onClose={() => { setMatch(null); refresh(); onChanged?.(); }} />;

  // Nothing to choose right now: one short row says why, instead of a whole panel.
  if (data.live || data.left === 0) {
    return (
      <section ref={top} aria-labelledby="spar-title" className="scroll-mt-[var(--page-top,6rem)]">
        {heading}
        <div className="flex flex-col gap-4 rounded-2xl bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          {data.live ? (
            <>
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex shrink-0 -space-x-2">{[data.live.mine, data.live.opponent].map((s) => <SmallPhoto key={s.id} src={s.image_url} alt="" className="h-11 w-11 rounded-full border-2 border-card object-cover" />)}</div>
                <p className="min-w-0 text-sm text-muted-foreground"><span className="block text-base font-semibold text-foreground">{data.live.mine.nickname} is still in the ring</span>{data.live.fight.me.hp} HP left against {data.live.opponent.nickname}'s {data.live.fight.foe.hp}. It's a loss if you don't finish today.</p>
              </div>
              <Button className="shrink-0" onClick={() => setMatch(data.live!)}>Back to the match</Button>
            </>
          ) : (
            <>
              <p className="shrink-0 text-sm text-muted-foreground"><span className="block text-base font-semibold text-foreground">Done sparring for today</span>{data.perDay} more matches in {untilReset(data.resetsAt)}</p>
              {!!data.today?.length && (
                <ul className="grid grid-cols-3 gap-3 sm:flex sm:gap-6" aria-label="Today's results">
                  {data.today.map((m) => (
                    <li key={m.id} className="flex min-w-0 items-center gap-2.5">
                      {m.opponent?.image_url && <SmallPhoto src={m.opponent.image_url} alt="" className={cn("h-10 w-10 shrink-0 rounded-lg object-cover", !m.won && "opacity-60")} />}
                      <p className="min-w-0 text-sm leading-tight"><span className={cn("block font-semibold", m.won ? "text-success" : "text-foreground")}>{m.won ? `Won${m.gained ? ` +${m.gained}` : ""}` : "Lost"}</span><span className="block truncate text-muted-foreground sm:max-w-32">{m.opponent?.nickname ?? "Opponent"}</span></p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
        {ring}
      </section>
    );
  }

  return (
    <section ref={top} aria-labelledby="spar-title" className="scroll-mt-[var(--page-top,6rem)]">
      {heading}
      <div className="rounded-2xl bg-card p-4 sm:p-6 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0">
          <div className="flex gap-4 lg:block">
            <SmallPhoto src={mine.image_url} alt="" className="aspect-square w-28 shrink-0 self-start rounded-xl object-cover lg:aspect-[5/4] lg:w-full" />
            <div className="min-w-0 flex-1 lg:mt-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="truncate text-lg font-semibold">{mine.nickname}</h3>
                <span className="font-score text-2xl font-bold">{mine.power_score}</span>
              </div>
              <SpeciesName species={mine.species} scientific={false} className="block truncate text-sm" />
              {mine.gained > 0 ? <p className="mt-2 text-sm"><span className="font-semibold text-success">+{mine.gained}</span> earned this week{mine.room === 0 ? ", the most it can" : ""}</p>
                : inCup && <p className="mt-2 text-sm leading-snug">Sparring can improve spider attributes ahead of the next Spider Cup</p>}
            </div>
          </div>
          <div className="mt-4 hidden space-y-2 lg:block">
            {BARS.map(([stat, field]) => <StatBar key={stat} stat={stat} value={mine[field] as number} />)}
          </div>
          <div className="lg:hidden">{picker}</div>
          {!inCup && <p className="mt-3 text-sm text-muted-foreground">Too old for this week's Cup, but it keeps what it earns.</p>}
        </div>

        <div className="mt-6 min-w-0 lg:mt-0 lg:flex lg:flex-col">
          <h3 className="mb-3 font-semibold">Choose an opponent</h3>
          {offer.isError ? (
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-input p-5"><p className="text-sm text-muted-foreground">Opponents didn't load.</p><Button variant="outline" size="sm" onClick={() => offer.refetch()}>Try again</Button></div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {(offer.data?.opponents ?? [null, null, null]).map((o, i) => o ? (
                <li key={o.id} className="flex min-w-0 gap-3 rounded-xl border border-border p-2.5 sm:flex-col sm:p-3">
                  <SmallPhoto src={o.image_url} alt="" loading="lazy" className="h-[6.5rem] w-24 shrink-0 rounded-lg object-cover max-[359px]:h-20 max-[359px]:w-20 sm:aspect-square sm:h-auto sm:w-full" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="line-clamp-2 break-words font-semibold leading-snug max-sm:line-clamp-1">{o.nickname}</p>
                    <SpeciesName species={o.species} scientific={false} className="block truncate text-sm" />
                    <p className="hidden truncate text-sm text-muted-foreground sm:block">Caught by {o.owner_name}</p>
                    <div className="mt-auto flex items-end justify-between gap-2 pt-1 max-[359px]:flex-col max-[359px]:items-stretch sm:block sm:pt-3">
                      <p className="min-w-0 text-sm leading-snug text-muted-foreground"><span className="font-score text-xl font-bold leading-none text-foreground">{o.power_score}</span> Power<span className={cn("block font-medium", o.difficulty === "tougher" ? "text-critical" : "text-foreground")}>{DIFFICULTY[o.difficulty]}</span></p>
                      <Button size="sm" className="shrink-0 sm:mt-3 sm:w-full" disabled={!!fighting} onClick={() => fight(o)} aria-label={`Spar against ${o.nickname}`}>{fighting === o.id && <Loader2 className="animate-spin" />}Spar</Button>
                    </div>
                  </div>
                </li>
              ) : <li key={i} className={OPPONENT_WAITING} />)}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted-foreground">Losing costs nothing. A spider can earn up to {data.maxPerWeek} points a week.</p>
          {picker && <div className="hidden border-t border-border pt-1 lg:mt-5 lg:block">{picker}</div>}
        </div>
      </div>
      {ring}
    </section>
  );
}
