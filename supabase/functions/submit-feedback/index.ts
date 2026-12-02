import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { TOURNAMENT } from "../_shared/tournament-config.ts";
import { FEEDBACK_TO, validateFeedback } from "./rules.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const gatewayKey = Deno.env.get("LOVABLE_API_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!url || !serviceKey) return json({ error: "Feedback is temporarily unavailable." }, 503);
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Sign in to send feedback." }, 401);
    const db = createClient(url, serviceKey);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return json({ error: "Your session expired. Please sign in again." }, 401);
    let body;
    try { body = await req.json(); } catch { return json({ error: "Invalid feedback." }, 400); }
    const input = validateFeedback(body);
    if (input.error || !input.id || !input.message) return json({ error: input.error }, 400);
    const { error: insertError } = await db.from("feedback_submissions").insert({ id: input.id, user_id: auth.user.id, message: input.message });
    if (insertError && insertError.code !== "23505") throw insertError;
    const { data: row, error: readError } = await db.from("feedback_submissions").select("user_id,message,sent_at,email_id").eq("id", input.id).single();
    if (readError || !row) throw readError ?? new Error("Feedback unavailable");
    if (row.user_id !== auth.user.id || row.message !== input.message) return json({ error: "Please start a new feedback message." }, 409);
    if (row.sent_at) return json({ ok: true, id: input.id });
    if (!gatewayKey || !resendKey) return json({ error: "Your feedback is saved, but email is unavailable. Please retry later.", saved: true }, 503);
    const domainsResponse = await fetch(`${GATEWAY_URL}/domains`, {
      headers: { Authorization: `Bearer ${gatewayKey}`, "X-Connection-Api-Key": resendKey },
    });
    if (!domainsResponse.ok) {
      const details = await domainsResponse.text();
      console.error(`Feedback sender check failed [${domainsResponse.status}]: ${details}`);
      return json({ error: "Your feedback is saved, but email delivery is unavailable. Please retry later.", saved: true, status: domainsResponse.status, details }, 502);
    }
    const domains = await domainsResponse.json();
    const senderDomain = TOURNAMENT.EMAIL_FROM.split("@")[1]?.replace(">", "").trim();
    const verified = domains.data?.some((domain: { name: string; status: string }) => domain.name === senderDomain && domain.status === "verified");
    if (!verified) return json({ error: "Your feedback is saved. Email delivery is waiting for Spider League's sender verification.", saved: true }, 503);
    const response = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${gatewayKey}`,
        "X-Connection-Api-Key": resendKey,
        "Idempotency-Key": `feedback-${input.id}`,
      },
      body: JSON.stringify({
        from: TOURNAMENT.EMAIL_FROM,
        to: [FEEDBACK_TO],
        reply_to: auth.user.email ?? TOURNAMENT.EMAIL_REPLY_TO,
        subject: "Spider League player feedback",
        text: `Feedback from ${auth.user.email ?? auth.user.id}\n\n${row.message}\n\nSubmission: ${input.id}`,
      }),
    });
    if (!response.ok) {
      const details = await response.text();
      console.error(`Feedback email failed [${response.status}]: ${details}`);
      return json({ error: "Your feedback is saved, but the email couldn't be sent. Please retry.", saved: true, status: response.status, details }, 502);
    }
    const email = await response.json();
    const { error: updateError } = await db.from("feedback_submissions").update({ sent_at: new Date().toISOString(), email_id: email.id }).eq("id", input.id);
    if (updateError) throw updateError;
    return json({ ok: true, id: input.id });
  } catch (error) {
    console.error("Feedback failed", error);
    return json({ error: "Couldn't send feedback. Your message is still here; please retry." }, 500);
  }
});