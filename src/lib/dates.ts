/** "Dec 29", or "Dec 29, 2025" once it's a different year. */
export function catchDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

const PACIFIC = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
/** What a Pacific clock reads at this moment, as if it were UTC. */
export function pacific(at: number): Date {
  const p = Object.fromEntries(PACIFIC.formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
}
/** When this Cup week began: Monday at midnight, Pacific time. The server's "this week" ranking uses the same moment. */
export function weekStartIso(now = new Date()): string {
  const d = pacific(now.getTime());
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  // Midday that Monday settles whether it was daylight time.
  const noon = monday + 20 * 3_600_000;
  return new Date(monday - (pacific(noon).getTime() - noon)).toISOString();
}

/** "Just now", "5 minutes ago", "yesterday", "4 days ago", and the date after a week. */
export function ago(iso: string, now = new Date()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const mins = Math.floor((now.getTime() - t) / 60_000), hours = Math.floor(mins / 60);
  const some = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (mins < 1) return "just now";
  if (mins < 60) return some(mins, "minute");
  if (hours < 24) return some(hours, "hour");
  const days = Math.max(1, Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000));
  return days === 1 ? "yesterday" : days < 7 ? some(days, "day") : catchDate(iso, now);
}
