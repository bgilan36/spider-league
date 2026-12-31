import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import WeekBars from "@/components/admin/WeekBars";
import { Button } from "@/components/ui/button";
import Segmented from "@/components/ui/segmented";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface Share { n: number; of: number }
interface Week { week: string; joined: number; active: number; returning: number; spiders: number; sparrers: number; visitors: number; cup_spiders: number; cup_players: number }
interface Cohort { month: string; size: number; spider7: number | null; w1: number | null; w4: number | null; m2: number | null; m3: number | null }
export interface GrowthData {
  made_at: string; visits_since: string | null; players: number;
  active: { now: number; before: number }; joined: { now: number; before: number };
  kept: Share; kept_before: Share; started: Share; started_before: Share;
  weeks: Week[]; cohorts: Cohort[] | null;
  steps: { visitors: number; joined: number; spider: number; came_back: number; second_week: number };
  features: { what: string; players: number; times: number; players_before: number }[] | null;
  sources: { source: string; visitors: number; joined: number; spider: number }[] | null;
  pages: { path: string; visitors: number; views: number }[] | null;
  identify: { tries: number; answered: number; seconds: number | null };
  events: { event: string; times: number; people: number; times_before: number }[] | null;
  people: { id: string; name: string | null; joined: string; last: string; weeks: number; spiders: number; spars: number }[] | null;
}

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const month = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" });
const EVENTS: Record<string, string> = { page_view: "Page viewed", signed_up: "Joined", demo_started: "Demo started", app_visit: "Daily visit, logged in", email_visit: "Came from an email", identify_page_try: "Tried it from the identify page", photo_chosen: "Photo chosen", identified: "Spider identified", identify_failed: "Identification failed", spider_uploaded: "Spider added", species_opened: "Species opened", entry_changed: "Lineup changed", results_viewed: "Cup watched", share_clicked: "Shared" };

function Section({ title, hint, children, className }: { title: string; hint: string; children: ReactNode; className?: string }) {
  return <section className={className}><h2 className="font-display text-xl font-bold">{title}</h2><p className="mb-4 mt-1 max-w-[70ch] text-sm text-muted-foreground">{hint}</p>{children}</section>;
}

function Tile({ label, value, sub, now, before }: { label: string; value: string; sub: string; now: number; before: number | null }) {
  const change = before === null ? null : now - before;
  return (
    <div className="rounded-2xl bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-score mt-2 text-4xl font-bold leading-none">{value}</p>
      <p className="mt-2.5 text-sm">{change === null ? <span className="text-muted-foreground">Nothing to compare with yet</span> : <><span className="font-semibold">{change === 0 ? "No change" : `${change > 0 ? "Up" : "Down"} from ${before}${value.endsWith("%") ? "%" : ""}`}</span></>}</p>
      <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-2xl bg-card">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-muted-foreground">{head.map((h, i) => <th key={h} scope="col" className={cn("whitespace-nowrap px-4 py-3 font-medium", i ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, k) => <tr key={k} className="border-b border-border last:border-0">{r.map((c, i) => <td key={i} className={cn("px-4 py-2.5", i ? "whitespace-nowrap text-right tabular-nums" : "min-w-40 break-words")}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Growth, engagement and retention, from what players really did. */
export default function Growth() {
  const [weeks, setWeeks] = useState<"12" | "26" | "52">("26");
  const [team, setTeam] = useState(false);
  const [view, setView] = useState<"charts" | "table">("charts");
  const { data: d, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-growth", weeks, team],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_growth", { p_weeks: Number(weeks), p_team: team });
      if (error) throw error;
      return data as GrowthData;
    },
    placeholderData: (old) => old,
  });
  const names = useMemo(() => d?.weeks.map((w) => w.week) ?? [], [d]);

  if (isPending) return <div role="status" aria-label="Loading the numbers" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-card" />)}</div>;
  if (isError || !d) return <div className="rounded-2xl bg-card p-6"><p>The numbers didn't load.</p><Button variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button></div>;

  const series = (k: keyof Week) => d.weeks.map((w) => Number(w[k]));
  const steps: [string, number, string][] = [
    ...(d.steps.visitors ? [["Visited the site", d.steps.visitors, ""] as [string, number, string]] : []),
    ["Joined", d.steps.joined, "of visitors"], ["Added a first spider", d.steps.spider, "of those who joined"], ["Came back after their first week", d.steps.came_back, "of those who joined"], ["Added spiders in two or more weeks", d.steps.second_week, "of those who joined"],
  ];
  const most = Math.max(1, ...steps.map((s) => s[1])), cell = (n: number | null, of: number) => (n === null ? <span className="text-muted-foreground">too soon</span> : <span title={`${n} of ${of}`} className="inline-block min-w-14 rounded-md px-2 py-1" style={{ background: `hsl(var(--primary) / ${(pct(n, of) / 100) * 0.55})` }}>{pct(n, of)}%</span>);

  const save = () => {
    const keys: (keyof Week)[] = ["week", "visitors", "joined", "active", "returning", "spiders", "sparrers", "cup_spiders", "cup_players"];
    const csv = [keys.join(","), ...d.weeks.map((w) => keys.map((k) => w[k]).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "spider-league-weeks.csv" }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="How far back" value={weeks} onChange={setWeeks} options={[{ value: "12", label: "12 weeks" }, { value: "26", label: "26 weeks" }, { value: "52", label: "A year" }]} />
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={team} onChange={(e) => setTeam(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" /> Include my own activity</label>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={save}><Download /> Weekly numbers</Button>
          <Button variant="outline" size="icon" aria-label="Refresh" onClick={() => refetch()} disabled={isFetching}><RefreshCw className={cn(isFetching && "animate-spin")} /></Button>
        </div>
      </div>

      <Section title="The last four weeks" hint={`Compared with the four weeks before. ${d.players} real players in all. Demo accounts are never counted.`}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Active players" value={String(d.active.now)} now={d.active.now} before={d.active.before} sub="did anything at all" />
          <Tile label="New players" value={String(d.joined.now)} now={d.joined.now} before={d.joined.before} sub="made an account" />
          <Tile label="Got started" value={`${pct(d.started.n, d.started.of)}%`} now={pct(d.started.n, d.started.of)} before={d.started_before.of ? pct(d.started_before.n, d.started_before.of) : null} sub={`${d.started.n} of ${d.started.of} who joined in the last 90 days added a spider in their first week`} />
          <Tile label="Stayed" value={`${pct(d.kept.n, d.kept.of)}%`} now={pct(d.kept.n, d.kept.of)} before={d.kept_before.of ? pct(d.kept_before.n, d.kept_before.of) : null} sub={`${d.kept.n} of ${d.kept.of} players active the month before came back`} />
        </div>
      </Section>

      <Section title="Week by week" hint="Is it growing? Weeks run Monday to Sunday, Pacific time.">
        <Segmented label="Show weeks as" value={view} onChange={setView} options={[{ value: "charts", label: "Charts" }, { value: "table", label: "Table" }]} className="mb-4" />
        {view === "charts" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <WeekBars title="Active players" hint="Did anything on the site" weeks={names} values={series("active")} note={(i) => `${d.weeks[i].returning} from earlier weeks`} />
            <WeekBars title="New players" hint="Made an account" weeks={names} values={series("joined")} />
            <WeekBars title="Spiders added" hint="Real photos, starters left out" weeks={names} values={series("spiders")} />
            <WeekBars title="Spiders in the Cup" hint="The size of Sunday's field" weeks={names} values={series("cup_spiders")} note={(i) => `${d.weeks[i].cup_players} players`} />
            <WeekBars title="Players who sparred" hint="Weekday matches" weeks={names} values={series("sparrers")} />
            <WeekBars title="Visitors" hint={d.visits_since ? `Counted since ${date(d.visits_since)}` : "Counting starts with the next visit"} weeks={names} values={series("visitors")} />
          </div>
        ) : <Table head={["Week of", "Visitors", "New", "Active", "Returning", "Spiders", "Sparred", "In the Cup"]} rows={[...d.weeks].reverse().map((w) => [date(`${w.week}T12:00:00`), w.visitors, w.joined, w.active, w.returning, w.spiders, w.sparrers, w.cup_spiders])} empty="No weeks yet." />}
      </Section>

      <Section title="From first visit to regular" hint="Where do people drop out? Everyone from the last 90 days.">
        <ol className="space-y-3 rounded-2xl bg-card p-5">
          {steps.map(([label, n, of], i) => {
            const base = of === "of visitors" ? d.steps.visitors : d.steps.joined;
            return (
              <li key={label} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[15rem_1fr_9rem]">
                <span className="text-sm">{label}</span>
                <span className="h-5 rounded-r-[4px] bg-primary" style={{ width: `${(n / most) * 100}%`, minWidth: n ? 3 : 0 }} />
                <span className="text-sm sm:text-right"><b className="font-score text-lg">{n}</b>{i > 0 && base > 0 && of && <span className="text-muted-foreground"> {pct(n, base)}% {of === "of visitors" ? "of visitors" : "of joined"}</span>}</span>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section title="Do they come back?" hint="Players grouped by the month they joined, and the share who did something in each later stretch. Visits were counted from October 2026. Before that, only actions such as adding a spider or battling show up.">
        <Table head={["Joined", "Players", "Added a spider in week 1", "Back on days 2 to 7", "Weeks 2 to 4", "Weeks 5 to 8", "Weeks 9 to 12"]} empty="Nobody has joined yet."
          rows={(d.cohorts ?? []).map((c) => [month(c.month), c.size, cell(c.spider7, c.size), cell(c.w1, c.size), cell(c.w4, c.size), cell(c.m2, c.size), cell(c.m3, c.size)])} />
      </Section>

      <div className="grid gap-12 lg:grid-cols-2 lg:gap-8">
        <Section title="What players do" hint="Which features earn their place? The last four weeks.">
          <Table head={["Feature", "Players", "Before", "Times"]} rows={(d.features ?? []).map((f) => [f.what, f.players, f.players_before, f.times])} empty="Nothing in the last eight weeks." />
        </Section>
        <Section title="Where they come from" hint="Which channels bring players who stay? The last 90 days.">
          <Table head={["Source", "Visitors", "Joined", "Added a spider"]} rows={(d.sources ?? []).map((s) => [s.source, s.visitors, s.joined, s.spider])} empty="Sources show up here once new visits are counted." />
        </Section>
        <Section title="Pages people look at" hint="What brings them in and what they read. The last four weeks.">
          <Table head={["Page", "Visitors", "Views"]} rows={(d.pages ?? []).map((p) => [p.path, p.visitors, p.views])} empty="Pages show up here once new visits are counted." />
        </Section>
        <Section title="Everything we count" hint={d.identify.tries ? `Identification answered ${d.identify.answered} of ${d.identify.tries} photos${d.identify.seconds !== null ? `, usually in ${Math.round(d.identify.seconds)} seconds` : ""}. The last four weeks.` : "Each kind of event, over the last four weeks."}>
          <Table head={["Event", "Times", "Before", "People"]} rows={(d.events ?? []).map((e) => [EVENTS[e.event] ?? e.event, e.times, e.times_before, e.people])} empty="No events yet." />
        </Section>
      </div>

      <Section title="Players" hint="The 40 seen most recently. Worth a message when a regular goes quiet.">
        <Table head={["Player", "Last active", "Joined", "Weeks active", "Spiders", "Spars"]} rows={(d.people ?? []).map((p) => [<Link key={p.id} to={`/collection/${p.id}`} className="font-medium hover:text-primary hover:underline">{p.name ?? "A player"}</Link>, date(p.last), date(p.joined), p.weeks, p.spiders, p.spars])} empty="No players yet." />
      </Section>
    </div>
  );
}
