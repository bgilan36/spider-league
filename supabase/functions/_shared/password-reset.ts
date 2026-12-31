/** Lets someone back in who has forgotten their password: one email, with a link that works once, for an hour. */
import { TOURNAMENT } from "./tournament-config.ts";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend/emails";
/** Enough for someone who can't find the first one, too few to fill anyone's inbox. */
export const PER_DAY = 3;
const GAP = 60_000, DAY = 86_400_000;
const isDemo = (email: string) => /^demo\+.*@spiderleague\.com$/i.test(email);

export const looksLikeEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v);

/** When links went out before, and whether another may go now. */
export function allowance(before: unknown, now: number): { ok: boolean; sent: string[] } {
  const recent = (Array.isArray(before) ? before : []).filter((t): t is string => typeof t === "string" && now - Date.parse(t) < DAY);
  const ok = recent.length < PER_DAY && !recent.some((t) => now - Date.parse(t) < GAP);
  return { ok, sent: ok ? [...recent, new Date(now).toISOString()] : recent };
}

export function resetEmail(link: string) {
  const line = "margin:16px 0 0;font-size:16px;line-height:25px";
  return {
    subject: "Choose a new Spider League password",
    text: `Choose a new password for your Spider League account:\n\n${link}\n\nThe link works once, for an hour. If you didn't ask for this, ignore it. Your password stays the same.`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Spider League</title></head>
<body style="margin:0;padding:24px 12px;background:#edf2f3;font-family:Archivo,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#081523">
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#081523;padding:18px 28px"><img src="${TOURNAMENT.SITE_URL}/brand/spider-league/email/logo.png" width="189" height="32" alt="Spider League" style="display:block;border:0;color:#ffffff;font-size:18px;font-weight:700"></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0;font-size:26px;line-height:32px;font-weight:800">Choose a new password</h1>
<p style="${line}">You asked for a way back into your Spider League account. This link works once, for an hour.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td style="border-radius:10px;background:#006680"><a href="${link}" style="display:inline-block;padding:14px 26px;font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none">Choose a new password</a></td></tr></table>
<p style="margin:24px 0 0;font-size:14px;line-height:22px;color:#52646f">Didn't ask for this? Ignore it, and your password stays the same.</p>
</td></tr></table></body></html>`,
  };
}

/** `none` when there's nobody to write to. The page says the same thing either way. */
export async function sendReset(db: any, email: string, now = Date.now()): Promise<"sent" | "none" | "wait"> {
  if (isDemo(email)) return "none";
  const { data: found, error } = await db.rpc("find_player", { p_email: email });
  if (error) throw error;
  if (!found?.id) return "none";
  const { data: account, error: accountError } = await db.auth.admin.getUserById(found.id);
  if (accountError || !account?.user) throw accountError ?? new Error("Account not found");
  const may = allowance(account.user.app_metadata?.reset_links, now);
  if (!may.ok) return "wait";

  // Counted first, so a slow mail service can't be used to send more, and nothing touches the account after the link is made.
  const { error: countError } = await db.auth.admin.updateUserById(found.id, { app_metadata: { reset_links: may.sent } });
  if (countError) throw countError;
  const { data: made, error: linkError } = await db.auth.admin.generateLink({ type: "recovery", email: account.user.email });
  const token = made?.properties?.hashed_token;
  if (linkError || !token) throw linkError ?? new Error("No link was made");

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "X-Connection-Api-Key": Deno.env.get("RESEND_API_KEY")! },
    body: JSON.stringify({ from: TOURNAMENT.EMAIL_FROM, reply_to: TOURNAMENT.EMAIL_REPLY_TO, to: [account.user.email], ...resetEmail(`${TOURNAMENT.SITE_URL}/reset-password?t=${encodeURIComponent(token)}`) }),
  });
  if (!res.ok) throw new Error(`Resend [${res.status}]: ${(await res.text()).slice(0, 300)}`);
  return "sent";
}
