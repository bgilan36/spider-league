import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import { TOURNAMENT, type GameWeek, isFresh, isStarterSpider } from "@/lib/tournament";

export interface MySpider {
  id: string;
  nickname: string;
  species: string;
  image_url: string;
  power_score: number;
  rarity: string;
  created_at: string;
}

const db = supabase as any;
/** A failed read is an error, never an empty list: having no spiders and not being able to load them are different things. */
const rows = <T,>({ data, error }: { data: unknown; error: unknown }): T => { if (error) throw error; return data as T; };

async function loadWeek(userId: string) {
  const [weeks, mine] = await Promise.all([
    db.from("game_weeks").select("*").eq("is_test", false).order("starts_at", { ascending: false }).limit(4).then(rows<GameWeek[]>),
    db.from("spiders").select("id, nickname, species, image_url, power_score, rarity, created_at").eq("owner_id", userId).order("power_score", { ascending: false }).then(rows<MySpider[]>),
  ]);
  const week = weeks.find((w) => w.status === "open") ?? null;
  const lockedWeek = weeks.find((w) => w.status === "locked" || w.status === "simulated") ?? null;
  const lastPublished = weeks.find((w) => w.status === "published") ?? null;
  const active = week ?? lockedWeek;
  const [entries, view] = await Promise.all([
    active ? db.from("weekly_entries").select("spider_id, is_veteran").eq("week_id", active.id).eq("user_id", userId).then(rows<{ spider_id: string; is_veteran: boolean }[]>) : [],
    lastPublished ? db.from("result_views").select("reached_champion").eq("week_id", lastPublished.id).eq("user_id", userId).maybeSingle().then(rows<{ reached_champion: boolean } | null>) : null,
  ]);
  return { weeks: { week, lockedWeek, lastPublished }, mine, entries, watched: !!view?.reached_champion };
}

/** Everything the Home "This week" surface needs. */
export function useThisWeek() {
  const { user } = useAuth();
  const { data, isError, refetch } = useQuery({ enabled: !!user, queryKey: ["this-week", user?.id], queryFn: () => loadWeek(user!.id) });

  return useMemo(() => {
    const { week, lockedWeek, lastPublished } = data?.weeks ?? { week: null, lockedWeek: null, lastPublished: null };
    const real = (data?.mine ?? []).filter((s) => !isStarterSpider(s));
    const fresh = real.filter((s) => isFresh(s.created_at, week));
    const picked = (data?.entries ?? []).filter((e) => !e.is_veteran).map((e) => e.spider_id);
    const chosen = picked.filter((id) => fresh.some((s) => s.id === id));
    const older = data?.mine.find((s) => s.id === data.entries.find((e) => e.is_veteran)?.spider_id);
    return {
      /** False until everything has arrived once, so the page never draws with half of it. */
      ready: !!data, failed: isError && !data,
      week, lockedWeek, lastPublished, fresh,
      totalSpiders: real.length,
      entryIds: chosen.length ? chosen : fresh.slice(0, TOURNAMENT.MAX_ENTRIES_PER_USER).map((s) => s.id),
      lockedEntries: !week && lockedWeek ? real.filter((s) => picked.includes(s.id)) : [],
      /** Once entries lock: the older spider that went in for them. */
      lockedOlder: !week && older ? { id: older.id, name: older.nickname, image_url: older.image_url, power: Math.round(older.power_score * TOURNAMENT.VETERAN_MULTIPLIER) } : undefined,
      /** The last Cup, if they haven't seen how it ended. */
      unwatched: data && !data.watched ? lastPublished : null,
      reload: refetch,
    };
  }, [data, isError, refetch]);
}

export function useCountdown(target: string | null | undefined) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!target) return null;
  const ms = Math.max(0, new Date(target).getTime() - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return { ms, d, h, m, s };
}
