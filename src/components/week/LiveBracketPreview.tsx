import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Camera, Trophy } from "lucide-react";
import LoadFailed from "@/components/LoadFailed";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import BracketRounds, { Waiting } from "@/components/week/BracketRounds";
import { supabase } from "@/integrations/supabase/client";
import { lockWords } from "@/lib/cupTime";
import { roundLabels, TOURNAMENT, type Participant } from "@/lib/tournament";
import { standIns, whosIn } from "@/lib/whosIn";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { cn } from "@/lib/utils";

/** Older spiders fight at a share of their strength, so this week's catches keep the edge. */
const AT = `${Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}%`;

interface Preview {
  week: { id: string; locks_at: string; status: string } | null;
  participants: Participant[];
  slots: (Participant | null)[];
  size: number;
  closed?: boolean;
}

function Fighter({ spider, mine, className }: { spider: Participant | null; mine?: string; className?: string }) {
  if (!spider) return <span className={cn("flex h-16 items-center px-3 text-sm text-muted-foreground", className)}>Bye, moves on</span>;
  const own = !!mine && spider.owner_id === mine;
  return (
    <Link to={spider.spider_id ? `/spiders/${spider.spider_id}` : "/collection"} className={cn("flex h-16 min-w-0 items-center gap-3 px-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", own && "bg-primary/10", className)}>
      <span className="font-score w-5 shrink-0 text-center text-base font-semibold text-muted-foreground">{spider.seed}</span>
      {spider.image_url && <SmallPhoto src={spider.image_url} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{spider.name}</span>
        <span className={cn("block truncate text-sm", own ? "text-primary" : "text-muted-foreground")}>{own ? "Yours" : spider.owner_name}{spider.is_veteran && `, at ${AT}`}</span>
      </span>
      <span className="font-score text-lg font-bold">{spider.power}</span>
    </Link>
  );
}

const count = (field: Participant[]) => (field.length === 1 ? "One spider is in. The Cup needs at least two." : whosIn(field));

/** This week's Cup as it would look if entries locked now. It keeps itself up to date. */
export default function LiveBracketPreview({ weekId, myUserId, title, compact = false }: { weekId?: string; myUserId?: string; title?: string; compact?: boolean }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["live-global-bracket", weekId], retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("weekly-tournament", { body: { action: "preview_bracket", ...(weekId ? { week_id: weekId } : {}) } });
      if (error || data?.error) throw new Error(data?.error ?? error?.message ?? "Couldn't load bracket");
      return data as Preview;
    },
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
  const n = data?.participants.length ?? 0;

  if (compact) {
    return (
      <section aria-labelledby="field-title">
        <SectionHeading
          id="field-title"
          title={title ?? "This week's field"}
          hint={isPending ? " " : isError ? "The list didn't load." : data?.closed ? "Entries have locked. Results come out Sunday evening." : !data?.week ? "Next week opens shortly." : n === 0 ? "Nobody has entered yet." : `${count(data.participants)}${n > 3 ? " These are the three strongest." : ""}`}
          action={isError ? <Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button> : data?.week ? <Button asChild variant="outline" size="sm"><Link to={`/week/${data.week.id}`}>See the bracket</Link></Button> : undefined}
        />
        {isPending ? <div className="grid gap-3 sm:grid-cols-3" role="status" aria-label="Loading who's in">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-card" />)}</div> : n > 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {data!.participants.slice(0, 3).map((s, i) => <div key={s.id} className="overflow-hidden rounded-xl bg-card"><Fighter spider={{ ...s, seed: s.seed ?? i + 1 }} mine={myUserId} /></div>)}
          </div>
        )}
      </section>
    );
  }

  if (isPending) return <div role="status" aria-label="Loading the bracket" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-card" />)}</div>;
  if (isError || !data) return <LoadFailed what="This week's bracket" onRetry={refetch} />;
  if (data.closed) return <p className="text-muted-foreground">Entries have locked. Results come out shortly after {lockWords().time} on {lockWords().day}.</p>;
  if (!data.week) return <p className="text-muted-foreground">Next week opens shortly.</p>;

  const upload = <Button asChild variant="outline"><Link to="/upload"><Camera />Upload a spider</Link></Button>;
  if (data.size === 0) {
    return (
      <section aria-label="Spider Cup bracket" className="space-y-5">
        <p className="text-muted-foreground">{n === 1 ? "One spider is waiting for a rival. The Cup needs at least two." : "Nobody has entered yet, so the first spot is open. The Cup needs at least two spiders."}</p>
        {data.participants.map((s) => <div key={s.id} className="max-w-sm overflow-hidden rounded-xl bg-card"><Fighter spider={{ ...s, seed: 1 }} mine={myUserId} /></div>)}
        {upload}
      </section>
    );
  }

  const box = "block overflow-hidden rounded-xl border border-border";
  const rounds = roundLabels(data.size).map((label, r) => ({
    number: r + 1, label,
    matches: Array.from({ length: data.size / 2 ** (r + 1) }, (_, slot) => r === 0
      ? <div className={cn(box, "bg-card")}><Fighter spider={data.slots[slot * 2]} mine={myUserId} className="border-b border-border" /><Fighter spider={data.slots[slot * 2 + 1]} mine={myUserId} /></div>
      : <div className={box}><Waiting slot={slot} /></div>),
  }));
  return (
    <section aria-label="Spider Cup bracket">
      <h2 className="font-display text-xl font-bold sm:text-2xl">Bracket so far</h2>
      <p className="mb-6 mt-1 max-w-2xl text-sm text-muted-foreground">{[whosIn(data.participants), standIns(data.participants, AT), "Matchups can still change until entries lock."].filter(Boolean).join(" ")}</p>
      <BracketRounds rounds={rounds} current={1} picked={1} tail={<div className="flex w-40 shrink-0 flex-col"><h3 className="mb-3 text-sm font-semibold">Champion</h3><div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground"><Trophy className="h-10 w-10" aria-hidden /><span className="text-sm">Decided Sunday</span></div></div>} />
      <p className="mt-4 text-sm text-muted-foreground sm:hidden">The winners meet again, round by round, until one is left.</p>
    </section>
  );
}
