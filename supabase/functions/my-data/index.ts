// A player's own data: a copy of it, or deleting all of it. An admin can do either for a player who writes in.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { copyOf, deletePlayer, Refused } from "../_shared/player-data.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const isDemo = (email?: string | null) => !!email && /^demo\+.*@spiderleague\.com$/i.test(email);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const { data: who } = token ? await db.auth.getUser(token) : { data: null };
    const me = who?.user;
    if (!me) return json({ error: "Log in first." }, 401);
    const body = await req.json().catch(() => ({}));

    if (body.action === "copy" || body.action === "delete") {
      if (isDemo(me.email)) return json({ error: "The demo has nothing of yours to keep or delete." }, 400);
      if (body.action === "copy") return json(await copyOf(db, me.id));
      if (body.confirm !== "DELETE") return json({ error: "Type DELETE to confirm." }, 400);
      return json({ ok: true, ...(await deletePlayer(db, me.id, false)) });
    }

    const { data: role } = await db.from("user_roles").select("role").eq("user_id", me.id).eq("role", "admin").maybeSingle();
    if (!role) return json({ error: "Admins only." }, 403);
    // The email comes with every admin request, so a wrong id can never delete the wrong person.
    const { data: player, error } = await db.rpc("find_player", { p_email: String(body.email ?? "") });
    if (error) throw error;
    if (!player) return json({ error: "Nobody has an account with that email." }, 404);
    if (body.action === "admin_find") return json({ player });
    if (body.user_id !== player.id) return json({ error: "Look the player up again first." }, 409);
    if (body.action === "admin_copy") return json(await copyOf(db, player.id));
    if (body.action === "admin_delete") return json({ ok: true, ...(await deletePlayer(db, player.id, true)) });
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.message }, 400);
    console.error("my-data error:", e);
    return json({ error: "That didn't work. Try again in a moment." }, 500);
  }
});
