import { TOURNAMENT } from "../../supabase/functions/_shared/tournament-config.ts";
import { pacific, weekStartIso } from "./dates.ts";

const HOUR = 3_600_000;
const clock = (d: Date, timeZone?: string) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone }).replace(":00", "").replace(/\s/g, " ").toLowerCase();
const dayName = (d: Date, timeZone?: string) => d.toLocaleDateString("en-US", { weekday: "long", timeZone });

/** The next moment entries lock: Sunday at 5 pm, Pacific time. */
export function nextLock(now = new Date()): Date {
  const lockOf = (from: Date) => {
    const guess = new Date(weekStartIso(from)).getTime() + (6 * 24 + TOURNAMENT.LOCK_HOUR) * HOUR;
    return new Date(guess + (TOURNAMENT.LOCK_HOUR - pacific(guess).getUTCHours()) * HOUR); // the clocks may change that morning
  };
  const lock = lockOf(now);
  return lock > now ? lock : lockOf(new Date(lock.getTime() + 48 * HOUR));
}

/** When entries lock, on the clock of whoever is looking: "Sunday at 8 pm your time", or "Sunday at 5 pm Pacific" on the West Coast. */
export function lockWords(at: string | Date = nextLock(), zone?: string): { day: string; time: string; when: string } {
  const d = new Date(at), day = dayName(d, zone), hour = clock(d, zone);
  const time = day === dayName(d, TOURNAMENT.TIMEZONE) && hour === clock(d, TOURNAMENT.TIMEZONE) ? `${hour} Pacific` : `${hour} your time`;
  return { day, time, when: `${day} at ${time}` };
}
