import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import { ScrollRow, useScrollRow } from "@/components/ui/scroll-row";
import SectionHeading from "@/components/ui/section-heading";
import ShareButton from "@/components/share/ShareButton";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { trophyResult } from "@/lib/cupAward";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { cupWeekLabel, weekLabel } from "@/lib/tournament";

const db = supabase as any;

/** Everything a player has won, for the page to wait on: arriving late would push their spiders down. */
export function useTrophies(userId: string) {
  return useQuery({
    queryKey: ["trophies", userId],
    queryFn: async (): Promise<any[]> => {
      const { data, error } = await db.from("trophies").select("id, kind, week_id, pod_id, spider_id, user_id, game_weeks(id, status, published_at, is_test, no_cup_reason, champion_spider_id, starts_at, display_name)")
        .eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      // A Cup trophy only shows while the official result still names that spider.
      const list = (data as any[]).map((t) => ({ ...t, result: trophyResult(t, t.game_weeks) })).filter((t) => t.kind !== "global_cup" || t.result);
      const spiderIds = [...new Set(list.map((t) => t.spider_id))], podIds = [...new Set(list.map((t) => t.pod_id).filter(Boolean))];
      const [{ data: spiders }, { data: pods }] = await Promise.all([
        spiderIds.length ? db.from("spiders").select("id, nickname, species, power_score, image_url").in("id", spiderIds) : { data: [] },
        podIds.length ? db.from("private_leagues").select("id, name").in("id", podIds) : { data: [] },
      ]);
      const find = (rows: any[] | null, id: string) => rows?.find((r) => r.id === id);
      return list.map((t) => ({ ...t, spiders: find(spiders, t.spider_id), private_leagues: find(pods, t.pod_id) }));
    },
  });
}

/** Permanent trophies for a player. Hidden when they have none. */
export default function TrophyShelf({ userId, trophies: rows }: { userId: string; trophies: any[] }) {
  const { user } = useAuth();
  const row = useScrollRow({ count: rows.length });
  if (!rows.length) return null;

  return (
    <section aria-labelledby="trophies-title">
      <SectionHeading id="trophies-title" title="Trophies" />
      <ScrollRow row={row} label="Trophies">
        {rows.map((t) => (
          <div key={t.id} className="flex w-[20rem] max-w-[86vw] shrink-0 snap-start items-center gap-3 rounded-xl bg-card p-2.5">
            {t.spiders?.image_url ? <SmallPhoto src={t.spiders.image_url} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="h-14 w-14 rounded-lg bg-secondary" />}
            <Link to={`/week/${t.week_id}`} className="min-w-0 flex-1 hover:underline">
              <span className="flex items-center gap-2 font-semibold"><span className="truncate">{t.spiders?.nickname ?? "Spider"}</span><CupCrown result={t.result} width={30} /></span>
              {t.result ? <CupTitle result={t.result} className="mt-0.5" /> : <span className="mt-0.5 block text-sm text-muted-foreground">Won {t.private_leagues?.name ?? "a pod"}, {weekLabel(t.game_weeks).replace(/^W/, "w")}</span>}
            </Link>
            {t.result && t.spiders && <ShareButton iconOnly variant="ghost" label={`Share ${t.spiders.nickname}'s Cup win`} moment={{ kind: "champion", cupId: t.week_id, week: cupWeekLabel(t.result.week), result: t.result, name: t.spiders.nickname, species: t.spiders.species, image_url: t.spiders.image_url, power: t.spiders.power_score, mine: user?.id === userId }} />}
          </div>
        ))}
      </ScrollRow>
    </section>
  );
}
