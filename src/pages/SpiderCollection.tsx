import { useCallback, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import LoadFailed from "@/components/LoadFailed";
import { PullToRefreshIndicator } from "@/components/PullToRefreshIndicator";
import SiteFooter from "@/components/SiteFooter";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import LogInFirst from "@/components/auth/LogInFirst";
import TrophyShelf, { useTrophies } from "@/components/week/TrophyShelf";
import { Button } from "@/components/ui/button";
import { Page, PageTitle } from "@/components/ui/page";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import SpiderTile, { TILE_GRID, TileSkeletons, type TileSpider } from "@/components/visual/SpiderTile";
import { useAuth } from "@/auth/AuthProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { useKept } from "@/hooks/useKept";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThisWeek } from "@/hooks/useThisWeek";
import { supabase } from "@/integrations/supabase/client";
import { isStarterSpider } from "@/lib/tournament";

type Sort = "newest" | "power" | "week";
type Mine = TileSpider & { created_at: string };
interface Lost { spider: Mine; to: { id: string; name: string } }

/** Spiders lost in the days when battles were for keeps. */
async function loadLost(userId: string): Promise<Lost[]> {
  const { data: battles, error } = await supabase.from("battle_challenges").select("loser_spider_id, winner_id")
    .eq("status", "COMPLETED").not("loser_spider_id", "is", null).neq("winner_id", userId).or(`challenger_id.eq.${userId},accepter_id.eq.${userId}`);
  if (error) throw error;
  if (!battles?.length) return [];
  const [{ data: spiders }, { data: owners }] = await Promise.all([
    supabase.from("spiders").select("*").in("id", battles.map((b) => b.loser_spider_id!)),
    supabase.from("profiles").select("id, display_name").in("id", [...new Set(battles.map((b) => b.winner_id!))]),
  ]);
  return (spiders ?? []).map((s) => {
    const winner = battles.find((b) => b.loser_spider_id === s.id)!.winner_id!;
    return { spider: s as unknown as Mine, to: { id: winner, name: owners?.find((o) => o.id === winner)?.display_name ?? "a player" } };
  });
}

export default function SpiderCollection() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-[60vh] place-items-center"><SpiderLogoLoader /></div>;
  if (!user) return <LogInFirst title="My spiders">Every spider you catch is kept here. Log in to see yours.</LogInFirst>;
  return <MySpiders userId={user.id} />;
}

function MySpiders({ userId }: { userId: string }) {
  const { isDemo } = useAuth();
  const tw = useThisWeek();
  const isMobile = useIsMobile();
  const [sort, setSort] = useKept<Sort>("my-spiders-sort", "newest");
  const { data: spiders = [], isPending, isError, refetch } = useQuery({
    queryKey: ["my-spiders", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("spiders").select("*").eq("owner_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Mine[];
    },
  });
  const trophies = useTrophies(userId), waiting = isPending || trophies.isPending;
  const { data: lost = [] } = useQuery({ queryKey: ["lost-spiders", userId], queryFn: () => loadLost(userId), staleTime: 10 * 60_000 });
  const refresh = useCallback(async () => { await Promise.all([refetch(), tw.reload()]); }, [refetch, tw.reload]);
  const { pullDistance, isRefreshing, progress, shouldTrigger } = usePullToRefresh({ onRefresh: refresh, disabled: !isMobile });

  const caught = spiders.filter((s) => !isStarterSpider(s)).length;
  const freshIds = useMemo(() => new Set(tw.fresh.map((s) => s.id)), [tw.fresh]);
  const shown = useMemo(() => {
    const list = sort === "week" ? spiders.filter((s) => freshIds.has(s.id)) : [...spiders];
    return list.sort((a, b) => sort === "power" ? b.power_score - a.power_score : b.created_at.localeCompare(a.created_at));
  }, [spiders, sort, freshIds]);

  return (
    <>
      <Page>
        <PullToRefreshIndicator pullDistance={pullDistance} isRefreshing={isRefreshing} progress={progress} shouldTrigger={shouldTrigger} />
        <Helmet>
          <title>My spiders | Spider League</title>
          <meta name="description" content="Every spider you've caught in Spider League." />
          <meta name="robots" content="noindex" />
        </Helmet>
        <PageTitle title="My spiders">
          {isPending ? <span className="block h-6 w-40 animate-pulse rounded bg-card" /> : spiders.length > 0 && (caught ? <>{caught} spider{caught === 1 ? "" : "s"} caught so far</> : <>None caught yet. This one's a starter, so it can't spar or enter the Cup.</>)}
        </PageTitle>

        {!waiting && <div className="mb-10 empty:hidden"><TrophyShelf userId={userId} trophies={trophies.data ?? []} /></div>}

        {waiting ? <TileSkeletons label="Loading your spiders" />
          : isError ? <LoadFailed what="Your spiders" onRetry={refetch} />
          : !spiders.length ? <EmptyState title="No spiders yet" description={isDemo ? "Photograph a real one and we'll work out what it is." : "Photograph a real one. We'll work out what it is and enter it in this week's Cup."} primaryAction={{ label: "Upload a spider", to: "/upload", icon: Camera }} secondaryAction={{ label: "See what's out there", to: "/species" }} />
          : (
            <>
              {spiders.length > 1 && <Segmented label="Show" value={sort} onChange={setSort} options={[{ value: "newest", label: "Newest" }, { value: "power", label: "Strongest" }, { value: "week", label: "This week" }]} className="mb-6 w-full sm:w-auto" />}
              {shown.length
                ? <div className={TILE_GRID}>{shown.map((s) => <SpiderTile key={s.id} spider={s} tag={!isDemo && tw.entryIds.includes(s.id) ? "In the Cup" : isStarterSpider(s) ? "Starter" : freshIds.has(s.id) ? "This week" : undefined} />)}</div>
                : <div className="rounded-xl border border-dashed border-input p-8 text-center"><p className="font-semibold">Nothing caught this week yet</p><Button asChild className="mt-4"><Link to="/upload">Upload a spider</Link></Button></div>}
            </>
          )}

        {!waiting && lost.length > 0 && (
          <section className="mt-16" aria-labelledby="lost-title">
            <SectionHeading id="lost-title" title="Lost in battle" hint="From when battles were for keeps. These belong to other players now." />
            <div className={TILE_GRID}>{lost.map(({ spider, to }) => <SpiderTile key={spider.id} spider={spider} muted footer={<p className="mt-2 truncate text-sm text-muted-foreground">Lost to <Link className="text-foreground hover:underline" to={`/collection/${to.id}`} state={{ playerName: to.name }}>{to.name}</Link></p>} />)}</div>
          </section>
        )}
      </Page>
      <SiteFooter />
    </>
  );
}
