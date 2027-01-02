import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Camera, Check, Loader2, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import LoadFailed from "@/components/LoadFailed";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useRoom } from "@/hooks/useRoom";
import { useCountdown, type MySpider, type useThisWeek } from "@/hooks/useThisWeek";
import { lockWords } from "@/lib/cupTime";
import { smallPhoto } from "@/lib/smallPhoto";
import { TOURNAMENT, logEvent, weekLabel, type Participant } from "@/lib/tournament";
import { whosIn } from "@/lib/whosIn";
import { useAuth } from "@/auth/AuthProvider";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";
import { cn } from "@/lib/utils";
import ShareButton from "@/components/share/ShareButton";
import SmallPhoto from "@/components/visual/SmallPhoto";
import SpeciesName from "@/components/visual/SpeciesName";
import { isRecentTournament } from "@/lib/homeTournament.js";
import stage from "@/assets/arena-ice-1000.webp";

const FRAME = "overflow-hidden rounded-2xl bg-card md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";
const PHOTO = "relative aspect-[16/11] bg-secondary md:aspect-auto md:min-h-[27rem]";

/** The player's leading spider from last time, so its photo is already up while the rest loads. Dropped when the week ends. */
const leadKey = (userId: string) => `this-week-lead:${userId}`;
function lastLead(userId?: string): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(leadKey(userId!)) ?? "null");
    return saved && Date.parse(saved.until) > Date.now() ? saved.url : null;
  } catch { return null; }
}

/** Fades in once it has loaded, and is simply there if the browser already has it. */
function LeadPhoto({ src, alt = "", className }: { src: string; alt?: string; className?: string }) {
  const img = useRef<HTMLImageElement>(null);
  const [shown, setShown] = useState<string | null>(null);
  useLayoutEffect(() => { if (img.current?.complete) setShown(src); }, [src]);
  // The small copy is there almost at once, and the full photo fades in over it.
  return <><img src={smallPhoto(src)} alt="" aria-hidden onError={(e) => { e.currentTarget.hidden = true; }} className={cn("absolute inset-0 h-full w-full object-cover", smallPhoto(src) === src && "hidden", className)} /><img ref={img} src={src} alt={alt} fetchPriority="high" onLoad={() => setShown(src)} className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none", shown !== src && "opacity-0", className)} /></>;
}

/** Holds the card's shape until the player's own week is known. No stock spider here: it would only be swapped out. */
function Loading({ photo, room }: { photo: string | null; room?: number }) {
  return (
    <section role="status" aria-label="Loading this week" className={FRAME} style={{ minHeight: room }}>
      <div className={PHOTO}>{photo && <LeadPhoto src={photo} />}</div>
      <div className="flex flex-col gap-6 p-5 sm:p-7 lg:p-9" aria-hidden>
        <div className="space-y-3">{["h-4 w-40", "h-9 w-72 max-w-full", "h-4 w-full max-w-md"].map((c) => <div key={c} className={cn("animate-pulse rounded bg-secondary", c)} />)}</div>
        <div className="h-20 w-60 animate-pulse rounded bg-secondary sm:h-24" />
        <div className="mt-6 grid grid-cols-3 gap-3 md:grid-cols-[repeat(3,minmax(0,8rem))]">{[0, 1, 2].map((i) => <div key={i} className="aspect-square animate-pulse rounded-lg bg-secondary" />)}</div>
        <div className="mt-12 h-12 w-full animate-pulse rounded-lg bg-secondary sm:w-48" />
        <div className="h-10" />
      </div>
    </section>
  );
}

function Countdown({ locksAt }: { locksAt: string }) {
  const c = useCountdown(locksAt);
  if (!c) return null;
  // Seconds only matter on the last day.
  const days: [number, string] = [c.d, c.d === 1 ? "day" : "days"], hours: [number, string] = [c.h, c.h === 1 ? "hr" : "hrs"];
  const parts: [number, string][] = c.d > 0 ? [days, hours, [c.m, "min"]] : [hours, [c.m, "min"], [c.s, "sec"]];
  return (
    <div role="timer" aria-label={`${c.d} days, ${c.h} hours and ${c.m} minutes until entries lock`} className="flex items-end gap-5 max-[359px]:gap-3">
      {parts.map(([n, unit]) => (
        <span key={unit.replace(/s$/, "")} className="flex items-baseline gap-1.5">
          <span className="font-score text-5xl font-bold leading-none max-[359px]:text-4xl sm:text-6xl">{n}</span>
          <span className="text-sm text-muted-foreground">{unit}</span>
        </span>
      ))}
    </div>
  );
}

const AT = `${Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}%`;

/** Everyone who would be in the Cup if it locked now. */
function useField(weekId: string | undefined, revision: string) {
  return useQuery({
    enabled: !!weekId,
    queryKey: ["cup-field", weekId, revision],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("weekly-tournament", { body: { action: "preview_bracket", week_id: weekId } });
      if (error || data?.error) throw new Error("Couldn't load the field");
      return data as { participants: Participant[]; closed?: boolean };
    },
    refetchInterval: 60_000,
    retry: 1,
  });
}

/** Who else is in, as a short strip that leads to the bracket. */
function Field({ weekId, data, failed }: { weekId: string; data: { participants: Participant[] } | undefined; failed: boolean }) {
  const list = data?.participants ?? [];
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {list.length > 0 && (
        <div className="flex -space-x-2" aria-hidden>
          {list.slice(0, 5).map((p) => p.image_url && <SmallPhoto key={p.id} src={p.image_url} alt="" className="h-9 w-9 rounded-full border-2 border-card object-cover" />)}
        </div>
      )}
      <span className="text-muted-foreground">
        {!data ? (failed ? "We couldn't check who's in." : "Checking who's in…") : list.length === 0 ? "Nobody has entered yet. Be the first." : list.length === 1 ? "One spider is in. The Cup needs at least two." : whosIn(list)}
      </span>
      <Link to={`/week/${weekId}`} className="font-medium text-primary hover:underline">See the bracket</Link>
    </div>
  );
}

function PickTile({ s, selected, onClick }: { s: MySpider; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={cn("flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors", selected ? "border-primary bg-primary/10" : "border-border hover:bg-accent")}>
      <SmallPhoto src={s.image_url} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" loading="lazy" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{s.nickname}</span>
        <SpeciesName species={s.species} scientific={false} className="block truncate text-sm" />
      </span>
      <span className="font-score text-xl font-bold">{s.power_score}</span>
      <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border", selected ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{selected && <Check className="h-4 w-4" />}</span>
    </button>
  );
}

/** Top of Home: am I in this week's Cup, with which spiders, and how long is left. */
export default function ThisWeekCard({ tw, onRetry }: { tw: ReturnType<typeof useThisWeek>; /** Loads everything on the page again. */ onRetry: () => unknown }) {
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const [swapOpen, setSwapOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { ref, room } = useRoom<HTMLDivElement>("this-week");
  const max = TOURNAMENT.MAX_ENTRIES_PER_USER;

  const lockPassed = tw.week ? new Date(tw.week.locks_at).getTime() <= Date.now() : false;
  const locked = (!tw.week && !!tw.lockedWeek) || lockPassed;
  const week = tw.week ?? tw.lockedWeek;
  const entries = locked && tw.lockedEntries.length ? tw.lockedEntries : (tw.entryIds.map((id) => tw.fresh.find((s) => s.id === id)).filter(Boolean) as MySpider[]);
  const field = useField(week?.id, tw.entryIds.join(","));
  // With no catch this week, one of their older spiders goes in for them. The server picks it, so wait for its answer.
  const stand = entries.length || isDemo ? undefined : locked ? tw.lockedOlder : field.data?.participants.find((p) => p.is_veteran && p.owner_id === user?.id);
  const asking = !entries.length && !locked && !isDemo && tw.totalSpiders > 0 && !!week && field.isPending;
  const lead = entries[0];
  const open = max - entries.length;
  const leadUrl = lead?.image_url ?? stand?.image_url, until = week?.locks_at;
  useEffect(() => {
    if (!tw.ready || asking || !user) return;
    try {
      if (leadUrl && until) localStorage.setItem(leadKey(user.id), JSON.stringify({ url: leadUrl, until }));
      else localStorage.removeItem(leadKey(user.id));
    } catch { /* Only a head start; the photo still loads without it. */ }
  }, [tw.ready, asking, user, leadUrl, until]);

  if (tw.failed) return <LoadFailed what="Your week" onRetry={onRetry} />;
  if (!tw.ready || asking) return <Loading photo={lastLead(user?.id)} room={room} />;

  const locks = lockWords(week?.locks_at);
  const title = locked ? "Lineups are locked" : lead ? (isDemo ? "Your demo lineup" : "You're in this week's Cup") : stand ? `${stand.name} is in for you` : tw.totalSpiders === 0 ? "Catch your first spider" : "Catch a spider to get in";
  const body = locked
    ? `Results come out shortly after ${locks.time} on ${locks.day}.`
    : isDemo
      ? "Photograph a real spider to see what it is and spar with it. To get one into Sunday's Cup, create an account."
    : lead
      ? open > 0 ? `One spider is enough. You can add ${open} more before entries lock.` : "Your lineup is full. You can still swap spiders until entries lock."
      : stand ? `You haven't caught a spider this week, so an older one goes in at ${AT} strength. Catch a new one and it takes the spot at full strength.`
      : "Photograph a real spider this week and it enters Sunday's Cup on its own. One is enough, three is the most.";

  const saveEntries = async () => {
    setSaving(true);
    const { data, error } = await supabase.rpc("set_my_week_entries" as any, { p_spider_ids: draft });
    setSaving(false);
    const res = data as any;
    if (error || !res?.ok) { toast({ title: "Your lineup didn't save", description: res?.error ?? "Check your connection and try again.", variant: "destructive" }); return; }
    logEvent("entry_changed", { count: draft.length, kind: "fresh" }, tw.week?.id);
    const accountType = isDemo ? "demo" : "real";
    const weekType = tw.week?.is_test ? "test" : "real";
    window.__lovableEvents?.track?.("project.lineup_saved", { account_type: accountType, entry_count: draft.length, week_type: weekType });
    if (draft.length > 0) window.__lovableEvents?.track?.("project.cup_entered", { account_type: accountType, entry_count: draft.length, entry_mode: "explicit", week_type: weekType });
    toast({ title: "Lineup saved", description: `${draft.length} spider${draft.length === 1 ? " is" : "s are"} entered.` });
    setSwapOpen(false);
    tw.reload();
  };

  return (
    <div ref={ref} className="space-y-3">
      {(tw.unwatched || tw.lastPublished?.no_cup_reason) && tw.lastPublished && (
        <Link to={`/week/${tw.lastPublished.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-accent">
          <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", tw.lastPublished.no_cup_reason ? "bg-secondary" : "bg-primary text-primary-foreground")}><Play className="ml-0.5 h-4 w-4" fill="currentColor" /></span>
          <span className="min-w-0 text-sm">
            <span className="block font-semibold">{tw.lastPublished.no_cup_reason ? "There was no Cup last week" : isRecentTournament(tw.lastPublished) ? "A new champion has been crowned" : "Last week's results are in"}</span>
            <span className="block text-muted-foreground">{tw.lastPublished.no_cup_reason ? "Not enough spiders were entered." : "Watch the rounds play out and see who won."}</span>
          </span>
        </Link>
      )}

      <section aria-labelledby="cup-title" className={FRAME}>
        <div className={PHOTO}>
          <LeadPhoto src={leadUrl ?? stage} alt={lead ? `${lead.nickname}, your strongest spider this week` : ""} className={leadUrl ? undefined : "object-[88%_50%]"} />
        </div>
        <div className="flex flex-col gap-6 p-5 sm:p-7 lg:p-9">
          <div>
            {week && <p className="text-sm text-muted-foreground">Spider Cup, {weekLabel(week).replace(/^W/, "w")}</p>}
            <h1 id="cup-title" className="font-display mt-1 text-[1.75rem] font-extrabold leading-[1.1] sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-[52ch] leading-relaxed text-muted-foreground">{body}</p>
          </div>

          {!locked && tw.week && (
            <div>
              <Countdown locksAt={tw.week.locks_at} />
              <p className="mt-2 text-sm text-muted-foreground">until entries lock, {locks.when}</p>
            </div>
          )}

          <div>
            <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
              <h2 className="font-semibold">Your lineup</h2>
              {tw.fresh.length > 1 && tw.week && !lockPassed && <button type="button" onClick={() => { setDraft(tw.entryIds); setSwapOpen(true); }} className="rounded-md px-1 py-2 text-sm font-medium text-primary hover:underline">Change lineup</button>}
            </div>
            <ul className="grid grid-cols-3 gap-3 md:grid-cols-[repeat(3,minmax(0,8rem))]">
              {entries.map((s) => (
                <li key={s.id} className="min-w-0">
                  <Link to={`/spiders/${s.id}`} className="group block">
                    <SmallPhoto src={s.image_url} alt="" className="aspect-square w-full rounded-lg object-cover" />
                    <span className="mt-2 block truncate text-sm font-semibold group-hover:underline">{s.nickname}</span>
                    <span className="text-sm text-muted-foreground"><span className="font-score text-base font-semibold text-foreground">{s.power_score}</span> Power</span>
                  </Link>
                </li>
              ))}
              {stand && (
                <li className="min-w-0">
                  <Link to={`/spiders/${stand.id}`} className="group block">
                    <SmallPhoto src={stand.image_url ?? ""} alt="" className="aspect-square w-full rounded-lg object-cover" />
                    <span className="mt-2 block truncate text-sm font-semibold group-hover:underline">{stand.name}</span>
                    <span className="text-sm text-muted-foreground"><span className="font-score text-base font-semibold text-foreground">{stand.power}</span> Power, at {AT}</span>
                  </Link>
                </li>
              )}
              {!locked && Array.from({ length: stand ? 2 : open }, (_, i) => (
                <li key={`open-${i}`}>
                  <Link to="/upload" aria-label="Upload a spider for this open spot" className="grid aspect-square place-items-center rounded-lg border-2 border-dashed border-input text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                    <Plus className="h-6 w-6" />
                  </Link>
                  <span className="mt-2 block text-sm text-muted-foreground">Open spot</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto space-y-4">
            <div className="flex flex-col gap-3 empty:hidden sm:flex-row sm:flex-wrap">
              {!locked && <Button asChild size="lg"><Link to="/upload"><Camera /> Upload a spider</Link></Button>}
              {!locked && !lead && <Button asChild size="lg" variant="outline"><Link to="/upload#where">Where to find one</Link></Button>}
              <CreateAccountButton from="this_week" size="lg" variant="outline" />
              {week && lead && <ShareButton size="lg" label="Share lineup" moment={{ kind: "lineup", spiders: entries, cupId: week.id, locksAt: week.locks_at, locked }} />}
            </div>
            {week && <Field weekId={week.id} data={field.data} failed={field.isError} />}
          </div>
        </div>
      </section>

      <Dialog open={swapOpen} onOpenChange={setSwapOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose your lineup</DialogTitle>
            <DialogDescription>Pick up to {max} of the spiders you caught this week. You can change this until {locks.when}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {tw.fresh.map((s) => (
              <PickTile key={s.id} s={s} selected={draft.includes(s.id)} onClick={() => setDraft((d) => d.includes(s.id) ? d.filter((x) => x !== s.id) : d.length >= max ? d : [...d, s.id])} />
            ))}
          </div>
          {draft.length >= max && tw.fresh.length > max && <p className="text-sm text-muted-foreground">That's {max}. Take one out to add another.</p>}
          <Button size="lg" className="w-full" disabled={saving || draft.length === 0} onClick={saveEntries}>{saving && <Loader2 className="animate-spin" />}Save lineup</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
