import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { cupMonday, cupResult, type CupResult, type CupWeek } from "@/lib/cupAward";
import type { Bracket, Participant } from "@/lib/tournament";
import { withIdentified } from "@/lib/identified";

const db = supabase as any;
export interface WeekCup { weekId: string; result: CupResult; winner: Participant }

/**
 * The finished Cup for a past leaderboard week, or null.
 * Both kinds of week start on a Monday, so they're matched by that date. Answers are cached per week,
 * so changing weeks shows nothing until the right one arrives. A result the player hasn't watched stays hidden.
 */
export function useWeekCup(startDate: string | null | undefined): WeekCup | null {
  const { user } = useAuth();
  const monday = startDate?.slice(0, 10) ?? null;
  const { data } = useQuery({
    enabled: !!monday,
    queryKey: ["week-cup", monday, user?.id ?? null],
    queryFn: async (): Promise<WeekCup | null> => {
      const day = Date.parse(`${monday}T00:00:00Z`), h = 3_600_000;
      const { data: weeks, error } = await db.from("game_weeks").select("*").eq("is_test", false)
        .gte("starts_at", new Date(day - 24 * h).toISOString()).lte("starts_at", new Date(day + 48 * h).toISOString());
      if (error) throw error;
      const week = ((weeks ?? []) as CupWeek[]).find((w) => cupMonday(w.starts_at) === monday);
      if (!week || week.status !== "published") return null;
      const { data: bracket, error: bErr } = await db.from("brackets").select("*").eq("week_id", week.id).eq("type", "global").maybeSingle();
      if (bErr) throw bErr;
      const result = cupResult(week, bracket as Bracket | null);
      if (!result) return null;
      if (user) {
        const { data: latest } = await db.from("game_weeks").select("id").eq("status", "published").eq("is_test", false).order("starts_at", { ascending: false }).limit(1).maybeSingle();
        if (latest?.id === week.id) {
          const { data: seen } = await db.from("result_views").select("reached_champion").eq("week_id", week.id).eq("user_id", user.id).maybeSingle();
          if (!seen?.reached_champion) return null;
        }
      }
      const { brackets: [shown] } = await withIdentified(db, [bracket as Bracket]);
      return { weekId: week.id, result, winner: shown.participants.find((p) => p.id === result.winnerParticipantId)! };
    },
  });
  return data && monday && cupMonday(data.result.week.starts_at) === monday ? data : null;
}
