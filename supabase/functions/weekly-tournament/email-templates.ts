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
  /** The spiders this player found for this Cup, best result first. Older ones we entered for them are left out, since they won't remember them. */
  mine: { name: string; left: number; note: string | null }[];
  /** They've caught a real spider before, so an older one can go in for them. */
  hasSpider: boolean;
  /** "Sunday, January 10" */
  nextCup: string;
  updates: Update[];
  /** One true thing about spiders. */
  fact: string;
}

/** The one weekly email: who won, how yours did, the next Cup, and what's new. */
export function weeklyEmail(f: WeeklyFacts, footer: Footer): Mail {
  const c = f.champion, campaign = `weekly_results_${f.weekId}`, wild = !c.verified;
  const best = f.mine[0];
  const title = c.mine ? `${c.name} is the champion` : wild ? `A ${c.name.replace(/^Wild/, "wild")} won the Spider Cup` : `${c.name} won the Spider Cup`;
  const subject = c.mine ? "Your spider won the Spider Cup" : wild ? "A wild spider won the Spider Cup" : title;
  const result = best ? `${best.name} ${best.left <= 2 ? "made" : "went out in"} ${stageName(best.left)}.` : "";
  const preheader = `${c.mine ? `${c.name} beat ${f.entered - 1} others.` : result || "See how it was won."} The next Cup is ${f.nextCup}.`;
  const about = [c.kind, c.owner ? `caught by ${c.owner}` : ""].filter(Boolean).join(", ");
  const sub = c.mine ? `Out of ${f.entered} spiders, yours was the last one standing.` : wild ? "Nobody's spider could beat it. Yours could be the one next week." : esc(about.charAt(0).toUpperCase() + about.slice(1));

  const winner = `<tr><td style="background:${INK};padding:${wild ? "10px" : "28px"} 28px 28px">${wild ? "" : `<a href="${TOURNAMENT.SITE_URL}" style="text-decoration:none"><img src="${ART}/champion.png" width="200" height="153" alt="Spider League Champion" style="display:block;margin:0 0 20px;border:0;color:#ffffff;font-size:18px;font-weight:700"></a>`}${h1(title, "#ffffff")}${sub ? p(sub, 8, PALE) : ""}</td></tr>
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
  const fact = section(h2("Spider fact of the week") + p(esc(f.fact)));
  return { subject, html: shell(preheader, winner + watch + mine + next + news + fact, footer, wild ? BAR : "") };
}

export interface RelaunchFacts {
  /** "Sunday, January 10" */
  nextCup: string;
  /** Joins credited to this player. */
  inviteUrl: string;
}

const CAMPAIGN = "relaunch_2027";
const gap = (h: number) => `<div style="height:${h}px;line-height:0;font-size:0">&nbsp;</div>`;

/** One short note to everyone who has tried it: the news, one button, no pictures.
 *  Nothing in it is about the player, since people who left months ago won't remember what they called a spider. */
export function relaunchEmail(f: RelaunchFacts, footer: Footer): Mail {
  const title = "There's a new Spider League";
  const invite = `mailto:?subject=${encodeURIComponent("Bet my spider beats yours")}&body=${encodeURIComponent(`I'm playing Spider League. You photograph real spiders, and they fight it out in a tournament every Sunday. Come and lose to me: ${f.inviteUrl}`)}`;
  const body = row(h1(title)
    + p("You signed up a while back, and almost everything has changed since then.", 16)
    + p("<b>There's a tournament every Sunday.</b> Everyone's spiders go into one bracket, the Spider Cup, and one comes out the champion.", 16)
    + p("<b>You can spar all week.</b> Take on other players' spiders. Winning makes yours a little stronger for Sunday.", 16)
    + p("<b>It has a whole new look,</b> from the logo to the bracket.", 16)
    + p(`The next Cup is ${f.nextCup}, and one photo of a real spider gets you in.`, 16)
    + gap(24) + button(utm("/", CAMPAIGN), "See the new Spider League")
    + p(`It's more fun with a rival, so <a href="${esc(invite)}" style="color:${ACTION};font-weight:700">invite a friend</a>.`, 24), "32px 28px 0");
  return { subject: title, html: shell("A tournament every Sunday, sparring all week, and a whole new look.", body, footer) };
}
