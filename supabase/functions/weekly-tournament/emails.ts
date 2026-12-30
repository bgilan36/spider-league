import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { STARTER_IMAGE_PATTERN, TOURNAMENT } from "../_shared/tournament-config.ts";
import { finishDepth, type Participant } from "../_shared/tournament-engine.ts";
import { log } from "./pipeline.ts";

type DB = SupabaseClient<any, "public", any>;
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const BATCH = 80;

export function emailConfigured() {
  return !!Deno.env.get("LOVABLE_API_KEY") && !!Deno.env.get("RESEND_API_KEY");
}

async function sendEmail(to: string, subject: string, html: string, unsubUrl: string) {
  const res = await fetch(`${GATEWAY_URL}/emails`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
      "X-Connection-Api-Key": Deno.env.get("RESEND_API_KEY")!,
    },
    body: JSON.stringify({
      from: TOURNAMENT.EMAIL_FROM, reply_to: TOURNAMENT.EMAIL_REPLY_TO, to: [to], subject, html,
      headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
  });
  if (!res.ok) throw new Error(`Resend [${res.status}]: ${await res.text()}`);
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const utm = (path: string, campaign: string) => `${TOURNAMENT.SITE_URL}${path}${path.includes("?") ? "&" : "?"}utm_source=email&utm_medium=email&utm_campaign=${campaign}`;

function unsubLink(token: string, kind: string) {
  const base = `${Deno.env.get("SUPABASE_URL")}/functions/v1/weekly-tournament?action=unsubscribe&token=${token}&kind=${kind}`;
  return base;
}

// ---------- Look and feel ----------
// Light body for the widest support (mail apps recolour dark emails unpredictably), Ink brand bar, one Deep Ice action.
const INK = "#081523", SOFT = "#52646f", LINE = "#dfe7ea", ACTION = "#006680", PAGE = "#edf2f3";
const FONT = "Archivo,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LOGO = `${TOURNAMENT.SITE_URL}/brand/spider-league/app/icon-192.png`;
export const LOCKS = "Sunday at 5 pm Pacific";

function shell(preheader: string, body: string, footer: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>Spider League</title></head>
<body style="margin:0;padding:0;background:${PAGE};font-family:${FONT};color:${INK};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${INK};padding:14px 24px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:8px"><img src="${LOGO}" width="40" height="40" alt="" style="display:block"></td><td style="font-size:16px;font-weight:700;color:#ffffff">Spider League</td></tr></table></td></tr>
${body}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:20px 28px;font-size:13px;line-height:20px;color:${SOFT}">${footer}</td></tr></table>
</td></tr></table></body></html>`;
}
const row = (html: string, pad = "0 28px") => `<tr><td style="padding:${pad}">${html}</td></tr>`;
const h1 = (t: string) => `<h1 style="margin:0;font-size:28px;line-height:34px;font-weight:800;letter-spacing:-0.3px;color:${INK}">${esc(t)}</h1>`;
const p = (html: string, top = 12) => `<p style="margin:${top}px 0 0;font-size:16px;line-height:25px;color:${INK}">${html}</p>`;
const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:10px;background:${ACTION}"><a href="${esc(href)}" style="display:inline-block;padding:14px 26px;font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none">${esc(label)}</a></td></tr></table>`;
const wide = (src: string, alt: string) => `<img src="${esc(src)}" width="560" alt="${esc(alt)}" style="display:block;width:100%;height:auto;border:0">`;
const square = (src: string | null, alt: string, width: number) => src
  ? `<img src="${esc(src)}" width="${width}" alt="${esc(alt)}" style="display:block;width:100%;height:auto;border:0;border-radius:12px">`
  : `<div style="border-radius:12px;background:${PAGE};padding:50% 0"></div>`;
const textLink = (href: string, label: string) => `<a href="${esc(href)}" style="color:${ACTION};font-weight:700;text-decoration:none">${esc(label)}</a>`;
const listNames = (names: string[]) => names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
const footerFor = (token: string, kind: "weekly_results" | "friday_nudge") => {
  const a = `color:${SOFT};text-decoration:underline`;
  return `You're getting this because you play Spider League. <a href="${esc(unsubLink(token, kind))}" style="${a}">${kind === "weekly_results" ? "Stop Sunday results" : "Stop Friday reminders"}</a> or <a href="${esc(unsubLink(token, "all"))}" style="${a}">stop all email</a>.`;
};

async function emailsFor(db: DB, ids: string[]) {
  const want = new Set(ids);
  const map = new Map<string, string>();
  for (let page = 1; page < 50 && map.size < want.size; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (want.has(u.id) && u.email) map.set(u.id, u.email);
    if (data.users.length < 1000) break;
  }
  return map;
}

async function settingsFor(db: DB, ids: string[]) {
  if (!ids.length) return new Map<string, any>();
  const { data } = await db.from("profile_settings").select("id, email_communications_enabled, weekly_results_email, friday_reminder_email, unsubscribe_token").in("id", ids);
  const have = new Set((data ?? []).map((r: any) => r.id));
  const missing = ids.filter((i) => !have.has(i));
  let extra: any[] = [];
  if (missing.length) {
    const { data: ins } = await db.from("profile_settings").upsert(missing.map((id) => ({ id })), { onConflict: "id" })
      .select("id, email_communications_enabled, weekly_results_email, friday_reminder_email, unsubscribe_token");
    extra = ins ?? [];
  }
  return new Map([...(data ?? []), ...extra].map((r: any) => [r.id, r]));
}

/** "the final", "the semifinals"... for a round with `n` spiders left in it. */
export function stageName(n: number): string {
  return n <= 2 ? "the final" : n === 4 ? "the semifinals" : n === 8 ? "the quarterfinals" : `the round of ${n}`;
}

/**
 * Sunday results for one player. Leads with their own spider, then the final as a matchup.
 * Never says who won the Cup: that is what the button is for.
 * Returns null when no Cup ran, because "nothing happened" isn't worth an email.
 */
export async function buildResultsEmail(db: DB, week: any, userId: string, token: string) {
  const { data: brackets } = await db.from("brackets").select("id, type, size, participants, champion_participant_id").eq("week_id", week.id).eq("type", "global");
  const cup = (brackets ?? [])[0];
  if (!cup) return null;
  const { data: rows } = await db.from("matches").select("id, round_number, slot, spider_a_id, spider_b_id, winner_id, is_upset, commentary").eq("bracket_id", cup.id).order("round_number");
  const matches = rows ?? [];
  const field = cup.participants as Participant[];
  const byId = new Map(field.map((x) => [x.id, x]));
  const last = Math.log2(cup.size);
  const final = matches.find((m: any) => m.round_number === last);
  const [fa, fb] = [byId.get(final?.spider_a_id), byId.get(final?.spider_b_id)];
  const campaign = `weekly_results_${week.id}`;
  const watch = utm(`/week/${week.id}`, campaign);

  const depth = finishDepth(matches.map((m: any) => ({ round_number: m.round_number, slot: m.slot, a: m.spider_a_id, b: m.spider_b_id, winner: m.winner_id, is_upset: m.is_upset, rounds: [], score: [0, 0], commentary: "" })));
  const mine = field.filter((x) => x.owner_id === userId).map((x) => {
    const left = Math.max(2, cup.size / Math.pow(2, depth.get(x.id) ?? 0));
    const lost = left > 2 ? matches.find((m: any) => m.winner_id !== x.id && (m.spider_a_id === x.id || m.spider_b_id === x.id) && m.spider_b_id) : null;
    return { x, left, note: lost?.commentary as string | undefined };
  }).sort((a, b) => a.left - b.left || b.x.power - a.x.power);

  const best = mine[0];
  const finalists = [fa, fb].filter(Boolean) as Participant[];
  const matchup = finalists.length === 2
    ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${finalists.map((f, i) => `<td width="50%" valign="top" style="padding-${i ? "left" : "right"}:8px">${square(f.image_url, f.name, 244)}<div style="padding-top:10px;font-size:16px;line-height:22px;font-weight:700">${esc(f.name)}</div>${f.owner_name ? `<div style="font-size:14px;line-height:20px;color:${SOFT}">${f.owner_id === userId ? "Yours" : esc(f.owner_name)}</div>` : ""}</td>`).join("")}</tr></table>`, "24px 28px 0")
    : "";
  const others = mine.slice(1);
  const otherLine = others.length ? p(others.map((o) => `${o.x.name === best.x.name ? "Your other " : ""}<b>${esc(o.x.name)}</b> ${o.left <= 2 ? "made" : "went out in"} ${stageName(o.left)}.`).join(" ")) : "";
  const names = finalists.map((f) => f.name);

  let subject: string, preheader: string, top: string;
  if (best && best.left <= 2) {
    const both = mine.filter((m) => m.left <= 2).length === 2;
    subject = both ? "Both of your spiders made the final" : `${best.x.name} made the final`;
    preheader = both ? "One of them is the champion. Watch to see which." : "Watch the match to see if it won the Cup.";
    top = row(h1(subject), "28px 28px 0") + row(p(both ? "All that's left is to find out which one took the Cup." : `Your spider is one of the last two out of ${field.length}. We'll let you see for yourself how it ended.`) + (both ? "" : otherLine));
  } else if (best) {
    subject = `How ${best.x.name} did in the Cup`;
    preheader = `Out in ${stageName(best.left)}. The final is ready to watch.`;
    top = row(h1(`${best.x.name} went out in ${stageName(best.left)}`), "28px 28px 0") + row(p(best.note ? esc(best.note) : "A tough draw this time.") + otherLine + (names.length === 2 ? p(`It came down to ${esc(listNames(names))}.`) : ""));
  } else {
    subject = names.length === 2 ? `${names[0]} or ${names[1]}?` : "This week's Spider Cup results";
    preheader = `${field.length} spiders entered. One of them won the Cup.`;
    top = row(h1(names.length === 2 ? "Two spiders left. One Cup." : "The Cup has a champion"), "28px 28px 0") + row(p(`${field.length} spiders entered this week${names.length === 2 ? `, and it came down to ${esc(listNames(names))}` : ""}. Watch the final to see who took it.`));
  }

  const body = `${top}${matchup}${row(button(watch, "Watch the final"), "24px 28px 0")}
${row(`<div style="border-top:1px solid ${LINE};padding-top:20px;font-size:15px;line-height:23px;color:${SOFT}">The next Cup is open until ${LOCKS}. ${textLink(utm("/upload", campaign), best ? "Upload a spider" : "Enter a spider")}</div>`, "28px 28px 28px")}`;
  return { subject, html: shell(preheader, body, footerFor(token, "weekly_results")), unsub: unsubLink(token, "weekly_results") };
}

/** Friday reminder. Goes only to recent players who haven't caught anything this week. */
export async function buildNudgeEmail(db: DB, week: any, userId: string, token: string) {
  const { data } = await db.from("spiders").select("nickname, image_url, owner_id").eq("is_approved", true).gte("created_at", week.starts_at).lt("created_at", week.locks_at)
    .not("image_url", "like", STARTER_IMAGE_PATTERN).order("power_score", { ascending: false }).limit(200);
  const inSoFar = (data ?? []) as { nickname: string; image_url: string; owner_id: string }[];
  const campaign = `friday_nudge_${week.id}`;
  // One of their older spiders may already be standing in, so the email says that rather than "you're not in".
  const { data: older } = TOURNAMENT.OLDER_SPIDERS ? await db.rpc("older_cup_spiders", { p_week: week.id }) : { data: null };
  const standIn = ((older ?? []) as { owner_id: string; nickname: string }[]).find((o) => o.owner_id === userId);
  const title = standIn ? "Two days left to catch a new spider" : "Two days left to get in the Cup";
  const shown = inSoFar.slice(0, 3);
  const strip = shown.length === 3
    ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${shown.map((s, i) => `<td width="33%" valign="top" style="padding:0 ${[8, 4, 0][i]}px 0 ${[0, 4, 8][i]}px">${square(s.image_url, s.nickname, 160)}<div style="padding-top:8px;font-size:14px;line-height:19px;font-weight:700">${esc(s.nickname)}</div></td>`).join("")}</tr></table>`, "24px 28px 0")
    : shown.length ? row(wide(shown[0].image_url, shown[0].nickname), "24px 0 0") : "";
  const who = inSoFar.length === 0 ? (standIn ? "Nobody has caught a new spider yet, so the field is wide open." : "Nobody has entered yet, so the field is wide open.") : inSoFar.length === 1 ? `Only <b>${esc(inSoFar[0].nickname)}</b> is in so far.` : `${inSoFar.length} spiders are in so far${shown.length === 3 ? ", including these three" : ""}.`;
  const body = `${row(h1(title), "28px 28px 0")}
${row(p(standIn ? `<b>${esc(standIn.nickname)}</b> is in for you at ${Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}% strength. Catch a new spider before entries lock ${LOCKS} and it takes the spot at full strength.` : `You haven't caught a spider this week. One photo of a real one gets you in, and entries lock ${LOCKS}.`) + p(who))}
${strip}${row(button(utm("/upload", campaign), "Upload a spider"), "24px 28px 0")}
${row(`<div style="border-top:1px solid ${LINE};padding-top:20px;font-size:15px;line-height:23px;color:${SOFT}">Good places to look: porch lights after dark, window corners, the garage, and any shrub with a web in it.</div>`, "28px 28px 28px")}`;
  return { subject: title, html: shell(inSoFar.length > 1 ? `${inSoFar.length} spiders are in. Yours could be next.` : "One photo of a real spider is all it takes.", body, footerFor(token, "friday_nudge")), unsub: unsubLink(token, "friday_nudge") };
}

/** Players who signed up, signed in, uploaded or used the app since the cutoff. Demo accounts are excluded. */
export async function activeUserIds(db: DB, now = new Date()): Promise<string[]> {
  const cutoff = new Date(now.getTime() - TOURNAMENT.RESULTS_ACTIVE_DAYS * 86400000).toISOString();
  const active = new Set<string>();
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if ((u.last_sign_in_at ?? "") >= cutoff || u.created_at >= cutoff) active.add(u.id);
    if (data.users.length < 1000) break;
  }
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
  const real: string[] = [], ids = [...active];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("profiles").select("id").eq("is_demo", false).in("id", ids.slice(i, i + 200));
    if (error) throw error;
    real.push(...(data ?? []).map((r: any) => r.id));
  }
  return real;
}

async function sendBatch(db: DB, weekId: string, kind: "weekly_results" | "friday_nudge", candidates: string[], build: (uid: string, token: string) => Promise<{ subject: string; html: string; unsub: string } | null>) {
  const { data: logged } = await db.from("email_log").select("user_id").eq("week_id", weekId).eq("kind", kind);
  const done = new Set((logged ?? []).map((r: any) => r.user_id));
  const pending = candidates.filter((id) => !done.has(id));
  const settings = await settingsFor(db, pending);
  const prefKey = kind === "weekly_results" ? "weekly_results_email" : "friday_reminder_email";
  // Players who once switched off all email stay switched off.
  const wants = (id: string) => settings.get(id)?.email_communications_enabled !== false && settings.get(id)?.[prefKey] !== false;
  const eligible = pending.filter(wants).slice(0, BATCH);
  const emails = await emailsFor(db, eligible);
  let sent = 0, failed = 0;
  for (const uid of eligible) {
    const email = emails.get(uid);
    if (!email || email.startsWith("demo+")) continue;
    // Claim the unique slot first — guarantees at most one email per user per week.
    const { error: claimErr } = await db.from("email_log").insert({ user_id: uid, week_id: weekId, kind, status: "sending" });
    if (claimErr) continue;
    try {
      const msg = await build(uid, settings.get(uid).unsubscribe_token);
      if (!msg) throw new Error("Nothing to send");
      await sendEmail(email, msg.subject, msg.html, msg.unsub);
      await db.from("email_log").update({ status: "sent", subject: msg.subject }).eq("user_id", uid).eq("week_id", weekId).eq("kind", kind);
      sent++;
    } catch (e) {
      failed++;
      await db.from("email_log").update({ status: "failed", error: String((e as Error).message ?? e).slice(0, 500) }).eq("user_id", uid).eq("week_id", weekId).eq("kind", kind);
    }
    await new Promise((r) => setTimeout(r, 550)); // stay under Resend's rate limit
  }
  const remaining = pending.length - eligible.length;
  await log(db, weekId, `email_${kind}`, failed ? "partial" : "ok", { sent, failed, remainingForNextRun: Math.max(0, remaining) });
  return { sent, failed };
}

export async function sendWeeklyResults(db: DB, week: any) {
  if (!emailConfigured()) { await log(db, week.id, "email_weekly_results", "skipped", { reason: "Resend not connected" }); return; }
  const { count } = await db.from("brackets").select("id", { count: "exact", head: true }).eq("week_id", week.id).eq("type", "global");
  if (!count) return; // No Cup ran, so there is nothing to report.
  const ids = await activeUserIds(db);
  return sendBatch(db, week.id, "weekly_results", ids, (uid, tok) => buildResultsEmail(db, week, uid, tok));
}

export async function nudgeCandidates(db: DB, week: any) {
  const since = new Date(new Date(week.starts_at).getTime() - TOURNAMENT.NUDGE_ACTIVE_WEEKS * 7 * 86400000).toISOString();
  const { data: recent } = await db.from("spiders").select("owner_id, created_at").gte("created_at", since).not("image_url", "like", STARTER_IMAGE_PATTERN);
  const active = new Set<string>(), freshNow = new Set<string>();
  for (const s of recent ?? []) {
    if (s.created_at >= week.starts_at) freshNow.add(s.owner_id); else active.add(s.owner_id);
  }
  const ids = [...active].filter((id) => !freshNow.has(id));
  if (!ids.length) return [];
  const { data: profs } = await db.from("profiles").select("id").in("id", ids).eq("is_demo", false);
  return (profs ?? []).map((p: any) => p.id);
}

export async function sendFridayNudges(db: DB, week: any) {
  if (!emailConfigured()) { await log(db, week.id, "email_friday_nudge", "skipped", { reason: "Resend not connected" }); return; }
  const ids = await nudgeCandidates(db, week);
  return sendBatch(db, week.id, "friday_nudge", ids, (uid, tok) => buildNudgeEmail(db, week, uid, tok));
}

/** Admin test: send to one address without touching email_log. */
export async function previewTest(db: DB, kind: "weekly_results" | "friday_nudge", week: any, userId: string) {
  const s = (await settingsFor(db, [userId])).get(userId);
  return kind === "weekly_results" ? await buildResultsEmail(db, week, userId, s.unsubscribe_token) : await buildNudgeEmail(db, week, userId, s.unsubscribe_token);
}

export async function sendTest(db: DB, kind: "weekly_results" | "friday_nudge", week: any, userId: string) {
  if (!emailConfigured()) throw new Error("Resend isn't connected yet");
  const s = (await settingsFor(db, [userId])).get(userId);
  const email = (await emailsFor(db, [userId])).get(userId);
  if (!email) throw new Error("No email on your account");
  const msg = kind === "weekly_results" ? await buildResultsEmail(db, week, userId, s.unsubscribe_token) : await buildNudgeEmail(db, week, userId, s.unsubscribe_token);
  if (!msg) throw new Error("No Cup ran that week, so there is no results email");
  await sendEmail(email, `[Test] ${msg.subject}`, msg.html, msg.unsub);
  return { to: email, subject: msg.subject };
}
