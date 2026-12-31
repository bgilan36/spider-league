/**
 * What's new in Spider League, in players' words. The Sunday email lists the ones dated in the week just gone, in this order, up to `SHOWN`.
 * Add one whenever a change ships that a player would notice. Leave out fixes nobody saw.
 */
export interface Update { date: string; title: string; text: string }
export const SHOWN = 4;

export const UPDATES: Update[] = [
  { date: "2026-12-30", title: "Sparring on weekdays", text: "Pick an opponent and time your attacks. A win makes your spider a little stronger before Sunday." },
  { date: "2026-12-30", title: "Cup matches you can replay", text: "Open any match to see each roll, and why one spider beat the other." },
  { date: "2026-12-30", title: "Everyone gets a spider in the Cup", text: "Didn't find a new one this week? If you've played, one of your older spiders goes in at 85% strength." },
  { date: "2026-12-30", title: "A whole new look", text: "New logo, new pages, and a field guide of the spiders you can find." },
];

const day = (at: Date | string) => new Date(at).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
/** The updates dated from the Monday a week starts to the Sunday it ends, Pacific time. */
export function updatesFor(week: { starts_at: string }, all: Update[] = UPDATES): Update[] {
  const from = day(week.starts_at), to = day(new Date(new Date(week.starts_at).getTime() + 6.5 * 86400000));
  return all.filter((u) => u.date >= from && u.date <= to).slice(0, SHOWN);
}
