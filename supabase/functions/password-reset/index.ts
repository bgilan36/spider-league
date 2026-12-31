// "Forgot your password?" Emails a link to choose a new one. Never says whether an address has an account.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { looksLikeEmail, sendReset } from "../_shared/password-reset.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** A loose limit per visitor, on top of the strict one per account. */
const PER_HOUR = 10;
const tries = new Map<string, number[]>();
function tooMany(who: string, now = Date.now()) {
  const recent = (tries.get(who) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  if (tries.size > 5000) tries.clear();
  tries.set(who, recent);
  return recent.length > PER_HOUR;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  try {
    const { email } = await req.json().catch(() => ({}));
    const address = typeof email === "string" ? email.trim() : "";
    if (!looksLikeEmail(address)) return json({ error: "That doesn't look like an email address." }, 400);
    if (tooMany(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown")) return json({ error: "Too many tries. Wait a while and try again." }, 429);
    if (!Deno.env.get("LOVABLE_API_KEY") || !Deno.env.get("RESEND_API_KEY")) return json({ error: "Email isn't working right now. Try again later." }, 503);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    await sendReset(db, address);
    return json({ ok: true });
  } catch (e) {
    console.error("password-reset error:", e instanceof Error ? e.message : e);
    return json({ error: "We couldn't send the email just now. Try again in a minute." }, 502);
  }
});
