import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
import ClickableUsername from "@/components/ClickableUsername";
import ConfirmDelete from "@/components/ConfirmDelete";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useMyProfile } from "@/components/profile/useMyProfile";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/auth/AuthProvider";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ago } from "@/lib/dates";
import { mentionToken, mentionedIn, splitMentions } from "@/lib/mentions";
import { cn } from "@/lib/utils";

interface Message { id: string; user_id: string; message: string; created_at: string; name: string; url: string | null }
interface Person { id: string; name: string }
const KEY = ["league-chat"], MAX = 500, LATEST = 50;

async function loadChat(): Promise<Message[]> {
  const { data, error } = await supabase.from("global_chat_messages").select("id, user_id, message, created_at").order("created_at", { ascending: false }).limit(LATEST);
  if (error) throw error;
  const ids = [...new Set(data.map((m) => m.user_id))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids) : { data: [] };
  const by = new Map((people ?? []).map((p) => [p.id, p]));
  return data.reverse().map((m) => ({ ...m, name: by.get(m.user_id)?.display_name || "A player", url: by.get(m.user_id)?.avatar_url ?? null }));
}

/** Everyone in the league, in one conversation. */
export default function GlobalChat() {
  const { user } = useAuth();
  const { toast } = useToast();
  const client = useQueryClient();
  const { data: messages = [], isPending, isError, refetch, isFetching } = useQuery({ enabled: !!user, queryKey: KEY, queryFn: loadChat });
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const section = useRef<HTMLElement>(null), list = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const refresh = () => { void client.invalidateQueries({ queryKey: KEY }); };
    const channel = supabase.channel("global-chat").on("postgres_changes", { event: "*", schema: "public", table: "global_chat_messages" }, refresh).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [client]);

  // Stay on the newest message, unless they've scrolled up to read older ones.
  const atEnd = useRef(true);
  const newest = messages[messages.length - 1]?.id;
  useEffect(() => { if (list.current && atEnd.current) list.current.scrollTop = list.current.scrollHeight; }, [newest]);

  // Arriving from a notification about a mention.
  const asked = (useLocation().state as { show?: string } | null)?.show === "chat";
  useEffect(() => {
    if (!asked || isPending) return;
    const go = () => section.current?.scrollIntoView({ block: "center" });
    const again = [0, 500, 1300].map((ms) => window.setTimeout(go, ms)); // what's above may still be settling
    return () => again.forEach(window.clearTimeout);
  }, [asked, isPending]);

  // Tagging: typing @ and the start of a name offers players.
  const [query, setQuery] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const tagged = useRef(new Map<string, string>());
  const { data: found = [] } = useQuery({
    enabled: query !== null, queryKey: ["chat-people", query], staleTime: 60_000, placeholderData: (old) => old,
    queryFn: async (): Promise<Person[]> => {
      const { data } = await supabase.from("profiles").select("id, display_name").not("display_name", "is", null).neq("id", user!.id).ilike("display_name", `${query!.replace(/_/g, " ").replace(/[%\\]/g, "")}%`).order("display_name").limit(6);
      return (data ?? []).map((p) => ({ id: p.id, name: p.display_name! }));
    },
  });
  const offered = query === null ? [] : found;

  const write = (value: string, caret: number) => {
    setDraft(value);
    setQuery(value.slice(0, caret).match(/(?:^|\s)@([\p{L}\p{N}_]*)$/u)?.[1] ?? null);
    setAt(0);
  };
  const tag = (p: Person) => {
    const caret = box.current?.selectionStart ?? draft.length, token = mentionToken(p.name);
    const before = `${draft.slice(0, caret).replace(/@[\p{L}\p{N}_]*$/u, "")}@${token} `;
    tagged.current.set(token.toLowerCase(), p.id);
    setDraft((before + draft.slice(caret)).slice(0, MAX));
    setQuery(null);
    requestAnimationFrame(() => { box.current?.focus(); box.current?.setSelectionRange(before.length, before.length); });
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending || !user) return;
    setSending(true);
    const { data, error } = await supabase.from("global_chat_messages").insert({ user_id: user.id, message: text }).select("id").single();
    if (error) {
      setSending(false);
      toast({ title: "Your message didn't send", description: "It's still in the box. Check your connection and try again.", variant: "destructive" });
      return;
    }
    const ids = mentionedIn(text, tagged.current).filter((id) => id !== user.id);
    if (ids.length) await supabase.from("chat_mentions").insert(ids.map((id) => ({ message_id: data.id, mentioner_user_id: user.id, mentioned_user_id: id, message_preview: text.slice(0, 140) })));
    setDraft(""); tagged.current.clear(); atEnd.current = true;
    await client.invalidateQueries({ queryKey: KEY });
    setSending(false);
    box.current?.focus();
  };

  const remove = async (id: string) => {
    client.setQueryData<Message[]>(KEY, (old) => old?.filter((m) => m.id !== id));
    const { error } = await supabase.from("global_chat_messages").delete().eq("id", id);
    if (error) toast({ title: "That message wasn't deleted", description: "Check your connection and try again.", variant: "destructive" });
    void client.invalidateQueries({ queryKey: KEY });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (offered.length && ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "Escape") setQuery(null);
      else if (e.key === "Enter" || e.key === "Tab") tag(offered[at] ?? offered[0]);
      else setAt((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + offered.length) % offered.length);
    } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
  };

  const names = useMemo(() => new Map(messages.map((m) => [mentionToken(m.name).toLowerCase(), m.name])), [messages]);
  const me = mentionToken(useMyProfile().data?.profile.display_name ?? "").toLowerCase();
  const left = MAX - draft.length;
  if (!user) return null;

  return (
    <section ref={section} aria-labelledby="chat-title" className="flex min-w-0 flex-col">
      <SectionHeading id="chat-title" title="League chat" />
      <div ref={list} role="log" aria-label="Messages" tabIndex={0} onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48; }}
        className="max-h-80 min-h-36 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-0 lg:max-h-none lg:min-h-80 lg:flex-1">
        {isPending ? <div role="status" aria-label="Loading the chat" className="space-y-5 py-4">{[0, 1, 2].map((i) => <div key={i} className="flex animate-pulse gap-3"><span className="h-9 w-9 rounded-full bg-secondary" /><span className="flex-1 space-y-2 pt-1"><span className="block h-4 w-32 rounded bg-secondary" /><span className="block h-4 w-3/4 rounded bg-secondary" /></span></div>)}</div>
          : isError ? <div role="alert" className="grid h-full min-h-36 place-content-center justify-items-center gap-3 text-center text-sm"><p><span className="block font-semibold">The chat didn't load</span><span className="text-muted-foreground">Check your connection and try again.</span></p><Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>{isFetching && <Loader2 className="animate-spin" />}Try again</Button></div>
          : !messages.length ? <p className="grid h-full min-h-36 place-items-center text-center text-sm text-muted-foreground">Nobody has said anything yet. Say hello.</p>
          : (
            <ul className="divide-y divide-border">
              {messages.map((m) => (
                <li key={m.id} className="flex items-start gap-3 py-3.5">
                  <PlayerAvatar id={m.user_id} url={m.url} className="h-9 w-9" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 leading-tight"><ClickableUsername userId={m.user_id} displayName={m.name} className="font-semibold" /><time dateTime={m.created_at} className="text-sm text-muted-foreground">{ago(m.created_at)}</time></p>
                    <p className="mt-1 whitespace-pre-wrap break-words leading-snug">
                      {splitMentions(m.message, names).map((part, i) => part.token ? <span key={i} className={cn("font-medium text-primary", part.token === me && "rounded bg-primary/15 px-1")}>{part.text}</span> : part.text)}
                    </p>
                  </div>
                  {m.user_id === user.id && <ConfirmDelete what="message" onDelete={() => void remove(m.id)} className="-mr-2 -mt-0.5" />}
                </li>
              ))}
            </ul>
          )}
      </div>

      <form className="relative mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {offered.length > 0 && (
          <ul role="listbox" aria-label="Players to tag" className="absolute bottom-full left-0 z-20 mb-1.5 w-64 max-w-full overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-lg">
            {offered.map((p, i) => <li key={p.id} role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); tag(p); }} onMouseEnter={() => setAt(i)} className={cn("cursor-pointer truncate px-3.5 py-2.5 text-sm", i === at && "bg-accent")}>{p.name}</li>)}
          </ul>
        )}
        <Textarea ref={box} aria-label="Message the league" value={draft} maxLength={MAX} rows={2} onChange={(e) => write(e.target.value, e.target.selectionStart ?? e.target.value.length)} onKeyDown={onKeyDown} onBlur={() => setQuery(null)} placeholder="Say something. Type @ to tag a player." className="resize-none" />
        <Button type="submit" size="icon" disabled={sending || !draft.trim()} aria-label="Send">{sending ? <Loader2 className="animate-spin" /> : <Send />}</Button>
      </form>
      {left < 40 && <p className="mt-1.5 text-sm text-muted-foreground">{left} characters left</p>}
    </section>
  );
}
