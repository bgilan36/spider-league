import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { PullToRefreshIndicator } from "@/components/PullToRefreshIndicator";
import { Page, PageTitle } from "@/components/ui/page";
import Segmented from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/auth/AuthProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { supabase } from "@/integrations/supabase/client";
import PageMeta from "@/components/PageMeta";
import ShareButton from "@/components/share/ShareButton";
import CupCrownedBanner from "@/components/week/CupCrownedBanner";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import { useWeekCup } from "@/hooks/useWeekCup";
import { isCupWinner } from "@/lib/cupAward";
import type { ShareMoment } from "@/lib/share/moments";
import { matchSpeciesSlug } from "@/lib/spiderDex/species";
import { cn } from "@/lib/utils";

interface Spider {
  id: string;
  nickname: string;
  species: string;
  image_url: string;
  power_score: number;
  rarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY";
  hit_points: number;
  damage: number;
  speed: number;
  defense: number;
  venom: number;
  webcraft: number;
  is_approved: boolean;
  owner_id: string;
  created_at: string;
  profiles: {
    display_name: string | null;
  } | null;
}

interface UserRanking {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  total_power_score: number;
  experience_points: number;
  ranking_score: number;
  spider_count: number;
  top_spider: {
    id: string;
    nickname: string;
    species: string;
    image_url: string;
    power_score: number;
    rarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY";
  } | null;
}

interface WeeklyUserRanking {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  week_power_score: number;
  experience_points: number;
  ranking_score: number;
  week_spider_count: number;
  spiders_acquired_in_battle: number;
  top_spider: {
    id: string;
    nickname: string;
    species: string;
    image_url: string;
    power_score: number;
    rarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY";
  } | null;
}

interface Week {
  id: string;
  week_number: number;
  start_date: string;
  end_date: string;
  season_id: string;
}

const Leaderboard = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [topUsers, setTopUsers] = useState<UserRanking[]>([]);
  const [weeklyUserRankings, setWeeklyUserRankings] = useState<WeeklyUserRanking[]>([]);
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [selectedWeekId, setSelectedWeekId] = useState<string>("");
  const [currentWeekId, setCurrentWeekId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all-time" | "weekly">("all-time");

  const isMobile = useIsMobile();

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      fetchTopUsers(),
      fetchWeeks(),
      ...(activeTab === "weekly" && selectedWeekId ? [fetchWeeklyUserRankings(selectedWeekId)] : [])
    ]);
    toast({ title: "Refreshed", description: "Leaderboard updated" });
  }, [activeTab, selectedWeekId]);

  const {
    pullDistance,
    isRefreshing,
    progress,
    shouldTrigger,
  } = usePullToRefresh({
    onRefresh: handleRefresh,
    disabled: !isMobile,
  });

  useEffect(() => {
    fetchTopUsers();
    fetchWeeks();
  }, []);

  useEffect(() => {
    if (activeTab === "weekly" && selectedWeekId) {
      fetchWeeklyUserRankings(selectedWeekId);
    }
  }, [activeTab, selectedWeekId]);

  const fetchTopUsers = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase.rpc('get_user_rankings_all_time');
      if (error) throw error;

      const normalized = ((data as any[]) || []).map((row) => ({
        ...row,
        experience_points: row.experience_points ?? 0,
        ranking_score: row.ranking_score ?? ((row.total_power_score ?? 0) + (row.experience_points ?? 0)),
      }));

      setTopUsers(normalized.slice(0, 100));
    } catch (error: any) {
      console.error("Error fetching user leaderboard:", error);
      toast({ 
        title: "Error loading leaderboard", 
        description: error.message, 
        variant: "destructive" 
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchWeeks = async () => {
    try {
      // Get all weeks
      const { data: weeksData, error } = await supabase
        .from('weeks')
        .select('*')
        .order('start_date', { ascending: false });

      if (error) throw error;

      // Check if we need to create the current week
      const now = new Date();
      const hasCurrentWeek = weeksData?.some(week => {
        const startDate = new Date(week.start_date);
        const endDate = new Date(week.end_date);
        return now >= startDate && now <= endDate;
      });

      // If no current week exists, create a dynamic "current week" entry
      let finalWeeksData = weeksData || [];
      if (!hasCurrentWeek) {
        // Calculate current week boundaries (Sunday to Saturday)
        const currentDate = new Date();
        const dayOfWeek = currentDate.getDay(); // 0 = Sunday, 6 = Saturday
        const weekStart = new Date(currentDate);
        weekStart.setDate(currentDate.getDate() - dayOfWeek);
        weekStart.setHours(0, 0, 0, 0);
        
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);

        // Create a temporary current week object
        const currentWeek = {
          id: 'current-week',
          week_number: (weeksData?.[0]?.week_number || 0) + 1,
          start_date: weekStart.toISOString(),
          end_date: weekEnd.toISOString(),
          season_id: weeksData?.[0]?.season_id || 'default-season',
          is_locked: false,
          created_at: new Date().toISOString()
        };

        finalWeeksData = [currentWeek, ...finalWeeksData];
      }

      setWeeks(finalWeeksData);
      
      // Set current week (most recent) as default
      if (finalWeeksData.length > 0) {
        const currentWeek = finalWeeksData[0];
        setCurrentWeekId(currentWeek.id);
        setSelectedWeekId(currentWeek.id);
      }
    } catch (error: any) {
      console.error("Error fetching weeks:", error);
      toast({ 
        title: "Error loading weeks", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  };

  const fetchWeeklyUserRankings = async (weekId: string) => {
    try {
      setLoading(true);

      const isUuidWeekId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(weekId);
      if (!isUuidWeekId) {
        const selectedWeek = weeks.find((week) => week.id === weekId);
        if (!selectedWeek) {
          setWeeklyUserRankings([]);
          return;
        }

        const { data: weekSpiders, error: spiderError } = await supabase
          .from('spiders')
          .select(`
            owner_id,
            power_score,
            id,
            nickname,
            species,
            image_url,
            rarity,
            profiles!owner_id (
              display_name,
              avatar_url
            )
          `)
          .eq('is_approved', true)
          .gte('created_at', selectedWeek.start_date)
          .lte('created_at', selectedWeek.end_date);

        if (spiderError) throw spiderError;

        const userMap = new Map<string, WeeklyUserRanking>();
        // Track distinct dex species per user for the diversity bonus.
        const speciesByUser = new Map<string, Set<string>>();
        weekSpiders?.forEach((spider: any) => {
          const userId = spider.owner_id;
          const slug = matchSpeciesSlug(spider.species)
            ?? `wild:${(spider.species || "").toLowerCase().trim()}`;
          const set = speciesByUser.get(userId) ?? new Set<string>();
          set.add(slug);
          speciesByUser.set(userId, set);
          const existing = userMap.get(userId);
          if (existing) {
            existing.week_power_score += spider.power_score;
            existing.week_spider_count += 1;
            existing.ranking_score = existing.week_power_score + existing.experience_points;
            if (!existing.top_spider || spider.power_score > existing.top_spider.power_score) {
              existing.top_spider = {
                id: spider.id,
                nickname: spider.nickname,
                species: spider.species,
                image_url: spider.image_url,
                power_score: spider.power_score,
                rarity: spider.rarity,
              };
            }
          } else {
            userMap.set(userId, {
              user_id: userId,
              display_name: spider.profiles?.display_name || null,
              avatar_url: spider.profiles?.avatar_url || null,
              week_power_score: spider.power_score,
              experience_points: 0,
              ranking_score: spider.power_score,
              week_spider_count: 1,
              spiders_acquired_in_battle: 0,
              top_spider: {
                id: spider.id,
                nickname: spider.nickname,
                species: spider.species,
                image_url: spider.image_url,
                power_score: spider.power_score,
                rarity: spider.rarity,
              },
            });
          }
        });

        const fallbackRankings = Array.from(userMap.values())
          .map((u) => {
            const distinct = speciesByUser.get(u.user_id)?.size ?? 0;
            const multiplier = 1 + 0.05 * distinct;
            return {
              ...u,
              ranking_score: Math.round((u.week_power_score + u.experience_points) * multiplier),
            };
          })
          .sort((a, b) => b.ranking_score - a.ranking_score)
          .slice(0, 100);
        setWeeklyUserRankings(fallbackRankings);
        return;
      }

      const { data, error } = await supabase.rpc('get_user_rankings_weekly', {
        week_id_param: weekId,
      });
      if (error) throw error;

      const normalized = ((data as any[]) || []).map((row) => ({
        ...row,
        experience_points: row.experience_points ?? 0,
        ranking_score: row.ranking_score ?? ((row.week_power_score ?? 0) + (row.experience_points ?? 0)),
      }));

      setWeeklyUserRankings(normalized.slice(0, 100));
    } catch (error: any) {
      console.error("Error fetching weekly user rankings:", error);
      toast({ 
        title: "Error loading weekly rankings", 
        description: error.message, 
        variant: "destructive" 
      });
    } finally {
      setLoading(false);
    }
  };

  const formatWeekLabel = (week: Week) => {
    if (week.id === currentWeekId) return "This week";
    const d = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    return `${d(week.start_date)} to ${d(week.end_date)}, ${new Date(week.end_date).getUTCFullYear()}`;
  };

  const rows = activeTab === "weekly" ? weeklyUserRankings : topUsers;
  // Only a past week can have a winner. All time and the week in progress never do.
  const pastWeek = activeTab === "weekly" ? weeks.find((w) => w.id === selectedWeekId && w.id !== currentWeekId) : undefined;
  const cup = useWeekCup(pastWeek?.start_date);

  const at = rows.findIndex((r) => r.user_id === user?.id), mine = rows[at];
  const myRank: ShareMoment | null = mine && !pastWeek ? {
    kind: "rank", rank: at + 1, score: mine.ranking_score, spiders: "spider_count" in mine ? mine.spider_count : (mine as WeeklyUserRanking).week_spider_count, top: mine.top_spider, period: activeTab === "weekly" ? "this week's" : undefined,
  } : null;

  return (
    <Page narrow>
      <PullToRefreshIndicator pullDistance={pullDistance} isRefreshing={isRefreshing} progress={progress} shouldTrigger={shouldTrigger} />
      <PageMeta title="Leaderboard" path="/leaderboard" description="The top Spider League players, by the total Power of the spiders they've caught." />
      <PageTitle title="Leaderboard" action={<ShareButton moment={myRank} label="Share my rank" />}>Players ranked by the total Power of every spider they've caught, plus experience.</PageTitle>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented label="Period" value={activeTab} onChange={setActiveTab} options={[{ value: "all-time", label: "All time" }, { value: "weekly", label: "By week" }]} />
        {activeTab === "weekly" && weeks.length > 0 && (
          <Select value={selectedWeekId} onValueChange={setSelectedWeekId}>
            <SelectTrigger className="w-full sm:w-56" aria-label="Choose a week"><SelectValue placeholder="Choose a week" /></SelectTrigger>
            <SelectContent>{weeks.map((w) => <SelectItem key={w.id} value={w.id}>{formatWeekLabel(w)}</SelectItem>)}</SelectContent>
          </Select>
        )}
      </div>

      {cup && <CupCrownedBanner cup={cup} />}

      <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {loading ? Array.from({ length: 8 }, (_, i) => <li key={i} className="h-[4.75rem] animate-pulse" />)
          : rows.length === 0 ? <li className="p-8 text-center text-muted-foreground">{activeTab === "weekly" ? "Nobody has caught a spider this week yet." : "Nobody is on the board yet."}</li>
          : rows.map((r, i) => {
            const count = "spider_count" in r ? r.spider_count : (r as WeeklyUserRanking).week_spider_count;
            const name = r.display_name || "A player";
            const me = r.user_id === user?.id;
            const crowned = !!cup && isCupWinner(cup.result, { cupId: cup.weekId, ownerId: r.user_id });
            return (
              <li key={r.user_id} className={cn("flex min-h-[4.75rem] items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5", me && "bg-primary/10")}>
                <span className={cn("font-score w-7 shrink-0 text-center text-xl font-bold", i < 3 ? "text-foreground" : "text-muted-foreground")}>{i + 1}</span>
                <Link to={`/collection/${r.user_id}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg">
                  {r.avatar_url ? <img src={r.avatar_url} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-muted-foreground">{name.charAt(0).toUpperCase()}</span>}
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-semibold"><span className="truncate group-hover:underline">{name}</span>{me && <span className="text-sm font-normal text-primary">You</span>}{crowned && <CupCrown result={cup.result} width={30} />}</span>
                    {crowned && <CupTitle result={cup.result} />}
                    <span className="block truncate text-sm text-muted-foreground">{count} spider{count === 1 ? "" : "s"}</span>
                  </span>
                </Link>
                {r.top_spider && (
                  <Link to={`/spiders/${r.top_spider.id}`} aria-label={`Strongest: ${r.top_spider.nickname}, ${r.top_spider.power_score} Power`} className="hidden shrink-0 items-center gap-2.5 rounded-lg p-1 text-right hover:bg-accent sm:flex">
                    <span className="max-w-36"><span className="block truncate text-sm">{r.top_spider.nickname}</span><span className="font-score block text-sm text-muted-foreground">{r.top_spider.power_score}</span></span>
                    <img src={r.top_spider.image_url} alt="" loading="lazy" className="h-11 w-11 rounded-lg object-cover" />
                  </Link>
                )}
                <span className="font-score w-16 shrink-0 text-right text-xl font-bold sm:w-20 sm:text-2xl">{r.ranking_score.toLocaleString("en-US")}</span>
              </li>
            );
          })}
      </ol>
    </Page>
  );
};

export default Leaderboard;
