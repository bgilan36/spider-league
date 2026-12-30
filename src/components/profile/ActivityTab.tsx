import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Link } from "react-router-dom";
import PlayerAvatar from "@/components/PlayerAvatar";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;
interface Item { id: string; at: string; who: { id: string; name: string; url: string | null }; message?: string }

/** Bites and wall messages from other players, newest first. */
export default function ActivityTab({ userId, onNavigate }: { userId: string; onNavigate: () => void }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ["my-activity", userId],
    queryFn: async (): Promise<Item[]> => {
      const [posts, bites] = await Promise.all([
        db.from("profile_wall_posts").select("id, message, created_at, poster_user_id").eq("profile_user_id", userId).order("created_at", { ascending: false }).limit(20),
        db.from("pokes").select("id, created_at, poker_user_id").eq("poked_user_id", userId).order("created_at", { ascending: false }).limit(20),
      ]);
      if (posts.error || bites.error) throw posts.error ?? bites.error;
      const rows = [...posts.data.map((p: any) => ({ id: p.id, at: p.created_at, by: p.poster_user_id, message: p.message })), ...bites.data.map((b: any) => ({ id: b.id, at: b.created_at, by: b.poker_user_id }))];
      const { data: people } = rows.length ? await db.from("profiles").select("id, display_name, avatar_url").in("id", [...new Set(rows.map((r) => r.by))]) : { data: [] };
      const by = new Map<string, any>((people ?? []).map((p: any) => [p.id, p]));
      return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25).map((r) => ({ id: r.id, at: r.at, message: r.message, who: { id: r.by, name: by.get(r.by)?.display_name || "A player", url: by.get(r.by)?.avatar_url ?? null } }));
    },
  });
  if (isPending) return <div className="space-y-3" role="status" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-card" />)}</div>;
  if (isError) return <p className="py-8 text-center text-muted-foreground">Your activity didn't load. Close this and try again.</p>;
  if (!data.length) return <p className="py-8 text-center text-muted-foreground">Nothing yet. When someone bites you or writes on your wall, you'll see it here.</p>;
  return (
    <ul className="divide-y divide-border">
      {data.map((x) => (
        <li key={x.id} className="flex gap-3 py-3.5">
          <PlayerAvatar id={x.who.id} url={x.who.url} className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="leading-snug"><Link to={`/collection/${x.who.id}`} onClick={onNavigate} className="font-semibold hover:underline">{x.who.name}</Link> {x.message ? "wrote on your wall" : "bit you"}</p>
            {x.message && <p className="mt-1 break-words">{x.message}</p>}
            <p className="mt-0.5 text-sm text-muted-foreground">{formatDistanceToNow(new Date(x.at), { addSuffix: true })}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
