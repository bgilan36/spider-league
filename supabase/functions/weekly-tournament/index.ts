import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { cupCardPath, TOURNAMENT } from "../_shared/tournament-config.ts";
import { weekLabel, weekWindow } from "../_shared/tournament-engine.ts";
import { ensureOpenWeek, log, runPipeline } from "./pipeline.ts";
import { emailStatus, sample, sendRelaunch, sendTest, sendWeekly, type Sample } from "./emails.ts";
import { DESIGNS } from "./email-templates.ts";
import { previewGlobalCup, previewPods } from "./preview.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function requireAdmin(req: Request, admin: ReturnType<typeof db>) {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  const uid = data.user?.id;
  if (!uid) return null;
  const { data: role } = await admin.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin").maybeSingle();
  return role ? uid : null;
}

/** Hourly: close and publish overdue weeks, open the next one, send whatever email is due. Safe to run twice. */
async function tick(admin: ReturnType<typeof db>) {
  const now = new Date();
  const out: any = { processed: [] };
  const { data: due } = await admin.from("game_weeks").select("id")
    .eq("is_test", false).neq("status", "published").lte("locks_at", now.toISOString()).order("locks_at");
  for (const w of due ?? []) {
    await runPipeline(admin, w.id);
    out.processed.push(w.id);
  }
  const open = await ensureOpenWeek(admin, now);
  out.openWeek = open.id;

  // The weekly email, for a week published in the last 3 days (picks up where it left off), then the relaunch with whatever is left of the day's allowance.
  const since = new Date(now.getTime() - 3 * 86400000).toISOString();
  const { data: recent } = await admin.from("game_weeks").select("*").eq("is_test", false).eq("status", "published").gte("published_at", since);
  for (const w of recent ?? []) out[`email_${w.id}`] = await sendWeekly(admin, w);
  out.relaunch = await sendRelaunch(admin, now);
  return out;
}

function testWeekId(realId: string) { return `TEST-${realId}`; }

async function resetTest(admin: ReturnType<typeof db>) {
  const real = weekWindow(new Date());
  await admin.from("game_weeks").delete().eq("id", testWeekId(real.id));
  await log(admin, testWeekId(real.id), "reset_test", "ok");
  return testWeekId(real.id);
}

/** Supabase shows HTML from functions as plain text, so the confirmation lives on the site. */
const unsubPage = (off: string) => new Response(null, { status: 302, headers: { ...corsHeaders, Location: `${TOURNAMENT.SITE_URL}/email?off=${off}` } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const admin = db();
  const url = new URL(req.url);

  // One-click unsubscribe — works without logging in (GET from email link, POST from mail clients).
  if (url.searchParams.get("action") === "unsubscribe") {
    const token = url.searchParams.get("token") ?? "";
    const kind = url.searchParams.get("kind") ?? "all";
    if (!/^[0-9a-f-]{36}$/i.test(token) || !["weekly_results", "friday_nudge", "all"].includes(kind)) return unsubPage("invalid");
    const { data } = await admin.rpc("unsubscribe_email", { p_token: token, p_kind: kind });
    if (!data?.ok) return unsubPage("invalid");
    // Mail apps unsubscribe with a POST and only want a success code.
    return req.method === "POST" ? json({ ok: true }) : unsubPage(kind);
  }

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action = body.action ?? url.searchParams.get("action") ?? "tick";

    if (action === "preview_bracket") {
      const id = body.week_id ?? url.searchParams.get("week_id") ?? undefined;
      if (id !== undefined && (typeof id !== "string" || !/^\d{4}-W\d{2}$/.test(id))) return json({ error: "Bad week" }, 400);
      return json(await previewGlobalCup(admin, id));
    }

    if (action === "preview_pod_brackets") {
      if (!TOURNAMENT.PODS_ENABLED) return json({ error: "Competition is focused on the weekly Global Cup.", code: "PODS_PAUSED" }, 403);
      const id = body.week_id ?? undefined;
      if (id !== undefined && (typeof id !== "string" || !/^\d{4}-W\d{2}$/.test(id))) return json({ error: "Bad week" }, 400);
      const token = req.headers.get("Authorization")?.replace("Bearer ", "");
      const { data: u } = token ? await admin.auth.getUser(token) : { data: { user: null } };
      if (!u.user) return json({ error: "Sign in to see your pod brackets" }, 401);
      return json(await previewPods(admin, u.user.id, id));
    }

    if (action === "tick") return json({ ok: true, ...(await tick(admin)) });

    if (action === "store_cup_card") {
      // Any signed-in player can provide the cup preview image once; the server stores it at a fixed path.
      const token = req.headers.get("Authorization")?.replace("Bearer ", "");
      const { data: u } = token ? await admin.auth.getUser(token) : { data: { user: null } };
      if (!u?.user) return json({ error: "Sign in required" }, 401);
      const weekId = String(body.week_id ?? "");
      if (!/^\d{4}-W\d{2}$/.test(weekId)) return json({ error: "Bad week" }, 400);
      const { data: wk } = await admin.from("game_weeks").select("status").eq("id", weekId).maybeSingle();
      if (wk?.status !== "published") return json({ error: "Not published" }, 400);
      const path = cupCardPath(weekId);
      const { data: existing } = await admin.storage.from("spiders").list("cup-cards", { search: path.split("/")[1] });
      if (existing?.length) return json({ ok: true, existed: true });
      const bytes = Uint8Array.from(atob(String(body.image ?? "")), (c) => c.charCodeAt(0));
      if (bytes.length < 1000 || bytes.length > 1_500_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: "Bad image" }, 400);
      await admin.storage.from("spiders").upload(path, bytes, { contentType: "image/jpeg", upsert: false });
      return json({ ok: true });
    }

    const adminId = await requireAdmin(req, admin);
    if (!adminId) return json({ error: "Admins only" }, 403);

    switch (action) {
      case "run_test": {
        const id = await resetTest(admin);
        const real = await ensureOpenWeek(admin);
        const { data: realWeek } = await admin.from("game_weeks").select("*").eq("id", real.id).single();
        await admin.from("game_weeks").insert({
          id, starts_at: realWeek.starts_at, locks_at: new Date().toISOString(), status: "open", is_test: true,
          display_name: `Test · ${weekLabel(realWeek.starts_at, realWeek.display_name)}`,
        });
        const week = await runPipeline(admin, id, real.id);
        return json({ ok: true, week });
      }
      case "reset_test": return json({ ok: true, deleted: await resetTest(admin) });
      case "set_display_name": {
        const name = typeof body.display_name === "string" ? body.display_name.trim().slice(0, 60) : "";
        if (typeof body.week_id !== "string") return json({ error: "week_id required" }, 400);
        await admin.from("game_weeks").update({ display_name: name || null }).eq("id", body.week_id);
        return json({ ok: true });
      }
      case "run_now": {
        // Force-run the pipeline for an overdue real week (same as the hourly job).
        return json({ ok: true, ...(await tick(admin)) });
      }
      case "email_status": return json(await emailStatus(admin));
      case "email_preview":
      case "email_test": {
        const what: Sample = { which: body.which, first: body.first === true };
        if (!["weekly", ...DESIGNS].includes(what.which)) return json({ error: "Unknown email" }, 400);
        try {
          return json(action === "email_test" ? { ok: true, ...(await sendTest(admin, what, adminId)) } : { ok: true, ...(await sample(admin, what, adminId)).mail });
        } catch (e) {
          return json({ ok: false, error: String((e as Error).message ?? e) });
        }
      }
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    console.error("weekly-tournament error", e);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
