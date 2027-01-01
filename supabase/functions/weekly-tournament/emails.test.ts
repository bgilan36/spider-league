import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { catchesFrom, TOURNAMENT } from "../_shared/tournament-config.ts";
import { factFor } from "../_shared/spider-facts.ts";
import { updatesFor } from "../_shared/updates.ts";
import { relaunchEmail, weeklyEmail, type WeeklyFacts } from "./email-templates.ts";
import { buildWeeklyEmail, emailStatus, sendRelaunch, sendTest, sendWeekly } from "./emails.ts";

type Row = Record<string, any>;
const footer = { why: "Why.", stop: "https://x/stop", stopLabel: "Stop", address: "PO Box 1, San Francisco" };
const facts: WeeklyFacts = {
  weekId: "2026-W53", entered: 10, finalNote: "Clover beat Cobweb 2–1.", mine: [{ name: "Fat <Mama>", left: 4, note: null }], hasSpider: true, nextCup: "Sunday, January 10", updates: [{ date: "2026-12-30", title: "New thing", text: "It's here." }], fact: "Spiders are great.",
  champion: { name: "Clover", kind: "Garden Spider", owner: "Larry", image_url: "https://x/c.jpg", mine: false, verified: true },
};

Deno.test("the Sunday email says who won, how yours did, when the next Cup is and what's new", () => {
  const { subject, html } = weeklyEmail(facts, footer);
  assertEquals(subject, "Clover won the Spider Cup");
  for (const want of ["caught by Larry", "How Fat &lt;Mama&gt; did", "went out in the semifinals", "The next Cup is Sunday, January 10", "New thing", "Spiders are great.", "PO Box 1, San Francisco", "https://x/stop", "champion.png"]) assert(html.includes(want), want);
  assert(!html.includes("<Mama>"));
});
Deno.test("the gold logo is only for a verified winner, and the winner's own email says so", () => {
  const wild = weeklyEmail({ ...facts, mine: [], updates: [], champion: { name: "Wild Hobo Spider", kind: "Hobo Spider", owner: null, image_url: null, mine: false, verified: false } }, footer);
  assert(!wild.html.includes("champion.png") && wild.html.includes("logo.png") && !wild.html.includes("New in Spider League"));
  assertEquals(wild.subject, "A wild spider won the Spider Cup");
  assertEquals(weeklyEmail({ ...facts, champion: { ...facts.champion, mine: true } }, footer).subject, "Your spider won the Spider Cup");
});
const relaunch = { nextCup: "Sunday, January 10" };
Deno.test("the relaunch says what Spider League is, what's new, when the next Cup is and how to stop", () => {
  const { html, text, subject } = relaunchEmail(relaunch, footer);
  for (const want of ["Hi Spider Friend,", "battle online with spiders you find in the wild", "Almost everything has changed", "one comes out the champion", "to boost spider attributes", "Sunday, January 10th, and", "invite a friend", "Brian, Spider League Commissioner", "Enter the Spider Cup", "PO Box 1", "https://x/stop"]) assert(html.includes(want) && text!.includes(want), want);
  assert(!/undefined/.test(html + text));
  assertEquals(subject, "Spider League has changed");
});
Deno.test("the next Cup's day is written the way people say it", () => {
  for (const [day, want] of [["January 1", "January 1st"], ["March 2", "March 2nd"], ["January 3", "January 3rd"], ["January 10", "January 10th"], ["April 11", "April 11th"], ["May 12", "May 12th"], ["June 13", "June 13th"], ["May 22", "May 22nd"], ["January 31", "January 31st"]]) assert(relaunchEmail({ nextCup: `Sunday, ${day}` }, footer).text!.includes(`Sunday, ${want},`), want);
});
Deno.test("the relaunch has one picture, one button and the link that stops emails, and its plain version says the same", () => {
  const { html, text } = relaunchEmail(relaunch, footer);
  assertEquals(html.match(/<img /g)?.length, 1);
  assert(html.includes("/wants-you-back.png") && html.includes('alt="Spider League wants you back"'));
  assert(html.indexOf("A while back") < html.indexOf("<img "), "words come first, so they are what an inbox shows");
  assert(!/<h\d|display:none|utm_|mailto:|&#(8199|65279|847);/i.test(html));
  assertEquals([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ["https://spiderleague.app/?back=yes", footer.stop]);
  const words = (s: string) => s.replace(/\s+/g, " ").trim();
  assertEquals(words(html.replace(/<head>.*<\/head>/s, "").replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/&#39;/g, "'")),
    words(text!.replace("Cup: https://spiderleague.app/?back=yes", "Cup").replace(`Stop: ${footer.stop}`, "Stop.")));
});
Deno.test("a different fact each week", () => {
  const facts = ["2026-12-28", "2027-01-04", "2027-01-11"].map((d) => factFor({ starts_at: `${d}T08:00:00Z` }));
  assertEquals(new Set(facts).size, 3); assert(facts[0].startsWith("Jumping spiders may dream"));
});
Deno.test("updates come from the week that just ended, Monday to Sunday", () => {
  const all = ["2026-12-27", "2026-12-28", "2027-01-03", "2027-01-04"].map((date) => ({ date, title: date, text: "" }));
  assertEquals(updatesFor({ starts_at: "2026-12-28T08:00:00Z" }, all).map((u) => u.date), ["2026-12-28", "2027-01-03"]);
});
Deno.test("a week's catches count from the moment the last Cup locks", () => {
  assertEquals(catchesFrom({ starts_at: "2027-01-04T08:00:00.000Z" }), "2027-01-04T01:00:00.000Z"); // Sunday 5 pm Pacific
});

// ---------- Sending ----------
function fakeDb(t: Record<string, Row[]>, users: Row[]) {
  let n = 0;
  const from = (name: string) => {
    const rows = (t[name] ??= []), tests: ((r: Row) => boolean)[] = [];
    let act: (() => Row[] | { error: any }) | null = null, counting = false, cap = Infinity;
    const run = () => { const got = act ? act() : rows.filter((r) => tests.every((x) => x(r))); return "error" in got ? { data: null, error: got.error, count: null } : { data: structuredClone(got.slice(0, cap)), error: null, count: counting ? got.length : null }; };
    const w = (x: (r: Row) => boolean) => { tests.push(x); return q; };
    const hit = () => rows.filter((r) => tests.every((x) => x(r)));
    const q: any = {
      select: (_c?: string, o?: any) => { counting = !!o?.count; return q; }, order: () => q, range: (a: number) => { if (a > 0) cap = 0; return q; }, limit: (k: number) => { cap = k; return q; },
      eq: (k: string, v: any) => w((r) => r[k] === v), neq: (k: string, v: any) => w((r) => r[k] !== v), gte: (k: string, v: any) => w((r) => r[k] >= v), lte: (k: string, v: any) => w((r) => r[k] <= v), lt: (k: string, v: any) => w((r) => r[k] < v),
      in: (k: string, v: any[]) => w((r) => v.includes(r[k])), is: (k: string, v: any) => w((r) => (r[k] ?? null) === v), not: () => q, like: (k: string, v: string) => w((r) => String(r[k]).startsWith(v.replace("%", ""))),
      insert: (v: Row) => { act = () => { if (name === "email_log" && rows.some((r) => r.user_id === v.user_id && r.week_id === v.week_id && r.kind === v.kind)) return { error: { code: "23505" } }; const r = { id: `${name}${++n}`, created_at: new Date().toISOString(), ...v }; rows.push(r); return [r]; }; return q; },
      update: (v: Row) => { act = () => hit().map((r) => Object.assign(r, v)); return q; },
      upsert: (v: Row[]) => { act = () => { const add = v.map((r) => ({ unsubscribe_token: `t-${r.id}`, ...r })); rows.push(...add); return add; }; return q; },
      delete: () => { act = () => { const gone = hit(); t[name] = rows.filter((r) => !gone.includes(r)); return gone; }; return q; },
      single: () => { const r = run(); return Promise.resolve({ ...r, data: r.data?.[0] ?? null }); }, maybeSingle: () => { const r = run(); return Promise.resolve({ ...r, data: r.data?.[0] ?? null }); },
      then: (ok: any, no: any) => Promise.resolve(run()).then(ok, no),
    };
    return q;
  };
  return { from, auth: { admin: { listUsers: () => Promise.resolve({ data: { users }, error: null }), getUserById: (id: string) => Promise.resolve({ data: { user: users.find((u) => u.id === id) } }) } } } as any;
}
const SUNDAY = new Date("2027-01-10T18:10:00-08:00");
/** p0 to p4: p0 is active, p4 has switched email off, everyone else hasn't been back in a year. */
function world(on: Row = {}, players = 5) {
  const users = Array.from({ length: players }, (_, i) => ({ id: `p${i}`, email: `p${i}@example.com`, created_at: "2025-09-01T00:00:00Z", last_sign_in_at: i ? "2025-10-01T00:00:00Z" : new Date().toISOString() }));
  const t: Record<string, Row[]> = {
    site_alerts: [{ id: 1, weekly_email: true, relaunch_email: true, new_spider_email: true, postal_address: "PO Box 1", ...on }],
    profiles: users.map((u) => ({ id: u.id, is_demo: false })), profile_settings: users.map((u) => ({ id: u.id, unsubscribe_token: `t-${u.id}`, email_communications_enabled: u.id !== "p4", weekly_results_email: true })),
    spiders: [{ id: "s3", owner_id: "p3", nickname: "Juniper Unverified", image_url: "x.jpg", power_score: 300, is_approved: true, created_at: "2025-10-01T00:00:00Z" }],
    game_weeks: [], email_log: [], weekly_entries: [], trophies: [], app_events: [], tournament_pipeline_log: [],
    brackets: [{ id: "b1", type: "global", week_id: "w1", size: 2, champion_participant_id: "c1", participants: [{ id: "c1", spider_id: "c1", owner_id: "p9", owner_name: "Larry", name: "Clover", species: "Garden Spider", power: 300, is_wild: false }, { id: "c2", spider_id: "c2", owner_id: "p0", owner_name: "Ana", name: "Mine", species: "Wolf Spider", power: 280, is_wild: false }] }],
    matches: [{ bracket_id: "b1", round_number: 1, slot: 0, spider_a_id: "c1", spider_b_id: "c2", winner_id: "c1", commentary: "Clover swept Mine." }],
  };
  return { t, db: fakeDb(t, users) };
}
const week = { id: "w1", status: "published", published_at: "2027-01-11T01:20:00Z", is_test: false, no_cup_reason: null, champion_spider_id: "c1", starts_at: "2027-01-04T08:00:00Z", locks_at: "2027-01-11T01:00:00Z" };
async function capture(statuses: number[], go: () => Promise<any>) {
  const real = globalThis.fetch, wait = globalThis.setTimeout, sent: any[] = [];
  Deno.env.set("LOVABLE_API_KEY", "test"); Deno.env.set("RESEND_API_KEY", "test"); Deno.env.set("SUPABASE_URL", "https://db");
  globalThis.fetch = ((_u: string, i: any) => { sent.push(JSON.parse(i.body)); return Promise.resolve(new Response("no", { status: statuses.shift() ?? 200 })); }) as typeof fetch;
  globalThis.setTimeout = ((f: () => void) => wait(f, 0)) as any;
  try { return { said: await go(), sent }; } finally { globalThis.fetch = real; globalThis.setTimeout = wait; }
}

Deno.test("nothing goes out while a switch is off or there's no mailing address", async () => {
  for (const on of [{ weekly_email: false, relaunch_email: false }, { postal_address: " " }]) {
    const { db } = world(on);
    assertEquals((await capture([], async () => { await sendWeekly(db, week); await sendRelaunch(db, SUNDAY); })).sent.length, 0);
  }
});
Deno.test("active players get the Sunday email, everyone else the relaunch, and nobody gets both", async () => {
  const { db, t } = world();
  const { sent } = await capture([], async () => { await sendWeekly(db, week); await sendRelaunch(db, SUNDAY); });
  assertEquals(sent.map((m) => [m.to[0], m.subject]), [["p0@example.com", "Clover won the Spider Cup"], ["p3@example.com", "Spider League has changed"], ["p1@example.com", "Spider League has changed"], ["p2@example.com", "Spider League has changed"]]);
  assert(sent.every((m) => m.reply_to === "hello@spiderleague.app" && m.html.includes("PO Box 1") && m.headers["List-Unsubscribe"].includes("t-p")));
  // People stop it on our own site. The mail app's button goes straight to the server.
  assertEquals(sent.slice(0, 2).map((m) => m.html.match(/href="([^"]+\bt=[^"]+)"/)[1]), ["https://spiderleague.app/email?stop=weekly_results&amp;t=t-p0", "https://spiderleague.app/email?stop=all&amp;t=t-p3"]);
  assertEquals(sent.slice(0, 2).map((m) => m.headers["List-Unsubscribe"].match(/kind=(\w+)/)[1]), ["weekly_results", "all"]);
  assert(sent.every((m) => [...m.html.matchAll(/href="(https?:[^"]+)"/g)].every((x) => x[1].startsWith("https://spiderleague.app"))));
  const again = await capture([], async () => { await sendWeekly(db, week); await sendRelaunch(db, SUNDAY); });
  assertEquals([again.sent.length, t.email_log.length], [0, 4]);
});
Deno.test("January 3 is for the relaunch alone: that Cup never gets a Sunday email, even days later with the switch on", async () => {
  const { db } = world(), first = { ...week, starts_at: "2026-12-28T08:00:00Z", locks_at: "2027-01-04T01:00:00Z", published_at: "2027-01-04T01:20:00Z" };
  const { sent } = await capture([], async () => { await sendWeekly(db, first); await sendRelaunch(db, new Date("2027-01-03T18:02:00-08:00")); });
  assertEquals(sent.map((m) => [m.to[0], m.subject]), ["p3", "p1", "p2"].map((p) => [`${p}@example.com`, "Spider League has changed"]));
});
Deno.test("the relaunch skips active players even while the Sunday email is off", async () => {
  const { db } = world({ weekly_email: false });
  assertEquals((await capture([], () => sendRelaunch(db, SUNDAY))).sent.map((m) => m.to[0]), ["p3@example.com", "p1@example.com", "p2@example.com"]);
});
Deno.test("the relaunch link says how each person joined, and nothing else about them", async () => {
  const { db } = world(), users = (await db.auth.admin.listUsers()).data.users as any[];
  users.find((u) => u.id === "p1").app_metadata = { providers: ["email", "google"] };
  users.find((u) => u.id === "p2").app_metadata = { providers: ["email"] };
  const { sent } = await capture([], () => sendRelaunch(db, SUNDAY));
  const links = Object.fromEntries(sent.map((m) => [m.to[0].slice(0, 2), m.html.match(/<a href="([^"]+)"[^>]*>Enter the Spider Cup<\/a>/)[1]]));
  assertEquals(links, { p1: "https://spiderleague.app/?back=google", p2: "https://spiderleague.app/?back=email", p3: "https://spiderleague.app/?back=yes" });
  assert(sent.every((m) => m.text.includes(`: ${m.html.match(/\?back=\w+/) && `https://spiderleague.app/${m.html.match(/\?back=\w+/)[0]}`}\n`)));
});
Deno.test("the count of emails left stays right as people come back or turn email off", async () => {
  const { db, t } = world({}, 64), count = async () => { const s = await emailStatus(db); return [s.relaunch_audience, s.relaunch_sent, s.relaunch_left]; };
  assertEquals(await count(), [62, 0, 62]);
  await capture([], () => sendRelaunch(db, SUNDAY));
  assertEquals(await count(), [62, 60, 2]);
  const got = t.email_log.map((r) => r.user_id);
  t.app_events.push({ user_id: got[0], created_at: new Date().toISOString() }, { user_id: got[1], created_at: new Date().toISOString() });
  t.profile_settings.find((s) => s.id === got[2])!.weekly_results_email = false;
  assertEquals(await count(), [62, 60, 2]);
});
Deno.test("a test is the very email a player would get, so an inbox sorts it the same way", async () => {
  const { db, t } = world(), real = (await capture([], () => sendRelaunch(db, SUNDAY))).sent.find((m) => m.to[0] === "p3@example.com");
  t.email_log = [];
  assertEquals((await capture([], () => sendTest(db, { which: "relaunch" }, "p3"))).sent, [real]);
  assertEquals(t.email_log.length, 0);
});
Deno.test("a winner we identified after the Cup gets its real name, and one we still can't name doesn't get a label", async () => {
  const { db, t } = world();
  Object.assign(t.brackets[0].participants[0], { name: "Clover Unverified", species: "Unverified Spider" });
  t.matches[0].commentary = "Clover Unverified swept Mine.";
  const unknown = (await buildWeeklyEmail(db, week, "p1", "t", "PO Box 1"))!;
  assert(unknown.html.includes(">Caught by Larry<") && !unknown.html.includes("Unverified Spider"));
  assertEquals(unknown.subject, "Clover won the Spider Cup");
  t.spiders.push({ id: "c1", owner_id: "p9", nickname: "Clover", species: "Dysdera crocata (Woodlouse Hunter)" });
  const known = (await buildWeeklyEmail(db, week, "p1", "t", "PO Box 1"))!;
  assert(known.html.includes("Woodlouse Hunter, caught by Larry") && known.html.includes("Clover swept Mine.") && !known.html.includes("Unverified"));
});
Deno.test("the Sunday email talks about a spider they found that week, not an old one we entered for them", async () => {
  const { db, t } = world();
  assert((await buildWeeklyEmail(db, week, "p0", "t", "PO Box 1"))!.html.includes("How Mine did"));
  t.brackets[0].participants[1].is_veteran = true;
  assert(!(await buildWeeklyEmail(db, week, "p0", "t", "PO Box 1"))!.html.includes("How Mine did"));
});
Deno.test("the relaunch waits for its day, for the evening, and for the Cup to finish", async () => {
  for (const at of ["2027-01-02T18:00:00-08:00", "2027-01-04T10:00:00-08:00", "2027-01-04T22:00:00-08:00"]) assertEquals((await capture([], () => sendRelaunch(world().db, new Date(at)))).sent.length, 0);
  const { db, t } = world(); t.game_weeks.push({ ...week, status: "open" });
  assertEquals((await capture([], () => sendRelaunch(db, SUNDAY))).said, { waitingForTheCup: true });
});
Deno.test("a day's allowance is never passed", async () => {
  const { db, t } = world({}, 200), at = new Date(SUNDAY.getTime());
  t.email_log = Array.from({ length: TOURNAMENT.EMAIL_DAILY_LIMIT - 7 }, (_, i) => ({ id: `e${i}`, user_id: `x${i}`, week_id: "w0", kind: "weekly_results", status: "sent", created_at: at.toISOString() }));
  assertEquals((await capture([], () => sendRelaunch(db, at))).sent.length, 7);
});
Deno.test("if Resend refuses to send, it stops and tries the same people again later; a bad address is skipped", async () => {
  const { db, t } = world();
  const first = await capture([429], () => sendRelaunch(db, SUNDAY));
  assertEquals([first.sent.length, t.email_log.length], [1, 0]);
  assert(first.said.stopped.includes("429"));
  const second = await capture([422], () => sendRelaunch(db, SUNDAY));
  assertEquals(second.sent.length, 3);
  assertEquals(t.email_log.filter((r) => r.status === "failed").length, 1);
});
