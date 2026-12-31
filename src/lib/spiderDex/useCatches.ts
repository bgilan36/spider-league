import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import type { Catch } from "@/lib/spiderDex/guide";
import { isStarterSpider } from "@/lib/tournament";

/** The player's own spiders, for filling in the guide. */
export function useMyCatches() {
  const { user } = useAuth();
  return useQuery({
    enabled: !!user,
    queryKey: ["guide-catches", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("spiders").select("id, nickname, species, image_url, power_score, created_at").eq("owner_id", user!.id).eq("is_approved", true);
      if (error) throw error;
      return (data as Catch[]).filter((s) => !isStarterSpider(s));
    },
  });
}

/** Every real spider the league has photographed. Demo and starter spiders are left out by the database. */
export function useLeagueCatches() {
  return useQuery({
    queryKey: ["league-catches"], retry: 1,
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("league_catches");
      if (error) throw error;
      return (data ?? []) as Catch[];
    },
  });
}
