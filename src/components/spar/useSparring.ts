import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { LiveFight } from "./fight";

export interface SparringSpider {
  id: string; owner_id: string; nickname: string; species: string; image_url: string; rarity: string; power_score: number;
  hit_points: number; damage: number; speed: number; defense: number; venom: number; webcraft: number; created_at: string;
  gained: number; room: number;
}
export interface TodaysMatch { id: string; won: boolean; gained: number; opponent: { id: string; nickname: string; image_url: string } | null }
export interface SparringState { perDay: number; left: number; resetsAt: string; weekFrom: string; maxPerWeek: number; spiders: SparringSpider[]; live?: LiveFight | null; today?: TodaysMatch[] }
export interface Opponent extends Omit<SparringSpider, "gained" | "room"> { difficulty: "easier" | "even" | "tougher"; owner_name: string }
export class SparError extends Error { constructor(message: string, public code?: string) { super(message); } }

export async function callSpar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("spar", { body });
  if (error) {
    const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new SparError(details?.error ?? "Sparring isn't available right now. Try again in a minute.", details?.code);
  }
  return data as T;
}

export function untilReset(iso: string) {
  const mins = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
  return mins >= 90 ? `${Math.round(mins / 60)} hours` : mins > 1 ? `${mins} minutes` : "a minute";
}

/** `include` makes sure one older spider is on the list, for players who come from its page. */
export function useSparring(userId: string | undefined, include?: string) {
  const client = useQueryClient();
  const state = useQuery({ enabled: !!userId, queryKey: ["spar", userId, include ?? null], queryFn: () => callSpar<SparringState>({ action: "state", include }), retry: 1, refetchOnWindowFocus: false });
  return { ...state, refresh: () => client.invalidateQueries({ queryKey: ["spar"] }) };
}
