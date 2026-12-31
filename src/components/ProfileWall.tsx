import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bug, Heart, Loader2, Reply } from "lucide-react";
import ClickableUsername from "@/components/ClickableUsername";
import ConfirmDelete from "@/components/ConfirmDelete";
import PlayerAvatar from "@/components/PlayerAvatar";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/auth/AuthProvider";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ago } from "@/lib/dates";
import { cn } from "@/lib/utils";

const db = supabase as any;
const MAX = 1000;

interface Note { id: string; by: string; name: string; url: string | null; message: string; at: string }
interface Post extends Note { likes: string[]; spiders: string[]; replies: Note[] }
type Reaction = "likes" | "spiders";
const TABLE: Record<Reaction, string> = { likes: "profile_wall_likes", spiders: "profile_wall_spider_reactions" };

async function loadWall(owner: string): Promise<Post[]> {
  const { data: posts, error } = await db.from("profile_wall_posts").select("id, poster_user_id, message, created_at").eq("profile_user_id", owner).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  if (!posts.length) return [];
  const about = (table: string, columns: string) => db.from(table).select(columns).in("post_id", posts.map((p: any) => p.id));
  const [likes, spiders, replies] = await Promise.all([about(TABLE.likes, "post_id, user_id"), about(TABLE.spiders, "post_id, user_id"), about("profile_wall_replies", "id, post_id, user_id, message, created_at").order("created_at")]);
  const people = [...new Set([...posts.map((p: any) => p.poster_user_id), ...(replies.data ?? []).map((r: any) => r.user_id)])];
  const { data: profiles } = await db.from("profiles").select("id, display_name, avatar_url").in("id", people);
  const by = new Map<string, any>((profiles ?? []).map((p: any) => [p.id, p]));
  const note = (id: string, user: string, message: string, at: string): Note => ({ id, by: user, name: by.get(user)?.display_name || "A player", url: by.get(user)?.avatar_url ?? null, message, at });
  const from = (rows: any, post: string) => (rows.data ?? []).filter((r: any) => r.post_id === post);
  return posts.map((p: any) => ({
    ...note(p.id, p.poster_user_id, p.message, p.created_at),
    likes: from(likes, p.id).map((l: any) => l.user_id), spiders: from(spiders, p.id).map((l: any) => l.user_id),
    replies: from(replies, p.id).map((r: any) => note(r.id, r.user_id, r.message, r.created_at)),
  }));
}

/** One box for writing, for messages and for replies. */
function Compose({ label, button, autoFocus, onSend, onCancel }: { label: string; button: string; autoFocus?: boolean; onSend: (text: string) => Promise<boolean>; onCancel?: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const left = MAX - text.length;
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await onSend(text.trim())) setText("");
    setBusy(false);
  };
  return (
    <form onSubmit={send}>
      <Textarea aria-label={label} placeholder={label} value={text} maxLength={MAX} rows={2} autoFocus={autoFocus} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2 flex items-center justify-end gap-2">
        {left < 100 && <span className="mr-auto text-sm text-muted-foreground">{left} characters left</span>}
        {onCancel && <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" size="sm" disabled={busy || !text.trim()}>{busy && <Loader2 className="animate-spin" />}{button}</Button>
      </div>
    </form>
  );
}

function ReactionButton({ icon: Icon, name, count, on, onClick }: { icon: typeof Heart; name: string; count: number; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`${name}${count ? `, ${count}` : ""}`} onClick={onClick} className={cn("flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-md px-2 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
      <Icon className={cn("h-4 w-4", on && "fill-current")} />{count > 0 && count}
    </button>
  );
}

/** What other players have written on someone's page. Only players can read it. */
export default function ProfileWall({ profileUserId, profileDisplayName }: { profileUserId: string; profileDisplayName: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const client = useQueryClient();
  const key = ["wall", profileUserId];
  const { data: posts = [], isPending, isError, refetch } = useQuery({ enabled: !!user, queryKey: key, queryFn: () => loadWall(profileUserId) });
  const [replying, setReplying] = useState<string | null>(null);
  const own = user?.id === profileUserId;

  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel(`wall-posts-${profileUserId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profile_wall_posts", filter: `profile_user_id=eq.${profileUserId}` }, () => { void client.invalidateQueries({ queryKey: ["wall", profileUserId] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [profileUserId, user, client]);

  if (!user) return null;

  const sorry = (title: string) => toast({ title, description: "Check your connection and try again.", variant: "destructive" });
  const write = async (table: string, row: object) => {
    const { error } = await db.from(table).insert(row);
    if (error) { sorry("That didn't send"); return false; }
    await refetch();
    return true;
  };
  const remove = async (table: string, id: string) => {
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) sorry("That wasn't deleted");
    await refetch();
  };
  const react = async (post: Post, kind: Reaction) => {
    const on = post[kind].includes(user.id);
    // Shown at once, and put right if it didn't save.
    client.setQueryData<Post[]>(key, (all) => all?.map((p) => (p.id === post.id ? { ...p, [kind]: on ? p[kind].filter((u) => u !== user.id) : [...p[kind], user.id] } : p)));
    const { error } = on ? await db.from(TABLE[kind]).delete().eq("post_id", post.id).eq("user_id", user.id) : await db.from(TABLE[kind]).insert({ post_id: post.id, user_id: user.id });
    if (error) { sorry("That didn't save"); void refetch(); }
  };

  return (
    <section aria-labelledby="wall-title">
      <SectionHeading id="wall-title" title="Wall" hint={own ? "Messages from other players." : undefined} />
      {!own && <Compose label={`Write to ${profileDisplayName}`} button="Post" onSend={(message) => write("profile_wall_posts", { profile_user_id: profileUserId, poster_user_id: user.id, message })} />}
      {isPending ? <div className="mt-6 h-20 animate-pulse rounded-xl bg-card" role="status" aria-label="Loading messages" />
        : isError ? <p className="mt-6 text-muted-foreground">The messages didn't load. <button type="button" className="font-medium text-primary hover:underline" onClick={() => refetch()}>Try again</button></p>
        : !posts.length ? <p className="mt-6 text-muted-foreground">{own ? "Nobody has written here yet." : "Nobody has written here yet. Yours would be the first."}</p>
        : (
          <ul className="mt-6 divide-y divide-border border-y border-border">
            {posts.map((p) => (
              <li key={p.id} className="flex gap-3 py-5">
                <PlayerAvatar id={p.by} url={p.url} className="h-10 w-10 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 leading-snug"><ClickableUsername userId={p.by} displayName={p.name} /><time dateTime={p.at} className="text-sm text-muted-foreground">{ago(p.at)}</time></p>
                    {(own || p.by === user.id) && <ConfirmDelete what="message" className="-my-1.5" onDelete={() => remove("profile_wall_posts", p.id)} />}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed">{p.message}</p>
                  <div className="-ml-2 mt-1.5 flex items-center gap-1">
                    <ReactionButton icon={Heart} name="Like" count={p.likes.length} on={p.likes.includes(user.id)} onClick={() => react(p, "likes")} />
                    <ReactionButton icon={Bug} name="Send a spider" count={p.spiders.length} on={p.spiders.includes(user.id)} onClick={() => react(p, "spiders")} />
                    <button type="button" aria-expanded={replying === p.id} onClick={() => setReplying(replying === p.id ? null : p.id)} className="flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Reply className="h-4 w-4" />Reply</button>
                  </div>
                  {p.replies.length > 0 && (
                    <ul className="mt-3 space-y-4 border-l border-border pl-4">
                      {p.replies.map((r) => (
                        <li key={r.id} className="flex gap-2.5">
                          <PlayerAvatar id={r.by} url={r.url} className="h-7 w-7 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start gap-2"><p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 text-sm leading-snug"><ClickableUsername userId={r.by} displayName={r.name} /><time dateTime={r.at} className="text-muted-foreground">{ago(r.at)}</time></p>{(own || r.by === user.id) && <ConfirmDelete what="reply" className="-my-1.5" onDelete={() => remove("profile_wall_replies", r.id)} />}</div>
                            <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">{r.message}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {replying === p.id && <div className="mt-3"><Compose label={`Reply to ${p.name}`} button="Reply" autoFocus onCancel={() => setReplying(null)} onSend={async (message) => { const ok = await write("profile_wall_replies", { post_id: p.id, user_id: user.id, message }); if (ok) setReplying(null); return ok; }} /></div>}
                </div>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
