// Weekday sparring: three matches a day, small capped attribute gains for a win.
// The server picks the opponents, plays the match and writes the result. Nothing is taken from the loser.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { SPARRING, STARTER_IMAGE_PATTERN, STAT_KEYS, isStarterSpider } from "../_shared/tournament-config.ts";
import { difficultyOf, pickOpponents, roomToGrow, spar, sparringClock, statsOf, totalGain, type Gains, type SparSpider } from "../_shared/sparring.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = "id, owner_id, nickname, species, image_url, power_score, rarity, hit_points, damage, speed, defense, venom, webcraft, created_at, updated_at, is_approved";

type Row = SparSpider & { rarity: string; created_at: string; updated_at: string; is_approved: boolean };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Sign in to spar." }, 401);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: who } = await db.auth.getUser(auth.slice(7));
    const userId = who?.user?.id;
    if (!userId) return json({ error: "Your session expired. Sign in again to spar." }, 401);

    const body = await req.json().catch(() => ({}));
    const now = new Date();
    const clock = sparringClock(now);
    const prefix = `spar:${clock.day}:`;

    const { data: todayRows, error: todayErr } = await db.from("spider_skirmishes")
      .select("id, idempotency_key, rewards").eq("initiator_user_id", userId).like("idempotency_key", `${prefix}%`);
    if (todayErr) throw todayErr;
    const usedToday = todayRows?.length ?? 0;

    /** Points already earned by these spiders, this week and ever. */
    const earned = async (ids: string[]) => {
      const out = new Map(ids.map((id) => [id, { week: 0, ever: 0 }]));
      if (!ids.length) return out;
      const { data, error } = await db.from("spider_skirmishes").select("player_spider_id, rewards, created_at")
        .in("player_spider_id", ids).like("idempotency_key", "spar:%");
      if (error) throw error;
      for (const r of data ?? []) {
        const e = out.get(r.player_spider_id)!;
        const n = totalGain((r.rewards as any)?.gains as Gains);
        e.ever += n;
        if (new Date(r.created_at) >= clock.weekFrom) e.week += n;
      }
      return out;
    };

    if (body.action === "state") {
      const { data: mine, error } = await db.from("spiders").select(COLS).eq("owner_id", userId).eq("is_approved", true)
        .not("image_url", "like", STARTER_IMAGE_PATTERN).order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      // Someone arriving from an older spider's page expects to find that spider here.
      if (UUID.test(String(body.include ?? "")) && !mine?.some((s: any) => s.id === body.include)) {
        const { data: extra } = await db.from("spiders").select(COLS).eq("id", body.include).eq("owner_id", userId).eq("is_approved", true).not("image_url", "like", STARTER_IMAGE_PATTERN).maybeSingle();
        if (extra) mine?.unshift(extra);
      }
      const points = await earned((mine ?? []).map((s: any) => s.id));
      return json({
        perDay: SPARRING.PER_DAY, left: Math.max(0, SPARRING.PER_DAY - usedToday), resetsAt: clock.resetsAt.toISOString(),
        weekFrom: clock.weekFrom.toISOString(), maxPerWeek: SPARRING.MAX_GAIN_PER_WEEK,
        spiders: (mine ?? []).map((s: any) => ({ ...s, gained: points.get(s.id)!.week, room: roomToGrow(points.get(s.id)!.week, points.get(s.id)!.ever) })),
      });
    }

    const spiderId = String(body.spider_id ?? "");
    if (!UUID.test(spiderId)) return json({ error: "Choose one of your spiders." }, 400);
    const { data: mineRow } = await db.from("spiders").select(COLS).eq("id", spiderId).maybeSingle();
    const mine = mineRow as Row | null;
    if (!mine || mine.owner_id !== userId || !mine.is_approved) return json({ error: "Choose one of your spiders." }, 404);
    if (isStarterSpider(mine)) return json({ error: "Starter spiders can't spar. Catch a spider of your own first." }, 409);

    const offer = async () => {
      const { data: rows, error } = await db.from("spiders").select(COLS).eq("is_approved", true).neq("owner_id", userId)
        .not("image_url", "like", STARTER_IMAGE_PATTERN)
        .gte("power_score", Math.floor(mine.power_score * 0.75)).lte("power_score", Math.ceil(mine.power_score * 1.35)).order("id").limit(400);
      if (error) throw error;
      const owners = [...new Set((rows ?? []).map((r: any) => r.owner_id))];
      const names = new Map<string, string>();
      for (let i = 0; i < owners.length; i += 100) {
        const { data: ps } = await db.from("profiles").select("id, display_name, is_demo").in("id", owners.slice(i, i + 100));
        for (const p of ps ?? []) if (!p.is_demo) names.set(p.id, p.display_name || "A player");
      }
      const pool = (rows ?? []).filter((r: any) => names.has(r.owner_id)) as Row[];
      return pickOpponents(mine, pool, `${userId}:${mine.id}:${clock.day}:${usedToday}`).map((o) => ({ ...o, owner: names.get(o.spider.owner_id)! }));
    };

    if (body.action === "opponents") {
      return json({ left: Math.max(0, SPARRING.PER_DAY - usedToday), opponents: (await offer()).map((o) => ({ ...o.spider, difficulty: o.difficulty, owner_name: o.owner })) });
    }

    if (body.action === "fight") {
      const requestId = String(body.request_id ?? "");
      const opponentId = String(body.opponent_id ?? "");
      if (!UUID.test(requestId) || !UUID.test(opponentId)) return json({ error: "Choose an opponent." }, 400);
      // A repeated tap or retry gets the first result back.
      const repeat = todayRows?.find((r: any) => r.rewards?.request_id === requestId);
      if (repeat) return json({ ...(repeat.rewards as any).result, left: Math.max(0, SPARRING.PER_DAY - usedToday) });
      if (usedToday >= SPARRING.PER_DAY) return json({ error: "That's all your sparring for today. You get three more after midnight Pacific.", code: "NONE_LEFT", resetsAt: clock.resetsAt.toISOString() }, 429);

      const choice = (await offer()).find((o) => o.spider.id === opponentId);
      if (!choice) return json({ error: "That opponent has moved on. Here are your current options.", code: "STALE" }, 409);
      const theirs = choice.spider as Row;
      const e = (await earned([mine.id])).get(mine.id)!;
      const seed = crypto.randomUUID();
      const out = spar(mine, theirs, seed, roomToGrow(e.week, e.ever));
      const gained = totalGain(out.gains);
      const result = {
        won: out.won, score: out.score, rounds: out.rounds, commentary: out.commentary, gains: out.gains,
        gained: e.week + gained, room: roomToGrow(e.week + gained, e.ever + gained),
        power_before: mine.power_score, power_after: mine.power_score + gained, difficulty: difficultyOf(mine.power_score, theirs.power_score),
        spider_id: mine.id, opponent: { id: theirs.id, nickname: theirs.nickname, species: theirs.species, image_url: theirs.image_url, power_score: theirs.power_score, owner_name: choice.owner },
      };

      // The unique (player, key) index is what enforces three a day, even for simultaneous taps.
      let slotId: string | null = null;
      for (let n = usedToday + 1; n <= SPARRING.PER_DAY && !slotId; n++) {
        const { data, error } = await db.from("spider_skirmishes").insert({
          initiator_user_id: userId, player_spider_id: mine.id, opponent_spider_id: theirs.id,
          winner_side: out.won ? "A" : "B", winner_spider_id: out.won ? mine.id : theirs.id,
          matchup_score: Math.round((mine.power_score / Math.max(1, theirs.power_score)) * 100), rng_seed: seed,
          turn_log: out.rounds, rewards: { request_id: requestId, gains: out.gains, result }, idempotency_key: `${prefix}${n}`,
          player_spider_snapshot: { nickname: mine.nickname, species: mine.species, image_url: mine.image_url, power_score: mine.power_score, stats: statsOf(mine) },
          opponent_spider_snapshot: { nickname: theirs.nickname, species: theirs.species, image_url: theirs.image_url, power_score: theirs.power_score, stats: statsOf(theirs), owner_name: choice.owner },
        }).select("id").single();
        if (data) slotId = data.id;
        else if (error?.code !== "23505") throw error;
      }
      if (!slotId) return json({ error: "That's all your sparring for today. You get three more after midnight Pacific.", code: "NONE_LEFT", resetsAt: clock.resetsAt.toISOString() }, 429);

      if (gained > 0) {
        let saved = false;
        let row: Row = mine;
        for (let i = 0; i < 3 && !saved; i++) {
          const patch: Record<string, number> = { power_score: row.power_score + gained };
          for (const k of STAT_KEYS) if (out.gains[k]) patch[k] = Math.min(100, row[k] + out.gains[k]!);
          const { data } = await db.from("spiders").update(patch).eq("id", mine.id).eq("owner_id", userId).eq("updated_at", row.updated_at).select("id");
          saved = !!data?.length;
          if (!saved) {
            const { data: fresh } = await db.from("spiders").select(COLS).eq("id", mine.id).eq("owner_id", userId).maybeSingle();
            if (!fresh) break;
            row = fresh as Row;
          }
        }
        if (!saved) {
          // Never record points the spider didn't get: give the match back instead.
          await db.from("spider_skirmishes").delete().eq("id", slotId);
          return json({ error: "Your result didn't save, so this match doesn't count. Try again." }, 503);
        }
      }
      return json({ ...result, left: Math.max(0, SPARRING.PER_DAY - usedToday - 1) });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error("spar error", e);
    return json({ error: "Sparring isn't available right now. Try again in a minute." }, 500);
  }
});
