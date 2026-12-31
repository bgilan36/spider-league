import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import { TOURNAMENT, type Bracket, type GameWeek, isFresh, isStarterSpider } from "@/lib/tournament";

export interface MySpider {
  id: string;
  nickname: string;
  species: string;
  image_url: string;
  power_score: number;
  rarity: string;
  created_at: string;
}

export interface PodActivity {
  podId: string;
  podName: string;
  members: { userId: string; name: string; entered: number }[];
}

const db = supabase as any;

/** Everything the Home "This Week" surface needs. */
export function useThisWeek() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  // False until everything has arrived once, so the page never draws with half of it.
  const [ready, setReady] = useState(false);
  const [week, setWeek] = useState<GameWeek | null>(null);
  const [lockedWeek, setLockedWeek] = useState<GameWeek | null>(null);
  const [fresh, setFresh] = useState<MySpider[]>([]);
  const [veterans, setVeterans] = useState<MySpider[]>([]);
  const [totalSpiders, setTotalSpiders] = useState(0);
  const [entryIds, setEntryIds] = useState<string[]>([]);
  const [lockedEntries, setLockedEntries] = useState<MySpider[]>([]);
  const [veteranId, setVeteranId] = useState<string | null>(null);
  /** Once entries lock: the older spider that went in for them. */
  const [lockedOlder, setLockedOlder] = useState<{ id: string; name: string; image_url: string; power: number } | undefined>();
  const [explicit, setExplicit] = useState(false);
  const [pods, setPods] = useState<PodActivity[]>([]);
  const [unwatched, setUnwatched] = useState<GameWeek | null>(null);
  const [unwatchedBracket, setUnwatchedBracket] = useState<Bracket | null>(null);
  const [lastPublished, setLastPublished] = useState<GameWeek | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: weeks }, spRes] = await Promise.all([
      db.from("game_weeks").select("*").eq("is_test", false).order("starts_at", { ascending: false }).limit(4),
      user ? db.from("spiders").select("id, nickname, species, image_url, power_score, rarity, created_at").eq("owner_id", user.id).order("power_score", { ascending: false }) : Promise.resolve({ data: [] }),
    ]);
    const all = (weeks ?? []) as GameWeek[];
    const open = all.find((w) => w.status === "open") ?? null;
    const locked = all.find((w) => w.status === "locked" || w.status === "simulated") ?? null;
    const published = all.find((w) => w.status === "published") ?? null;
    const showWeeks = () => { setWeek(open); setLockedWeek(locked); setLastPublished(published); };
    if (!user) { showWeeks(); setLoading(false); setReady(true); return; }

    const activeWeek = open ?? locked;
    const [entRes, viewRes] = await Promise.all([
      activeWeek ? db.from("weekly_entries").select("spider_id, is_veteran").eq("week_id", activeWeek.id).eq("user_id", user.id) : Promise.resolve({ data: [] }),
      published ? db.from("result_views").select("reached_champion").eq("week_id", published.id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    showWeeks();
    const mine = (spRes.data ?? []) as MySpider[];
    const realSpiders = mine.filter((s) => !isStarterSpider(s));
    setTotalSpiders(realSpiders.length);
    const f = mine.filter((s) => isFresh(s.created_at, open) && !isStarterSpider(s));
    setFresh(f);
    setVeterans(mine.filter((s) => !f.includes(s)));
    const ents = (entRes.data ?? []) as { spider_id: string; is_veteran: boolean }[];
    const chosen = ents.filter((e) => !e.is_veteran).map((e) => e.spider_id).filter((id) => f.some((s) => s.id === id));
    setExplicit(chosen.length > 0);
    setEntryIds(chosen.length ? chosen : f.slice(0, TOURNAMENT.MAX_ENTRIES_PER_USER).map((s) => s.id));
    if (!open && locked) {
      const lockedIds = ents.filter((e) => !e.is_veteran).map((e) => e.spider_id);
      setLockedEntries(mine.filter((s) => lockedIds.includes(s.id)));
    } else {
      setLockedEntries([]);
    }
    const older = ents.find((e) => e.is_veteran)?.spider_id ?? null, olderSpider = mine.find((s) => s.id === older);
    setVeteranId(older);
    setLockedOlder(!open && olderSpider ? { id: olderSpider.id, name: olderSpider.nickname, image_url: olderSpider.image_url, power: Math.round(olderSpider.power_score * TOURNAMENT.VETERAN_MULTIPLIER) } : undefined);
    setReady(true);
    const isUnwatched = published && !viewRes.data?.reached_champion;
    setUnwatched(isUnwatched ? published : null);
    if (isUnwatched) {
      const { data: gb } = await db.from("brackets").select("*").eq("week_id", published.id).eq("type", "global").maybeSingle();
      setUnwatchedBracket((gb as Bracket) ?? null);
    } else setUnwatchedBracket(null);

    setPods([]);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return { loading, ready, week, lockedWeek, fresh, veterans, totalSpiders, entryIds, lockedEntries, lockedOlder, veteranId, explicit, pods, unwatched, unwatchedBracket, lastPublished, reload: load };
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
