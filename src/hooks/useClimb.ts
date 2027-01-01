import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import type { ClimbSpider } from "@/lib/climb/climb";
import { lendersFor } from "@/lib/climb/lenders";
import { isStarterSpider, STARTER_IMAGE_PATTERN } from "@/lib/tournament";

const COLS = "id, owner_id, nickname, species, image_url, power_score, hit_points, damage, speed, defense, venom, webcraft", LATEST = 40;
const STATS = ["hit_points", "damage", "speed", "defense", "venom", "webcraft"] as const;
const whole = (s: any) => s.power_score > 0 && STATS.every((k) => typeof s[k] === "number");

async function league(limit: number): Promise<ClimbSpider[]> {
  const { data, error } = await supabase.from("spiders").select(`${COLS}, profiles(display_name, is_demo)`).eq("is_approved", true)
    .not("image_url", "like", STARTER_IMAGE_PATTERN).order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  // Profiles can only be read by someone who's logged in, and the database already keeps demo players' spiders from everyone but demo players.
  // So a missing profile is normal here, and only one that says "demo" rules a spider out. The same spider photographed twice counts once.
  const seen = new Set<string>();
  return (data as any[]).filter((s) => { const who = `${s.owner_id}:${s.nickname.trim().toLowerCase()}`; return !s.profiles?.is_demo && whole(s) && !seen.has(who) && !!seen.add(who); })
    .map(({ profiles, ...s }) => ({ ...s, owner_name: profiles?.display_name || undefined }));
}

/** Three spiders to borrow today. None of them are the player's own, which they can climb with anyway. */
export function useLenders() {
  const me = useAuth().user?.id;
  const q = useQuery({ queryKey: ["climb", "latest"], queryFn: () => league(LATEST), staleTime: 30 * 60_000, retry: 1 });
  const lenders = useMemo(() => (q.data ? lendersFor(q.data.filter((s) => s.owner_id !== me), new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })) : undefined), [q.data, me]);
  return { ...q, lenders };
}

/** Every spider that can be met on the way up. */
export const useField = (enabled = true) => useQuery({ enabled, queryKey: ["climb", "field"], queryFn: () => league(1000), staleTime: 30 * 60_000, retry: 1 });

/** The player's own spiders, strongest first. A starter only when there's nothing else. */
export function useMyClimbers() {
  const { user, loading } = useAuth();
  const q = useQuery({
    enabled: !!user, queryKey: ["climb", "mine", user?.id], staleTime: 60_000, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.from("spiders").select(COLS).eq("owner_id", user!.id).eq("is_approved", true).order("power_score", { ascending: false }).limit(60);
      if (error) throw error;
      const all = (data as unknown as ClimbSpider[]).filter(whole), caught = all.filter((s) => !isStarterSpider(s));
      return { spiders: caught.length ? caught : all.slice(0, 1), caught: caught.length };
    },
  });
  return { mine: q.data?.spiders ?? [], caught: q.data?.caught ?? 0, waiting: loading || (!!user && q.isPending), signedIn: !!user };
}
