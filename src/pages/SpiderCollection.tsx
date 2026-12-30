import { useCallback, useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Bug, Camera } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { PullToRefreshIndicator } from "@/components/PullToRefreshIndicator";
import TrophyShelf from "@/components/week/TrophyShelf";
import { Button } from "@/components/ui/button";
import { Page, PageTitle } from "@/components/ui/page";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import SpiderTile, { TILE_GRID } from "@/components/visual/SpiderTile";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/auth/AuthProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThisWeek } from "@/hooks/useThisWeek";
import { supabase } from "@/integrations/supabase/client";
import { isStarterSpider } from "@/lib/tournament";

interface Spider {
  id: string;
  nickname: string;
  species: string;
  image_url: string;
  rarity: "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "UNCOMMON";
  hit_points: number;
  damage: number;
  speed: number;
  defense: number;
  venom: number;
  webcraft: number;
  power_score: number;
  is_approved: boolean;
  owner_id?: string;
  created_at: string;
  xp?: number;
  level?: number;
  is_eligible?: boolean;
  eligibility_type?: 'activated' | 'uploaded';
  battle_won_from?: {
    battle_id: string;
    defeated_user: string;
    defeated_user_display_name?: string;
  };
  lost_to?: {
    battle_id: string;
    new_owner_id: string;
    new_owner_display_name?: string;
  };
}

type Sort = "newest" | "power" | "week";

const SpiderCollection = () => {
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const tw = useThisWeek();
  const isMobile = useIsMobile();
  const [spiders, setSpiders] = useState<Spider[]>([]);
  const [fallenHeroes, setFallenHeroes] = useState<Spider[]>([]);
  const [sort, setSort] = useState<Sort>("newest");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => { await fetchSpiders(); }, [user]);
  const { pullDistance, isRefreshing, progress, shouldTrigger } = usePullToRefresh({ onRefresh: refresh, disabled: !isMobile });

  useEffect(() => {
    fetchSpiders();
    // Set up real-time subscription for spider ownership changes
    const channel = supabase
      .channel('spider-ownership-changes')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'spiders',
        filter: `owner_id=eq.${user?.id}`
      }, () => {
        fetchSpiders();
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'spiders',
        filter: `owner_id=eq.${user?.id}`
      }, () => {
        fetchSpiders();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchSpiders = async () => {
    if (!user) return;
    
    try {
      // Fetch user's spiders (including unapproved ones)
      const { data: userSpiders, error: userError } = await supabase
        .from('spiders')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (userError) throw userError;

      // Fetch battle information for spiders won through battles
      const { data: battleChallenges, error: battleError } = await supabase
        .from('battle_challenges')
        .select(`
          loser_spider_id,
          battle_id,
          challenger_id
        `)
        .eq('winner_id', user.id)
        .eq('status', 'COMPLETED')
        .not('loser_spider_id', 'is', null);

      if (battleError) throw battleError;

      // Get unique challenger IDs to fetch their profiles
      const challengerIds = [...new Set(battleChallenges?.map(bc => bc.challenger_id) || [])];
      const { data: challengerProfiles } = await supabase
        .from('profiles')
        .select('id, display_name')
        .in('id', challengerIds);

      // Eligibility is now driven by Starting 5 (eligible_until > now)
      const nowIso = new Date().toISOString();

      // Combine spider data with battle attribution and eligibility status
      const spidersWithAttribution = (userSpiders || []).map(spider => {
        const battleInfo = battleChallenges?.find(bc => bc.loser_spider_id === spider.id);
        const isEligible = !!spider.eligible_until && new Date(spider.eligible_until) > new Date(nowIso);
        const eligibilityType: 'activated' | 'uploaded' | undefined = isEligible ? 'activated' : undefined;
        
        if (battleInfo) {
          const challengerProfile = challengerProfiles?.find(p => p.id === battleInfo.challenger_id);
          return {
            ...spider,
            is_eligible: isEligible,
            eligibility_type: eligibilityType,
            battle_won_from: {
              battle_id: battleInfo.battle_id,
              defeated_user: battleInfo.challenger_id,
              defeated_user_display_name: challengerProfile?.display_name
            }
          };
        }
        return {
          ...spider,
          is_eligible: isEligible,
          eligibility_type: eligibilityType
        };
      });

      setSpiders(spidersWithAttribution);

      // Fetch fallen heroes (spiders lost in battles)
      const { data: lostBattles, error: lostError } = await supabase
        .from('battle_challenges')
        .select(`
          loser_spider_id,
          battle_id,
          winner_id,
          challenger_id,
          accepter_id
        `)
        .eq('status', 'COMPLETED')
        .not('loser_spider_id', 'is', null);

      if (lostError) throw lostError;

      // Filter for battles where current user lost their spider
      const userLostBattles = lostBattles?.filter(battle => {
        const isUserChallenger = battle.challenger_id === user.id;
        const isUserAccepter = battle.accepter_id === user.id;
        const didUserLose = battle.winner_id !== user.id;
        return (isUserChallenger || isUserAccepter) && didUserLose;
      }) || [];

      // Get spider IDs that were lost
      const lostSpiderIds = userLostBattles.map(battle => battle.loser_spider_id);

      if (lostSpiderIds.length > 0) {
        // Fetch the fallen spider details
        const { data: lostSpiders, error: lostSpidersError } = await supabase
          .from('spiders')
          .select('*')
          .in('id', lostSpiderIds);

        if (lostSpidersError) throw lostSpidersError;

        // Get new owner IDs
        const newOwnerIds = [...new Set(userLostBattles.map(b => b.winner_id))];
        const { data: newOwnerProfiles } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', newOwnerIds);

        // Combine lost spider data with new owner info
        const fallenHeroesWithInfo = (lostSpiders || []).map(spider => {
          const battleInfo = userLostBattles.find(b => b.loser_spider_id === spider.id);
          if (battleInfo) {
            const newOwnerProfile = newOwnerProfiles?.find(p => p.id === battleInfo.winner_id);
            return {
              ...spider,
              lost_to: {
                battle_id: battleInfo.battle_id,
                new_owner_id: battleInfo.winner_id,
                new_owner_display_name: newOwnerProfile?.display_name
              }
            };
          }
          return spider;
        });

        setFallenHeroes(fallenHeroesWithInfo);
      }
    } catch (error: any) {
      toast({ title: "Your spiders didn't load", description: "Check your connection and try again.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const freshIds = useMemo(() => new Set(tw.fresh.map((s) => s.id)), [tw.fresh]);
  const shown = useMemo(() => {
    const list = sort === "week" ? spiders.filter((s) => freshIds.has(s.id)) : [...spiders];
    return list.sort((a, b) => sort === "power" ? b.power_score - a.power_score : new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [spiders, sort, freshIds]);

  return (
    <Page>
      <PullToRefreshIndicator pullDistance={pullDistance} isRefreshing={isRefreshing} progress={progress} shouldTrigger={shouldTrigger} />
      <Helmet>
        <title>My spiders | Spider League</title>
        <meta name="description" content="Every spider you've caught in Spider League." />
        <link rel="canonical" href={`${window.location.origin}/collection`} />
      </Helmet>
      <PageTitle
        title="My spiders"
        action={spiders.length > 0 ? <Segmented label="Show" value={sort} onChange={setSort} options={[{ value: "newest", label: "Newest" }, { value: "power", label: "Strongest" }, { value: "week", label: "This week" }]} className="w-full sm:w-auto" /> : undefined}
      >
        {!loading && spiders.length > 0 && <>{spiders.length} spider{spiders.length === 1 ? "" : "s"} caught so far</>}
      </PageTitle>

      {user && <div className="mb-10 empty:hidden"><TrophyShelf userId={user.id} /></div>}

      {loading ? (
        <div className={TILE_GRID} role="status" aria-label="Loading your spiders">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-card" />)}</div>
      ) : spiders.length === 0 && fallenHeroes.length === 0 ? (
        <EmptyState icon={Bug} title="No spiders yet" description={isDemo ? "Photograph a real one. We'll work out what it is." : "Photograph a real one. We'll work out what it is and enter it in this week's Cup."} primaryAction={{ label: "Upload a spider", to: "/upload", icon: Camera }} secondaryAction={{ label: "See what's out there", to: "/species" }} />
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-input p-8 text-center"><p className="font-semibold">Nothing caught this week yet</p><Button asChild className="mt-4"><Link to="/upload">Upload a spider</Link></Button></div>
      ) : (
        <div className={TILE_GRID}>{shown.map((s) => <SpiderTile key={s.id} spider={s} tag={!isDemo && tw.entryIds.includes(s.id) ? "In the Cup" : isStarterSpider(s) ? "Starter" : freshIds.has(s.id) ? "This week" : undefined} />)}</div>
      )}

      {fallenHeroes.length > 0 && (
        <section className="mt-16" aria-labelledby="lost-title">
          <SectionHeading id="lost-title" title="Lost in battle" hint="From when battles were for keeps. These belong to other players now." />
          <div className={TILE_GRID}>{fallenHeroes.map((s) => <SpiderTile key={s.id} spider={s} muted footer={s.lost_to && <p className="mt-2 truncate text-sm text-muted-foreground">Lost to <Link className="text-foreground hover:underline" to={`/collection/${s.lost_to.new_owner_id}`}>{s.lost_to.new_owner_display_name ?? "a player"}</Link></p>} />)}</div>
        </section>
      )}
    </Page>
  );
};

export default SpiderCollection;
