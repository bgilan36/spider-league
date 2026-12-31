/** What the emails say and how they look. No database here, so they can be drawn and tested on their own. */
import { TOURNAMENT } from "../_shared/tournament-config.ts";
import type { Update } from "../_shared/updates.ts";

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const utm = (path: string, campaign: string) => `${TOURNAMENT.SITE_URL}${path}${path.includes("?") ? "&" : "?"}utm_source=email&utm_medium=email&utm_campaign=${campaign}`;

// Light body for the widest support (mail apps recolour dark emails unpredictably), Ink brand bar, one Deep Ice action.
// The gold Champion logo appears only above the verified winner of the week's Cup.
const INK = "#081523", SOFT = "#52646f", PALE = "#b9c9d0", LINE = "#dfe7ea", ACTION = "#006680", PAGE = "#edf2f3";
const FONT = "Archivo,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const ART = `${TOURNAMENT.SITE_URL}/brand/spider-league/email`;

export interface Footer { stop: string; stopLabel: string; why: string; address: string }
export interface Mail { subject: string; html: string }

const BAR = `<tr><td style="background:${INK};padding:18px 28px"><a href="${TOURNAMENT.SITE_URL}" style="text-decoration:none"><img src="${ART}/logo.png" width="189" height="32" alt="Spider League" style="display:block;border:0;color:#ffffff;font-size:18px;font-weight:700"></a></td></tr>`;

function shell(preheader: string, body: string, f: Footer, head = BAR) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>Spider League</title></head>
<body style="margin:0;padding:0;background:${PAGE};font-family:${FONT};color:${INK};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
${head}
${body}
<tr><td style="padding:0 0 28px"></td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:20px 28px;font-size:13px;line-height:20px;color:${SOFT}">${esc(f.why)} <a href="${esc(f.stop)}" style="color:${SOFT};text-decoration:underline">${esc(f.stopLabel)}</a>.<br>Spider League, ${esc(f.address)}</td></tr></table>
</td></tr></table></body></html>`;
}
const row = (html: string, pad = "0 28px") => `<tr><td style="padding:${pad}">${html}</td></tr>`;
const h1 = (t: string, color = INK) => `<h1 style="margin:0;font-size:30px;line-height:36px;font-weight:800;letter-spacing:-0.3px;color:${color}">${esc(t)}</h1>`;
const h2 = (t: string) => `<h2 style="margin:0;font-size:20px;line-height:26px;font-weight:800;color:${INK}">${esc(t)}</h2>`;
const p = (html: string, top = 12, color = INK) => `<p style="margin:${top}px 0 0;font-size:16px;line-height:25px;color:${color}">${html}</p>`;
const button = (href: string, label: string, quiet = false) =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:10px;background:${quiet ? "#ffffff" : ACTION};border:2px solid ${ACTION}"><a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-size:16px;line-height:20px;font-weight:700;color:${quiet ? ACTION : "#ffffff"};text-decoration:none">${esc(label)}</a></td></tr></table>`;
const photo = (src: string, alt: string) => `<img src="${esc(src)}" width="560" alt="${esc(alt)}" style="display:block;width:100%;height:auto;border:0">`;
const section = (inner: string) => row(`<div style="border-top:1px solid ${LINE};padding-top:28px">${inner}</div>`, "28px 28px 0");
const list = (items: { title: string; text: string }[]) => items.map((u) => `<p style="margin:16px 0 0;font-size:16px;line-height:25px;color:${SOFT}"><b style="color:${INK}">${esc(u.title)}</b><br>${esc(u.text)}</p>`).join("");

/** "the final", "the semifinals"... for a round with `n` spiders left in it. */
export function stageName(n: number): string {
  return n <= 2 ? "the final" : n === 4 ? "the semifinals" : n === 8 ? "the quarterfinals" : `the round of ${n}`;
}

export interface WeeklyFacts {
  weekId: string;
  /** `verified` is the site's own check that this is the finished Cup's recorded winner. */
  champion: { name: string; kind: string; owner: string | null; image_url: string | null; mine: boolean; verified: boolean };
  entered: number;
  /** The line the bracket shows under the final. */
  finalNote: string | null;
  /** This player's other spiders in the Cup, best result first. */
  mine: { name: string; left: number; note: string | null }[];
  /** They've caught a real spider before, so an older one can go in for them. */
  hasSpider: boolean;
  /** "Sunday, January 10" */
  nextCup: string;
  updates: Update[];
}

/** The one weekly email: who won, how yours did, the next Cup, and what's new. */
export function weeklyEmail(f: WeeklyFacts, footer: Footer): Mail {
  const c = f.champion, campaign = `weekly_results_${f.weekId}`, wild = !c.verified;
  const best = f.mine[0];
  const title = c.mine ? `${c.name} is the champion` : wild ? `A ${c.name.replace(/^Wild/, "wild")} won the Spider Cup` : `${c.name} won the Spider Cup`;
  const subject = c.mine ? "Your spider won the Spider Cup" : wild ? "A wild spider won the Spider Cup" : title;
  const result = best ? `${best.name} ${best.left <= 2 ? "made" : "went out in"} ${stageName(best.left)}.` : "";
  const preheader = `${c.mine ? `${c.name} beat ${f.entered - 1} others.` : result || "See how it was won."} The next Cup is ${f.nextCup}.`;
  const sub = c.mine ? `Out of ${f.entered} spiders, yours was the last one standing.` : wild ? "Nobody's spider could beat it. Yours could be the one next week." : `${esc(c.kind)}${c.owner ? `, caught by ${esc(c.owner)}` : ""}`;

  const winner = `<tr><td style="background:${INK};padding:${wild ? "10px" : "28px"} 28px 28px">${wild ? "" : `<a href="${TOURNAMENT.SITE_URL}" style="text-decoration:none"><img src="${ART}/champion.png" width="200" height="153" alt="Spider League Champion" style="display:block;margin:0 0 20px;border:0;color:#ffffff;font-size:18px;font-weight:700"></a>`}${h1(title, "#ffffff")}${p(sub, 8, PALE)}</td></tr>
${c.image_url ? `<tr><td>${photo(c.image_url, c.name)}</td></tr>` : ""}`;
  const story = [c.mine ? "" : `${f.entered} spiders went in and one came out.`, f.finalNote ? esc(f.finalNote) : ""].filter(Boolean).join(" ");
  const watch = row((story ? p(story, 0) : "") + `<div style="height:${story ? 20 : 0}px;line-height:0;font-size:0">&nbsp;</div>` + button(utm(`/week/${f.weekId}`, campaign), c.mine ? "Watch it win" : "Watch the Cup"), "28px 28px 0");

  const others = f.mine.slice(1);
  const mine = best ? section(h2(c.mine ? "Your other spiders" : `How ${best.name} did`)
    + p(`${esc(c.mine ? result : `It ${best.left <= 2 ? "made" : "went out in"} ${stageName(best.left)}.`)}${best.note ? ` ${esc(best.note)}` : ""}`)
    + (others.length ? p(others.map((o) => `<b>${esc(o.name)}</b> ${o.left <= 2 ? "made" : "went out in"} ${stageName(o.left)}.`).join(" ")) : "")) : "";

  const next = section(h2(`The next Cup is ${f.nextCup}`)
    + p(`Photograph a real spider any day this week and it's in. Entries lock at 5 pm Pacific.${f.hasSpider ? ` No luck finding one? Log in anyway, and an older spider goes in for you at ${Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}% strength.` : ""}`)
    + `<div style="height:20px;line-height:0;font-size:0">&nbsp;</div>` + button(utm("/upload", campaign), "Add a spider", true));

  const news = f.updates.length ? section(h2("New in Spider League this week") + list(f.updates) + p("Got an idea for what we should build next? Reply to this email and tell us.", 20)) : "";
  // The winner's logo takes the place of the usual bar, so the name appears once.
  return { subject, html: shell(preheader, winner + watch + mine + next + news, footer, wild ? BAR : "") };
}

export interface RelaunchFacts {
  /** Their own spider and whether it can still go into a Cup (a past winner sits out), or null if they never added one. */
  spider: { name: string; image_url: string; canEnter: boolean } | null;
  nextCup: string;
  /** Joins credited to this player. */
  inviteUrl: string;
}

const RELAUNCHED = [
  { title: "The Spider Cup, every Sunday", text: "Best-of-three fights, a new champion every week, and replays that show how each match was won." },
  { title: "Sparring on weekdays", text: "Pick an opponent and time your attacks. A win makes your spider stronger for Sunday." },
  { title: "A whole new look", text: "We redesigned everything, from the logo to the bracket. Add a photo and we'll tell you what kind of spider it is." },
];

/** One email to everyone who has tried it, inviting them back. */
export function relaunchEmail(f: RelaunchFacts, footer: Footer): Mail {
  const campaign = "relaunch_2027", s = f.spider;
  const invite = `mailto:?subject=${encodeURIComponent("Bet my spider beats yours")}&body=${encodeURIComponent(`I'm playing Spider League. You photograph real spiders, and they fight it out in a tournament every Sunday. Come and lose to me: ${f.inviteUrl}`)}`;
  const title = s ? `${s.name} has unfinished business` : "There's a spider tournament every Sunday now";
  const preheader = s ? (s.canEnter ? `There's a Spider Cup every Sunday now, and ${s.name} is allowed in.` : "There's a Spider Cup every Sunday now, and a lot more to come back to.") : "One photo of a real spider gets you in.";
  const intro = s
    ? p("Spider League has changed a lot since you last played. The whole week now builds to Sunday, when everyone's spiders go into one bracket and one comes out the champion.")
      + p(s.canEnter ? `Log in this week and <b>${esc(s.name)}</b> goes into the next Cup, on ${f.nextCup}. Catch a new spider and it goes in at full strength.` : `<b>${esc(s.name)}</b> has already won a Cup, so it's time to find the next one. Add a new spider before ${f.nextCup} and it's in.`)
    : p("You joined Spider League but never added a spider, and this is a good week to start. Every Sunday, everyone's spiders go into one bracket and one comes out the champion.")
      + p(`All you need is a photo of a real spider before ${f.nextCup}. Try where the walls meet the ceiling, around the window frames, or in the garage. Stand back and zoom in.`);
  const go = s?.canEnter ? button(utm("/auth", campaign), `Log in and enter ${s.name.length > 18 ? "it" : s.name}`) : button(utm("/upload", campaign), s ? "Add a new spider" : "Add my first spider");
  const body = row(h1(title) + intro, "28px 28px 0") + row(go, "24px 28px 28px")
    + `<tr><td>${photo(s?.image_url ?? `${ART}/ceiling.jpg`, s?.name ?? "A cellar spider where a wall meets the ceiling")}</td></tr>`
    + row(h2("What's new") + list(RELAUNCHED), "28px 28px 0")
    + section(h2("Bring someone to beat") + p("The Cup is more fun against people you know. Invite a friend, a sibling, or whoever yells when there's a spider in the shower.") + `<div style="height:20px;line-height:0;font-size:0">&nbsp;</div>` + button(invite, "Invite a friend", true))
    + row(p("See you Sunday.", 0), "28px 28px 0");
  return { subject: title, html: shell(preheader, body, footer) };
}
