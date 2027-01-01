import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { cupResult } from "../_shared/cup-award.ts";
import { STARTER_IMAGE_PATTERN, TOURNAMENT } from "../_shared/tournament-config.ts";
import { finishDepth, localParts, openWeekFor, type Participant } from "../_shared/tournament-engine.ts";
import { commonKind, withIdentified } from "../_shared/identified.ts";
import { factFor } from "../_shared/spider-facts.ts";
import { updatesFor } from "../_shared/updates.ts";
import { relaunchEmail, weeklyEmail, type Footer, type Mail } from "./email-templates.ts";
import { log } from "./pipeline.ts";

type DB = SupabaseClient<any, "public", any>;
type Kind = "weekly_results" | "relaunch";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
/** Emails take about a second each, and one run has to finish well inside the server's time limit. */
const BATCH = 60;

export function emailConfigured() {
  return !!Deno.env.get("LOVABLE_API_KEY") && !!Deno.env.get("RESEND_API_KEY");
}

/** `theirs` means this one address was refused. Anything else is our side or Resend's, so sending should stop and try again later. */
class SendError extends Error { constructor(message: string, readonly theirs: boolean) { super(message); } }

async function sendEmail(to: string, mail: Mail, unsubUrl: string) {
  const res = await fetch(`${GATEWAY_URL}/emails`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
      "X-Connection-Api-Key": Deno.env.get("RESEND_API_KEY")!,
    },
    body: JSON.stringify({
      from: TOURNAMENT.EMAIL_FROM, reply_to: TOURNAMENT.EMAIL_REPLY_TO, to: [to], ...mail,
      headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
  });
  if (!res.ok) throw new SendError(`Resend [${res.status}]: ${(await res.text()).slice(0, 400)}`, res.status === 400 || res.status === 422);
}

/** What stopping turns off: the relaunch is a one-off, so there it means everything. */
const stops = (kind: Kind) => kind === "relaunch" ? "all" : kind;
/** For the mail app's own Unsubscribe button, which needs an address that answers without opening a page. */
const unsubLink = (token: string, kind: Kind) => `${Deno.env.get("SUPABASE_URL")}/functions/v1/weekly-tournament?action=unsubscribe&token=${token}&kind=${stops(kind)}`;
/** For people: a page on our own site, so nobody has to trust an address they don't know. */
const stopLink = (token: string, kind: Kind) => `${TOURNAMENT.SITE_URL}/email?stop=${stops(kind)}&t=${token}`;
const footerFor = (token: string, kind: Kind, address: string): Footer => kind === "relaunch"
  ? { why: "You're getting this one because you have a Spider League account.", stop: stopLink(token, kind), stopLabel: "Stop all email", address }
  : { why: "One email a week, because you play Spider League.", stop: stopLink(token, kind), stopLabel: "Stop the Sunday email", address };

interface Switches { weekly_email: boolean; relaunch_email: boolean; new_spider_email: boolean; postal_address: string }
export async function switches(db: DB): Promise<Switches> {
  const { data, error } = await db.from("site_alerts").select("weekly_email, relaunch_email, new_spider_email, postal_address").eq("id", 1).maybeSingle();
  if (error) throw error;
  return { weekly_email: false, relaunch_email: false, new_spider_email: false, ...data, postal_address: (data?.postal_address ?? "").trim() };
}

interface User { id: string; email?: string; last_sign_in_at?: string; created_at: string; app_metadata?: { providers?: string[] } }
async function allUsers(db: DB) {
  const users: any[] = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return users as User[];
}

const SETTINGS = "id, email_communications_enabled, weekly_results_email, unsubscribe_token";
async function settingsFor(db: DB, ids: string[]) {
  const map = new Map<string, any>();
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200);
    const { data, error } = await db.from("profile_settings").select(SETTINGS).in("id", part);
    if (error) throw error;
    for (const r of data ?? []) map.set(r.id, r);
    const missing = part.filter((id) => !map.has(id));
    if (!missing.length) continue;
    const { data: added } = await db.from("profile_settings").upsert(missing.map((id) => ({ id })), { onConflict: "id" }).select(SETTINGS);
    for (const r of added ?? []) map.set(r.id, r);
  }
  return map;
}
/** Anyone who has switched email off, all of it or the weekly one, gets nothing from us. */
const wants = (s: any) => !!s?.unsubscribe_token && s.email_communications_enabled !== false && s.weekly_results_email !== false;

const longDay = (d: Date | string) => new Date(d).toLocaleDateString("en-US", { timeZone: TOURNAMENT.TIMEZONE, weekday: "long", month: "long", day: "numeric" });
const nextCupDay = (now = new Date()) => longDay(openWeekFor(now).locksAt);
const plainName = (n: string) => n.replace(/\s+unverified$/i, "");

/** Null when no Cup ran, because "nothing happened" isn't worth an email. */
async function weekFacts(db: DB, week: any) {
  const { data: brackets } = await db.from("brackets").select("id, type, week_id, size, participants, champion_participant_id").eq("week_id", week.id).eq("type", "global");
  const cup = (brackets ?? [])[0];
  if (!cup?.champion_participant_id) return null;
  const { data } = await db.from("matches").select("round_number, slot, spider_a_id, spider_b_id, winner_id, is_upset, commentary").eq("bracket_id", cup.id).order("round_number");
  const known = await withIdentified(db, [cup], (data ?? []) as any[]);
  return { cup: known.brackets[0], matches: known.matches };
}

export async function buildWeeklyEmail(db: DB, week: any, userId: string, token: string, address: string, facts?: Awaited<ReturnType<typeof weekFacts>>): Promise<Mail | null> {
  const found = facts ?? await weekFacts(db, week);
  if (!found) return null;
  const { cup, matches } = found, field = cup.participants as Participant[];
  const champ = field.find((x) => x.id === cup.champion_participant_id);
  if (!champ) return null;
  // A test week has no recorded winner, so its email is drawn as the real one would be.
  const verified = week.is_test ? !champ.is_wild : cupResult(week, cup)?.winnerParticipantId === champ.id;
  const final = matches.find((m) => m.round_number === Math.log2(cup.size));
  const depth = finishDepth(matches.map((m) => ({ round_number: m.round_number, slot: m.slot, a: m.spider_a_id, b: m.spider_b_id, winner: m.winner_id, is_upset: m.is_upset, rounds: [], score: [0, 0], commentary: "" })));
  const mine = field.filter((x) => x.owner_id === userId && x.id !== champ.id && !x.is_veteran).map((x) => {
    const left = Math.max(2, cup.size / Math.pow(2, depth.get(x.id) ?? 0));
    const lost = left > 2 ? matches.find((m) => m.winner_id !== x.id && (m.spider_a_id === x.id || m.spider_b_id === x.id) && m.spider_b_id) : null;
    return { name: plainName(x.name), left, note: (lost?.commentary as string | undefined) ?? null, power: x.power };
  }).sort((a, b) => a.left - b.left || b.power - a.power);
  const { count } = await db.from("spiders").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("is_approved", true).not("image_url", "like", STARTER_IMAGE_PATTERN);
  return weeklyEmail({
    weekId: week.id, entered: field.length, finalNote: final?.commentary ?? null, mine, hasSpider: !!count, nextCup: nextCupDay(), updates: updatesFor(week), fact: factFor(week),
    champion: { name: verified ? plainName(champ.name) : champ.name, kind: commonKind(champ.species), owner: champ.owner_name, image_url: champ.image_url, mine: verified && champ.owner_id === userId, verified },
  }, footerFor(token, "weekly_results", address));
}

/** How someone joined, so the page the email opens can offer the right way back in. */
const joinedWith = (u?: User) => { const p = u?.app_metadata?.providers ?? []; return p.includes("google") ? "google" : p.includes("email") ? "email" : undefined; };
const buildRelaunchEmail = (token: string, address: string, user?: User) => relaunchEmail({ nextCup: nextCupDay(), joined: joinedWith(user) }, footerFor(token, "relaunch", address));

/** Players who signed up, signed in, uploaded or used the app since the cutoff. Demo accounts are excluded. */
export async function activeUserIds(db: DB, users: Awaited<ReturnType<typeof allUsers>>, now = new Date()): Promise<string[]> {
  const cutoff = new Date(now.getTime() - TOURNAMENT.RESULTS_ACTIVE_DAYS * 86400000).toISOString();
  const active = new Set(users.filter((u) => (u.last_sign_in_at ?? "") >= cutoff || u.created_at >= cutoff).map((u) => u.id));
  const collect = async (table: string, col: string) => {
    for (let from = 0; from < 100000; from += 1000) {
      let q = db.from(table).select(col).gte("created_at", cutoff).not(col, "is", null);
      if (table === "spiders") q = q.not("image_url", "like", STARTER_IMAGE_PATTERN);
      const { data, error } = await q.order("created_at").range(from, from + 999);
      if (error) throw error;
      for (const r of (data ?? []) as any[]) active.add(r[col]);
      if (!data || data.length < 1000) break;
    }
  };
  await collect("spiders", "owner_id");
  await collect("app_events", "user_id");
  return realPlayers(db, [...active]);
}
async function realPlayers(db: DB, ids: string[]) {
  const real = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("profiles").select("id").eq("is_demo", false).in("id", ids.slice(i, i + 200));
    if (error) throw error;
    for (const r of data ?? []) real.add((r as any).id);
  }
  return ids.filter((id) => real.has(id));
}

/** Everyone who tried it and hasn't been around lately, those with a spider first, then whoever was here last. Leaves out Sunday's players, whether or not that email is on. */
export async function relaunchAudience(db: DB, users: Awaited<ReturnType<typeof allUsers>>, now = new Date()) {
  const owners = new Set<string>();
  for (let from = 0; from < 100000; from += 1000) {
    const { data, error } = await db.from("spiders").select("owner_id").eq("is_approved", true).not("image_url", "like", STARTER_IMAGE_PATTERN).order("id").range(from, from + 999);
    if (error) throw error;
    for (const s of (data ?? []) as any[]) owners.add(s.owner_id);
    if (!data || data.length < 1000) break;
  }
  const { data: weekly, error } = await db.from("email_log").select("user_id").eq("kind", "weekly_results").eq("status", "sent").gte("created_at", new Date(now.getTime() - 5 * 86400000).toISOString());
  if (error) throw error;
  const had = new Set([...(weekly ?? []).map((r: any) => r.user_id), ...await activeUserIds(db, users, now)]);
  const order = users.filter((u) => u.email && !had.has(u.id))
    .sort((a, b) => Number(owners.has(b.id)) - Number(owners.has(a.id)) || (b.last_sign_in_at ?? b.created_at).localeCompare(a.last_sign_in_at ?? a.created_at));
  return realPlayers(db, order.map((u) => u.id));
}

/** How many more we can send right now without Resend turning us away, counting the alerts sent to the owner. */
export async function roomToday(db: DB, now = new Date()) {
  const since = new Date(now.getTime() - 86400000).toISOString();
  const { count: sent } = await db.from("email_log").select("id", { count: "exact", head: true }).in("status", ["sent", "sending"]).gte("created_at", since);
  const { count: spiders } = await db.from("spiders").select("id", { count: "exact", head: true }).not("image_url", "like", STARTER_IMAGE_PATTERN).gte("created_at", since);
  return Math.max(0, TOURNAMENT.EMAIL_DAILY_LIMIT - (sent ?? 0) - (spiders ?? 0));
}

async function sendBatch(db: DB, weekId: string, kind: Kind, candidates: string[], users: Awaited<ReturnType<typeof allUsers>>, build: (uid: string, token: string) => Promise<Mail | null>) {
  const { data: logged } = await db.from("email_log").select("user_id").eq("week_id", weekId).eq("kind", kind);
  const done = new Set((logged ?? []).map((r: any) => r.user_id));
  const settings = await settingsFor(db, candidates.filter((id) => !done.has(id)));
  const address = new Map(users.map((u) => [u.id, u.email]));
  const waiting = candidates.filter((id) => !done.has(id) && wants(settings.get(id)) && address.get(id) && !address.get(id)!.startsWith("demo+"));
  const now = waiting.slice(0, Math.min(BATCH, await roomToday(db)));
  let sent = 0, failed = 0, stopped: string | null = null;
  for (const uid of now) {
    // Claim the unique slot first, so nobody can get the same email twice.
    const { data: slot, error: claimErr } = await db.from("email_log").insert({ user_id: uid, week_id: weekId, kind, status: "sending" }).select("id").single();
    if (claimErr || !slot) { if (claimErr?.code === "23505") continue; stopped = claimErr?.message ?? "Not allowed"; break; }
    const token = settings.get(uid).unsubscribe_token;
    try {
      const mail = await build(uid, token);
      if (!mail) throw new SendError("Nothing to send", true);
      await sendEmail(address.get(uid)!, mail, unsubLink(token, kind));
      await db.from("email_log").update({ status: "sent", subject: mail.subject }).eq("id", slot.id);
      sent++;
    } catch (e) {
      const why = String((e as Error).message ?? e).slice(0, 500);
      if (!(e instanceof SendError && e.theirs)) { // Give the slot back and try them again next hour.
        await db.from("email_log").delete().eq("id", slot.id);
        stopped = why; break;
      }
      failed++;
      await db.from("email_log").update({ status: "failed", error: why }).eq("id", slot.id);
    }
    await new Promise((r) => setTimeout(r, 550)); // stay under Resend's rate limit
  }
  if (now.length || stopped) await log(db, weekId, `email_${kind}`, stopped ? "stopped" : failed ? "partial" : "ok", { sent, failed, stopped, waiting: waiting.length - sent - failed });
  return { sent, failed, stopped, waiting: waiting.length - sent - failed };
}

/** The weekly email, for a week whose Cup has just finished. */
export async function sendWeekly(db: DB, week: any) {
  if (new Date(week.locks_at) < new Date(TOURNAMENT.RESULTS_EMAIL_FROM)) return { off: true };
  const on = await switches(db);
  if (!on.weekly_email || !on.postal_address || !emailConfigured()) return { off: true };
  const facts = await weekFacts(db, week);
  if (!facts) return { off: true };
  const users = await allUsers(db);
  return sendBatch(db, week.id, "weekly_results", await activeUserIds(db, users), users, (uid, token) => buildWeeklyEmail(db, week, uid, token, on.postal_address, facts));
}

/** The relaunch email: evenings only, from its start date, a day's allowance at a time. */
export async function sendRelaunch(db: DB, now = new Date()) {
  const { ID, FROM, HOURS } = TOURNAMENT.RELAUNCH, hour = localParts(now).h;
  if (now < new Date(FROM) || hour < HOURS[0] || hour >= HOURS[1]) return { off: true };
  const on = await switches(db);
  if (!on.relaunch_email || !on.postal_address || !emailConfigured()) return { off: true };
  // Sunday's players come first: they get the weekly email instead of this one, so wait until those are out.
  if (on.weekly_email) {
    const { data: due } = await db.from("game_weeks").select("id").eq("is_test", false).neq("status", "published").lte("locks_at", now.toISOString()).limit(1);
    if (due?.length) return { waitingForTheCup: true };
  }
  const users = await allUsers(db);
  return sendBatch(db, ID, "relaunch", await relaunchAudience(db, users, now), users, (uid, token) => Promise.resolve(buildRelaunchEmail(token, on.postal_address, users.find((u) => u.id === uid))));
}

// ---------- For the admin page ----------
export interface Sample { which: "weekly" | "relaunch" }
const NO_ADDRESS = "[your mailing address]";

export async function sample(db: DB, { which }: Sample, userId: string): Promise<{ mail: Mail; token: string }> {
  const token = (await settingsFor(db, [userId])).get(userId)?.unsubscribe_token;
  const address = (await switches(db)).postal_address || NO_ADDRESS;
  if (which !== "weekly") return { token, mail: buildRelaunchEmail(token, address, (await db.auth.admin.getUserById(userId)).data?.user) };
  const { data: week } = await db.from("game_weeks").select("*").eq("status", "published").is("no_cup_reason", null).order("published_at", { ascending: false }).limit(1).maybeSingle();
  const mail = week ? await buildWeeklyEmail(db, week, userId, token, address) : null;
  if (!mail) throw new Error("No Cup has finished yet, so there's nothing to show.");
  return { token, mail };
}

/** One exact copy to the admin's own address, subject and all, so their inbox sorts it as it would the real one. Leaves no mark in email_log. */
export async function sendTest(db: DB, what: Sample, userId: string) {
  if (!emailConfigured()) throw new Error("Resend isn't connected.");
  const { data } = await db.auth.admin.getUserById(userId);
  const to = data?.user?.email;
  if (!to) throw new Error("Your account has no email address.");
  const { mail, token } = await sample(db, what, userId);
  await sendEmail(to, mail, unsubLink(token, what.which === "weekly" ? "weekly_results" : "relaunch"));
  return { to, subject: mail.subject };
}

/** Who each email would go to and how far the relaunch has got. */
export async function emailStatus(db: DB) {
  const users = await allUsers(db), on = await switches(db), { ID, FROM } = TOURNAMENT.RELAUNCH;
  const [active, everyone] = [await activeUserIds(db, users), await realPlayers(db, users.filter((u) => u.email && !u.email.startsWith("demo+")).map((u) => u.id))];
  const settings = await settingsFor(db, everyone);
  const canGet = new Set(everyone.filter((id) => wants(settings.get(id))));
  const weekly = active.filter((id) => canGet.has(id)).length;
  const { data: rows } = await db.from("email_log").select("user_id, status").eq("week_id", ID).eq("kind", "relaunch");
  // Counted from who is still waiting: people who come back or turn email off leave the group, but they did get theirs.
  const handled = new Set((rows ?? []).map((r: any) => r.user_id)), around = new Set(active), left = [...canGet].filter((id) => !around.has(id) && !handled.has(id)).length;
  const count = (s: string) => (rows ?? []).filter((r: any) => r.status === s).length;
  const { data: last } = await db.from("tournament_pipeline_log").select("created_at, week_id, step, status, detail").like("step", "email_%").order("created_at", { ascending: false }).limit(1).maybeSingle();
  return {
    ...on, weekly_audience: weekly, relaunch_audience: handled.size + left, relaunch_left: left, relaunch_sent: count("sent"), relaunch_failed: count("failed"),
    weekly_starts: TOURNAMENT.RESULTS_EMAIL_FROM, starts: FROM, daily: TOURNAMENT.EMAIL_DAILY_LIMIT, room: await roomToday(db), next_cup: nextCupDay(), last_stop: last?.status === "stopped" ? last : null,
  };
}
