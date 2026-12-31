import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { weekLabel } from "@/lib/tournament";

const db = supabase as any;

export interface Activity {
  id: string;
  at: string;
  /** Null for news from the league itself. */
  who: { id: string; name: string; url: string | null } | null;
  /** Follows the name, or stands alone. */
  says: string;
  message?: string;
  to: string;
  state?: unknown;
}

/** What other players sent, and each Cup's results: newest first. */
export function useActivity(userId: string | undefined) {
  const client = useQueryClient();
  const query = useQuery({
    enabled: !!userId,
    queryKey: ["my-activity", userId],
    queryFn: async (): Promise<Activity[]> => {
      const latest = (table: string, columns: string, mine: string) => db.from(table).select(columns).eq(mine, userId).order("created_at", { ascending: false }).limit(20);
      const [posts, bites, mentions, cups] = await Promise.all([
        latest("profile_wall_posts", "id, message, created_at, poster_user_id", "profile_user_id"),
        latest("pokes", "id, created_at, poker_user_id", "poked_user_id"),
        latest("chat_mentions", "id, message_preview, created_at, mentioner_user_id", "mentioned_user_id"),
        db.from("game_weeks").select("id, starts_at, display_name, published_at, no_cup_reason").eq("status", "published").eq("is_test", false).order("starts_at", { ascending: false }).limit(3),
      ]);
      const wrong = posts.error ?? bites.error ?? mentions.error ?? cups.error;
      if (wrong) throw wrong;
      const people = [...new Set([...posts.data.map((p: any) => p.poster_user_id), ...bites.data.map((b: any) => b.poker_user_id), ...mentions.data.map((m: any) => m.mentioner_user_id)])];
      const { data: profiles } = people.length ? await db.from("profiles").select("id, display_name, avatar_url").in("id", people) : { data: [] };
      const by = new Map<string, any>((profiles ?? []).map((p: any) => [p.id, p]));
      const who = (id: string) => ({ id, name: by.get(id)?.display_name || "A player", url: by.get(id)?.avatar_url ?? null });
      return [
        ...posts.data.map((p: any) => ({ id: `wall-${p.id}`, at: p.created_at, who: who(p.poster_user_id), says: "wrote on your wall", message: p.message, to: `/collection/${userId}` })),
        ...bites.data.map((b: any) => ({ id: `bite-${b.id}`, at: b.created_at, who: who(b.poker_user_id), says: "bit you", to: `/collection/${b.poker_user_id}` })),
        ...mentions.data.map((m: any) => ({ id: `mention-${m.id}`, at: m.created_at, who: who(m.mentioner_user_id), says: "mentioned you in the chat", message: m.message_preview, to: "/", state: { show: "chat" } })),
        ...cups.data.filter((w: any) => w.published_at && !w.no_cup_reason).map((w: any) => ({ id: `cup-${w.id}`, at: w.published_at, who: null, says: "The Spider Cup results are in", message: weekLabel(w), to: `/week/${w.id}` })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25);
    },
  });

  useEffect(() => {
    if (!userId) return;
    const refresh = () => { void client.invalidateQueries({ queryKey: ["my-activity", userId] }); };
    const added = (table: string, column: string) => ({ event: "INSERT" as const, schema: "public", table, filter: `${column}=eq.${userId}` });
    const channel = supabase.channel(`activity-${userId}`)
      .on("postgres_changes", added("profile_wall_posts", "profile_user_id"), refresh)
      .on("postgres_changes", added("pokes", "poked_user_id"), refresh)
      .on("postgres_changes", added("chat_mentions", "mentioned_user_id"), refresh)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, client]);

  return query;
}
