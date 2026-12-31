/** Tells the owner about each new spider. Switched on and off on the admin page (`site_alerts.new_spider_email`). */
import { STARTER_IMAGE_PATTERN, TOURNAMENT } from "./tournament-config.ts";

const TO = "bgilan@gmail.com";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend/emails";
/** Resend always lets this sender write to the account's own address, even if our domain has a problem. */
const FALLBACK_SENDER = "Spider League <onboarding@resend.dev>";

export interface NewSpider { id: string; owner_id: string; nickname: string; species: string; image_url: string; power_score: number }
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** Subject and body. `count` is how many real spiders the player has now, this one included. */
export function alertEmail(spider: NewSpider, player: string, kind: string, count: number, place: string | null) {
  const site = TOURNAMENT.SITE_URL, link = (path: string, label: string) => `<a href="${site}${path}" style="color:#006680;font-weight:700;text-decoration:none">${esc(label)}</a>`;
  const which = count <= 1 ? "This is their first spider." : `This is their ${ordinal(count)} spider.`;
  return {
    subject: `${count <= 1 ? "First spider from" : "New spider from"} ${player}: ${spider.nickname}`.replace(/\s+/g, " ").slice(0, 150),
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#edf2f3;font-family:Archivo,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#081523">
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td><a href="${site}/spiders/${spider.id}"><img src="${esc(spider.image_url)}" width="480" alt="${esc(spider.nickname)}" style="display:block;width:100%;height:auto;border:0"></a></td></tr>
<tr><td style="padding:24px 24px 8px"><h1 style="margin:0;font-size:24px;line-height:30px;font-weight:800">${esc(spider.nickname)}</h1>
<p style="margin:4px 0 0;font-size:16px;line-height:24px;color:#52646f">${esc(kind)}, ${Math.round(spider.power_score)} Power${place ? `, found near ${esc(place)}` : ""}</p>
<p style="margin:16px 0 0;font-size:16px;line-height:24px">Added by <b>${esc(player)}</b>. ${which}</p>
<p style="margin:16px 0 0;font-size:16px;line-height:24px">${link(`/spiders/${spider.id}`, "See the spider")} &nbsp;&nbsp; ${link(`/collection/${spider.owner_id}`, "See the player")}</p></td></tr>
<tr><td style="padding:16px 24px 24px;font-size:13px;line-height:20px;color:#52646f">Too many of these? ${link("/admin", "Turn them off")} on the admin page.</td></tr>
</table></body></html>`,
  };
}

/** Never throws and never holds up the player: a missed email must not cost anyone their spider. */
export async function alertNewSpider(db: any, spider: NewSpider, kind: string, place: string | null): Promise<string> {
  try {
    const gateway = Deno.env.get("LOVABLE_API_KEY"), resend = Deno.env.get("RESEND_API_KEY");
    if (!gateway || !resend) return "email isn't connected";
    const { data: on } = await db.from("site_alerts").select("new_spider_email").eq("id", 1).maybeSingle();
    if (!on?.new_spider_email) return "switched off";
    const { data: player } = await db.from("profiles").select("display_name, is_demo").eq("id", spider.owner_id).maybeSingle();
    if (player?.is_demo) return "demo player";
    const { count } = await db.from("spiders").select("id", { count: "exact", head: true }).eq("owner_id", spider.owner_id).not("image_url", "like", STARTER_IMAGE_PATTERN);
    const mail = alertEmail(spider, player?.display_name || "A player", kind, count ?? 1, place);
    const send = (from: string, tag: string) => fetch(GATEWAY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${gateway}`, "X-Connection-Api-Key": resend, "Idempotency-Key": `new-spider-${spider.id}${tag}` },
      body: JSON.stringify({ from, to: [TO], reply_to: TO, ...mail }),
    });
    let res = await send(TOURNAMENT.EMAIL_FROM, "");
    if (res.status === 403) res = await send(FALLBACK_SENDER, "-b");
    if (!res.ok) throw new Error(`Resend [${res.status}]: ${(await res.text()).slice(0, 300)}`);
    return "sent";
  } catch (e) {
    console.error("New spider email not sent:", e instanceof Error ? e.message : e);
    return "failed";
  }
}
