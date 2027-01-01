import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Section, Steps, Table } from "@/components/admin/parts";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { TOURNAMENT } from "@/lib/tournament";

export interface RelaunchData {
  on: boolean; began: string | null;
  emailed: number; refused: number; clicked: number; back: number; played: number; again: number; stuck: number; stuck_at_login: number; joined: number; stopped: number;
  days: { day: string; emailed: number; clicked: number; back: number; active: number; spiders: number }[];
  people: { id: string; name: string | null; last: string; days: number; spiders: number; spars: number }[] | null;
}

const PACIFIC = { timeZone: "America/Los_Angeles" } as const;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).replace(/ (\d+)$/, "\u00a0$1");

/** What the relaunch email did, minute by minute: who got it, who clicked, who came back, and who came back again. */
export default function RelaunchNumbers() {
  const [all, setAll] = useState(false);
  const { data: r, isPending, isError, refetch } = useQuery({
    queryKey: ["admin-relaunch"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_relaunch");
      if (error) throw error;
      return data as RelaunchData;
    },
    refetchInterval: 60_000,
  });
  const title = "The relaunch email";
  if (isPending) return <div role="status" aria-label="Loading the relaunch numbers" className="h-36 animate-pulse rounded-2xl bg-card" />;
  if (isError) return <Section title={title} hint="Who came back because of it."><div className="rounded-2xl bg-card p-5"><p className="text-sm">These numbers didn't load.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Try again</Button></div></Section>;
  if (!r.began) {
    const from = new Date(TOURNAMENT.RELAUNCH.FROM), waiting = from > new Date();
    return (
      <Section title={title} hint="Who came back because of it.">
        <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground">
          {!r.on ? "It's switched off on the Emails tab, so nothing will go out." : waiting ? `The first ones go out ${from.toLocaleDateString("en-US", { ...PACIFIC, weekday: "long", month: "long", day: "numeric" })}, a little after 6 pm Pacific. The numbers start here then.` : "None have gone out yet. They're sent in the evening, a little after 6, 7 and 8 pm Pacific."}
        </p>
      </Section>
    );
  }
  const of = { of: r.emailed, what: "of emailed" };
  const notes = [
    r.stuck > 0 && `${count(r.stuck, "browser", "browsers")} clicked the link without logging in${r.stuck_at_login ? `, and ${r.stuck_at_login} of those got as far as the log-in page` : ""}.`,
    r.joined > 0 && `${count(r.joined, "new account was", "new accounts were")} made from the link.`,
    r.stopped > 0 && `${count(r.stopped, "person", "people")} turned our emails off.`,
    r.refused > 0 && `${count(r.refused, "address was", "addresses were")} refused.`,
  ].filter(Boolean);
  const people = r.people ?? [], shown = all ? people : people.slice(0, 8);
  return (
    <Section title={title} hint="Who came back because of it. Updates every minute while this page is open. Clicks are counted by browser, so one person on a phone and a computer counts twice.">
      <Steps steps={[
        { label: "Emailed", n: r.emailed }, { label: "Clicked the link", n: r.clicked, ...of }, { label: "Logged in", n: r.back, ...of },
        { label: "Added a spider or sparred", n: r.played, ...of }, { label: "Came back another day", n: r.again, ...of },
      ]} />
      {notes.length > 0 && <p className="mt-4 max-w-[70ch] text-sm">{notes.join(" ")}</p>}
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2 lg:gap-8">
        <Table head={["Day", "Emailed", "Clicked", "Logged in", "Spiders"]} rows={r.days.map((x) => [dayName(x.day), x.emailed, x.clicked, x.active, x.spiders])} empty="No days yet." />
        <div>
          <Table head={["Who came back", "Days", "Spiders", "Spars"]} rows={shown.map((p) => [<Link key={p.id} to={`/collection/${p.id}`} className="font-medium hover:text-primary hover:underline">{p.name ?? "A player"}</Link>, p.days, p.spiders, p.spars])} empty="Nobody yet." />
          {people.length > shown.length && <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)}>Show all {people.length}</Button>}
        </div>
      </div>
    </Section>
  );
}
