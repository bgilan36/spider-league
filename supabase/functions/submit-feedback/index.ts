import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { FEEDBACK_TO, validateFeedback } from "./rules.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

const b64 = (s: string) =>
  btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));
const header = (v: string) => (/^[\x00-\x7F]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`);

function createRawEmail(to: string, subject: string, body: string, replyTo?: string | null): string {
  const lines = [
    `To: ${to}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: ${header(subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    body,
  ];
  return b64(lines.join("\r\n")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const gatewayKey = Deno.env.get("LOVABLE_API_KEY");
    const gmailKey = Deno.env.get("GOOGLE_MAIL_API_KEY");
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
    if (!gatewayKey || !gmailKey) return json({ error: "Your feedback is saved, but email is unavailable. Please retry later.", saved: true }, 503);
    const raw = createRawEmail(
      FEEDBACK_TO,
      "Spider League player feedback",
      `Feedback from ${auth.user.email ?? auth.user.id}\n\n${row.message}\n\nSubmission: ${input.id}`,
      auth.user.email,
    );
    const response = await fetch(`${GATEWAY_URL}/users/me/messages/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${gatewayKey}`,
        "X-Connection-Api-Key": gmailKey,
      },
      body: JSON.stringify({ raw }),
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