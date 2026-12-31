import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { GitBranch, RefreshCw, Trophy, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { roundLabels, TOURNAMENT, type Participant } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import SectionHeading from "@/components/ui/section-heading";

/** Older spiders fight at a share of their strength, so this week's catches keep the edge. */
const AT = `${Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}%`;

interface Preview {
  week: { id: string; locks_at: string; status: string } | null;
  participants: Participant[];
  slots: (Participant | null)[];
  size: number;
  closed?: boolean;
}

function Fighter({ spider, mine }: { spider: Participant | null; mine?: string }) {
  if (!spider) return <div className="flex h-16 items-center px-3 text-sm text-muted-foreground">Bye, moves on</div>;
  const own = spider.owner_id === mine;
  return (
    <Link to={spider.spider_id ? `/spiders/${spider.spider_id}` : "/collection"} className={cn("flex h-16 min-w-0 items-center gap-3 px-3 transition-colors hover:bg-accent", own && "bg-primary/10")}>
      <span className="font-score w-5 shrink-0 text-center text-base font-semibold text-muted-foreground">{spider.seed}</span>
      {spider.image_url && <img src={spider.image_url} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{spider.name}</span>
        <span className={cn("block truncate text-sm", own ? "text-primary" : "text-muted-foreground")}>{own ? "Yours" : spider.owner_name}{spider.is_veteran && `, at ${AT}`}</span>
      </span>
      <span className="font-score text-lg font-bold">{spider.power}</span>
    </Link>
  );
}

export default function LiveBracketPreview({ weekId, myUserId, revision = "", preset, title, showCatchCta = true, compact = false }: { weekId?: string; myUserId?: string; revision?: string; preset?: Preview; title?: string; showCatchCta?: boolean; compact?: boolean }) {
  const q = useQuery({
    enabled: !preset,
    queryKey: ["live-global-bracket", weekId, revision],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("weekly-tournament", { body: { action: "preview_bracket", ...(weekId ? { week_id: weekId } : {}) } });
      if (error || data?.error) throw new Error(data?.error ?? error?.message ?? "Couldn't load bracket");
      return data as Preview;
    },
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
  const data = preset ?? q.data;
  const error = preset ? null : q.error;
  const isPending = preset ? false : q.isPending;
  const isFetching = q.isFetching;
  const refetch = q.refetch;
  const isPod = !!title;
  const labels = roundLabels(data?.size ?? 0);

  if (compact) {
    return (
      <section aria-labelledby="field-title">
        <SectionHeading
          id="field-title"
          title={title ?? "This week's field"}
          hint={isPending ? "Checking who's in…" : error ? "The field didn't load." : data?.closed ? "Entries have locked. Results come out Sunday evening." : !data?.week ? "Next week opens shortly." : data.participants.length === 0 ? "Nobody has entered yet." : data.participants.length === 1 ? "One spider is in. The Cup needs at least two." : `${data.participants.length} spiders are in so far.`}
          action={error ? <Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button> : data?.week ? <Button asChild variant="outline" size="sm"><Link to={`/week/${data.week.id}`}>See the bracket</Link></Button> : undefined}
        />
        {!!data?.participants?.length && (
          <div className="grid gap-3 sm:grid-cols-3">
            {data.participants.slice(0, 3).map((s, idx) => <div key={s.id} className="overflow-hidden rounded-xl bg-card"><Fighter spider={{ ...s, seed: s.seed ?? idx + 1 }} mine={myUserId} /></div>)}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="min-w-0 space-y-3" aria-label={title ?? "Spider Cup bracket"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display min-w-0 text-xl font-bold sm:text-2xl">{title ?? "Bracket so far"}</h2>
        {!preset && <Button variant="ghost" size="icon" aria-label="Refresh bracket" title="Refresh bracket" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>}
      </div>
      {isPending ? <p role="status" className="text-sm text-muted-foreground">Loading the field…</p> : error ? (
        <div className="space-y-2"><p role="alert" className="text-sm text-destructive">Couldn't load this week's bracket.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>
      ) : data?.closed ? (
        <div className="space-y-2"><p className="text-sm text-muted-foreground">The field has locked. Sunday's competition is underway.</p><Button asChild variant="outline"><Link to={`/week/${data.week?.id}`}>View this week's tournament</Link></Button></div>
      ) : !data?.week ? <p className="text-sm text-muted-foreground">Next week's field opens shortly.</p> : (
        <>
          <p className="text-sm text-muted-foreground">{data.participants.length} {data.participants.length === 1 ? "spider is" : "spiders are"} in. Seeds and matchups can still change until Sunday at 5 pm Pacific.</p>
          {data.size === 0 ? (
            <div className="space-y-3 py-3">
              <p className="text-sm font-semibold">{data.participants.length === 1 ? "One spider is waiting for a rival." : "The field is open. Who will be first?"}</p>
              <p className="text-sm text-muted-foreground">The Cup needs at least two spiders to run.</p>
              {data.participants.map((s) => <Fighter key={s.id} spider={{ ...s, seed: 1 }} mine={myUserId} />)}
              {showCatchCta && <Button asChild variant="outline"><Link to="/upload"><Camera className="mr-2 h-4 w-4" />Upload a spider</Link></Button>}
            </div>
          ) : (
            <div className="max-h-[min(520px,65dvh)] w-full overflow-auto overscroll-x-contain pb-3" tabIndex={0} aria-label="Provisional tournament rounds">
              <div className="flex min-w-max gap-5">
                {labels.map((label, r) => (
                  <div key={label} className="flex w-64 shrink-0 flex-col">
                    <h3 className="sticky top-0 z-10 bg-background py-2 text-sm font-semibold">{label}</h3>
                    <div className="flex flex-1 flex-col justify-around gap-4">
                      {Array.from({ length: data.size / 2 ** (r + 1) }, (_, slot) => (
                        <div key={slot} className="relative rounded-xl border border-border bg-card divide-y divide-border after:absolute after:-right-5 after:top-1/2 after:w-5 after:border-t after:border-border">
                          {r === 0 ? <><Fighter spider={data.slots[slot * 2]} mine={myUserId} /><Fighter spider={data.slots[slot * 2 + 1]} mine={myUserId} /></> : (
                            <><div className="flex h-16 items-center px-3 text-sm text-muted-foreground">Winner of match {slot * 2 + 1}</div><div className="flex h-16 items-center px-3 text-sm text-muted-foreground">Winner of match {slot * 2 + 2}</div></>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="flex w-40 shrink-0 flex-col"><h3 className="py-2 text-sm font-semibold">Champion</h3><div className="flex flex-1 flex-col justify-center items-center gap-2"><Trophy className="h-10 w-10 text-muted-foreground" aria-hidden /><span className="text-sm font-semibold text-muted-foreground">Decided Sunday</span></div></div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}