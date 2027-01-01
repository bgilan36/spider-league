import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronDown, Loader2, Play } from "lucide-react";
import CaughtBy from "@/components/CaughtBy";
import LoadFailed from "@/components/LoadFailed";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import LeagueBrand from "@/components/brand/LeagueBrand";
import ReigningChampion from "@/components/week/ReigningChampion";
import { Button } from "@/components/ui/button";
import { ScrollArrows, ScrollRow, useScrollRow } from "@/components/ui/scroll-row";
import { useKept } from "@/hooks/useKept";
import { supabase } from "@/integrations/supabase/client";
import { cupResult } from "@/lib/cupAward";
import { withIdentified } from "@/lib/identified";
import { weekLabel, type Bracket, type GameWeek } from "@/lib/tournament";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { cn } from "@/lib/utils";

const db = supabase as any;
const PAGE = 8;

interface ChampRow { week: GameWeek; bracket: Bracket }

async function loadCups(from: number): Promise<{ rows: ChampRow[]; next: number | null }> {
  const { data: weeks, error } = await db.from("game_weeks").select("*").eq("status", "published").eq("is_test", false)
    .order("starts_at", { ascending: false }).range(from, from + PAGE - 1);
  if (error) throw error;
  const next = weeks.length === PAGE ? from + PAGE : null;
  if (!weeks.length) return { rows: [], next };
  const { data: found, error: wrong } = await db.from("brackets").select("*").eq("type", "global").in("week_id", weeks.map((w: GameWeek) => w.id));
  if (wrong) throw wrong;
  const { brackets } = await withIdentified(db, (found ?? []) as Bracket[]);
  const byWeek = new Map(brackets.map((b) => [b.week_id, b]));
  return { next, rows: (weeks as GameWeek[]).flatMap((week) => { const bracket = byWeek.get(week.id); return bracket?.champion_participant_id ? [{ week, bracket }] : []; }) };
}

/** The panel's shape, so the page below doesn't move when it arrives. */
function Waiting() {
  const bar = (size: string) => <div className={cn("animate-pulse rounded bg-secondary", size)} />;
  return (
    <section role="status" aria-label="Loading the champions" className="overflow-hidden rounded-2xl bg-card">
      <div className="md:grid md:min-h-[26rem] md:grid-cols-2"><div className="aspect-[4/3] animate-pulse bg-secondary/60 md:aspect-auto" /><div className="flex h-[21.5rem] flex-col justify-center gap-4 p-6 sm:p-10 md:h-auto lg:p-12">{bar("h-24 w-48")}{bar("mt-4 h-4 w-40")}{bar("h-9 w-56")}{bar("h-4 w-44")}{bar("h-11 w-40")}</div></div>
      <div className="h-[4.6rem] border-t border-border" />
    </section>
  );
}

/**
 * One panel for the Cup's winners: the reigning champion, with earlier Cups folded in underneath. Older weeks load as you reach the end.
 * `hideWinnerOf` keeps a result the player hasn't watched yet under wraps, and "latest" does so when we can't tell. `wait` holds the panel until that's known.
 */
export default function PastChampions({ hideWinnerOf, wait }: { hideWinnerOf?: string | null; wait?: boolean }) {
  const { data, isError, refetch, fetchNextPage, hasNextPage: more, isFetchingNextPage: loading } = useInfiniteQuery({
    queryKey: ["past-cups"], initialPageParam: 0, queryFn: ({ pageParam }) => loadCups(pageParam), getNextPageParam: (last) => last.next,
  });
  const rows = useMemo(() => data?.pages.flatMap((p) => p.rows) ?? [], [data]);
  const [open, setOpen] = useKept("past-cups-open", false);
  const latest = rows[0];
  const unseen = !!latest && (hideWinnerOf === "latest" || latest.week.id === hideWinnerOf);
  const reigning = latest && !unseen ? cupResult(latest.week, latest.bracket) : null;
  const champion = reigning && latest.bracket.participants.find((p) => p.id === reigning.winnerParticipantId);
  // The champion comes first and earlier Cups open underneath. With no champion to show, they're simply listed.
  const led = unseen || !!champion;
  const earlier = led ? rows.slice(1) : rows;
  const showing = open || !led;
  const row = useScrollRow({ count: showing ? earlier.length : 0, onNearEnd: more && !loading ? () => void fetchNextPage() : undefined });

  if (isError && !data) return <LoadFailed what="The champions" onRetry={refetch} />;
  if (!data || wait) return <Waiting />;
  if (!rows.length) return null;

  return (
    <section aria-label="Spider Cup champions" className="overflow-hidden rounded-2xl bg-card">
      {champion && <ReigningChampion result={reigning} champion={champion} />}
      {unseen && (
        <div className="flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div><h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">There's a new champion</h2><p className="mt-1.5 text-muted-foreground">Watch the rounds play out to see who it is.</p></div>
          <Button asChild size="lg"><Link to={`/week/${latest.week.id}`}><Play /> Watch the Cup</Link></Button>
        </div>
      )}

      {earlier.length > 0 && (
        <div className={cn(led && "border-t border-border")}>
          <div className="relative">
            {led ? (
              <button type="button" aria-expanded={open} aria-controls="past-tournaments" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-4 px-6 py-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-8">
                <span aria-hidden className="flex shrink-0 -space-x-3">
                  {earlier.slice(0, 4).map(({ week, bracket }, i) => {
                    const src = winnerOf(bracket)?.image_url;
                    return src && <SmallPhoto key={week.id} src={src} alt="" loading="lazy" className={cn("h-10 w-10 rounded-full border-2 border-card object-cover", i > 1 && "max-[359px]:hidden")} />;
                  })}
                </span>
                <span className="min-w-0 flex-1 font-semibold">Past tournaments</span>
                <ChevronDown aria-hidden className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} />
              </button>
            ) : <h2 className="px-6 pb-1 pt-6 text-lg font-semibold sm:px-8">Past tournaments</h2>}
            {showing && <div className={cn("absolute right-8", led ? "right-16 top-1/2 -translate-y-1/2" : "bottom-0")}><ScrollArrows edges={row.edges} move={row.move} label="tournaments" /></div>}
          </div>
          {showing && (
            <div id="past-tournaments" className="px-6 pb-6 pt-3 sm:px-8 sm:pb-8">
              <ScrollRow row={row} label="Past tournaments">
                {earlier.map(({ week, bracket }) => <PastCup key={week.id} week={week} bracket={bracket} />)}
                {loading && <div className="grid w-24 shrink-0 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading older tournaments" /></div>}
              </ScrollRow>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const winnerOf = (b: Bracket) => b.participants.find((p) => p.id === b.champion_participant_id);

/** An earlier winner. The photo and name open that Cup, and the player's name opens their profile. */
function PastCup({ week, bracket }: ChampRow) {
  const champ = winnerOf(bracket);
  if (!champ) return null;
  const result = cupResult(week, bracket);
  return (
    <div className="w-[46%] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4rem)/5)]">
      <Link to={`/week/${week.id}`} aria-label={`${weekLabel(week)}: ${champ.name} won. Watch the tournament`} className="group block rounded-xl">
        <span className="relative block aspect-square overflow-hidden rounded-xl bg-secondary">
          {champ.image_url ? <SmallPhoto src={champ.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" /> : <span className="grid h-full place-items-center"><LeagueBrand layout="symbol" width={64} decorative /></span>}
          <span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-background/85 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Play className="ml-0.5 h-3.5 w-3.5" fill="currentColor" /></span>
        </span>
        <span className="mt-2.5 flex items-center gap-2 text-sm font-semibold"><span className="truncate group-hover:underline">{champ.name}</span><CupCrown result={result} width={26} /></span>
        {result ? <CupTitle result={result} short /> : <span className="block text-sm text-muted-foreground">{weekLabel(week)}</span>}
      </Link>
      <CaughtBy spider={champ} className="mt-0.5 text-sm text-muted-foreground" />
    </div>
  );
}
