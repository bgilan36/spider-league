// Weekday sparring: three matches a day, small capped attribute gains for a win.
// The server picks the opponents, rolls every die and writes the result. Nothing is taken from the loser.
// A match is saved the moment it starts, as a loss that isn't final yet, so leaving can't buy a new roll
// and a dropped connection can be picked up again.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { SPARRING, STARTER_IMAGE_PATTERN, STAT_KEYS, isStarterSpider } from "../_shared/tournament-config.ts";
import { act, startFight, GUARDS, MOVES, type FightState, type Guard, type Move, type Timing } from "../_shared/spar-fight.ts";
import { difficultyOf, earnsPoints, gainsFromFight, pickOpponents, roomToGrow, spar, sparringClock, statsOf, totalGain, type Gains, type SparSpider } from "../_shared/sparring.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = "id, owner_id, nickname, species, image_url, power_score, rarity, hit_points, damage, speed, defense, venom, webcraft, created_at, updated_at, is_approved";

/** Never seeded and never stored: a player can read their own match row. */
const dice = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

type Row = SparSpider & { rarity: string; created_at: string; updated_at: string; is_approved: boolean };

/** What the match screen needs. Dice come back only after they've been rolled. */
const liveView = (row: any) => ({ fight_id: row.id, turn: row.rewards.turn, fight: row.rewards.fight as FightState, mine: row.rewards.mine, opponent: row.rewards.opponent, difficulty: row.rewards.difficulty, no_points: !!row.rewards.no_points });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Log in to spar." }, 401);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: who } = await db.auth.getUser(auth.slice(7));
    const userId = who?.user?.id;
    if (!userId) return json({ error: "You've been logged out. Log in again to spar." }, 401);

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

    /** Adds earned points without trampling another change to the same spider. */
    const addPoints = async (id: string, gains: Gains): Promise<boolean> => {
      for (let i = 0; i < 3; i++) {
        const { data } = await db.from("spiders").select(COLS).eq("id", id).eq("owner_id", userId).maybeSingle();
        const row = data as Row | null;
        if (!row) return false;
        const patch: Record<string, number> = { power_score: row.power_score + totalGain(gains) };
        for (const k of STAT_KEYS) if (gains[k]) patch[k] = Math.min(100, row[k] + gains[k]!);
        const { data: done } = await db.from("spiders").update(patch).eq("id", id).eq("owner_id", userId).eq("updated_at", row.updated_at).select("id");
        if (done?.length) return true;
      }
      return false;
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
      const open = todayRows?.find((r: any) => r.rewards?.status === "live");
      return json({
        live: open ? liveView(open) : null,
        perDay: SPARRING.PER_DAY, left: Math.max(0, SPARRING.PER_DAY - usedToday), resetsAt: clock.resetsAt.toISOString(),
        weekFrom: clock.weekFrom.toISOString(), maxPerWeek: SPARRING.MAX_GAIN_PER_WEEK,
        today: (todayRows ?? []).filter((r: any) => r.rewards?.status !== "live").sort((a: any, b: any) => a.idempotency_key.localeCompare(b.idempotency_key)).map((r: any) => {
          const w = r.rewards, opp = w?.opponent ?? w?.result?.opponent;
          return { id: r.id, won: !!w?.result?.won, gained: totalGain(w?.gains as Gains), opponent: opp ? { id: opp.id, nickname: opp.nickname, image_url: opp.image_url } : null };
        }),
        spiders: (mine ?? []).map((s: any) => ({ ...s, gained: points.get(s.id)!.week, room: roomToGrow(points.get(s.id)!.week, points.get(s.id)!.ever) })),
      });
    }

    if (body.action === "act") {
      const fightId = String(body.fight_id ?? "");
      const turn = Number(body.turn);
      const timing = Number(body.timing);
      const move = MOVES.includes(body.move) ? body.move as Move : undefined;
      const guard = GUARDS.includes(body.guard) ? body.guard as Guard : undefined;
      if (!UUID.test(fightId) || !Number.isInteger(turn) || ![0, 1, 2].includes(timing) || (!move && !guard)) return json({ error: "Choose a move." }, 400);
      const { data: row, error } = await db.from("spider_skirmishes").select("id, player_spider_id, created_at, rewards, turn_log").eq("id", fightId).eq("initiator_user_id", userId).maybeSingle();
      if (error) throw error;
      const r = row?.rewards as any;
      if (!row || !r?.fight) return json({ error: "That match is over." }, 404);
      // The same turn sent twice gets the same dice back.
      if (r.last?.turn === turn) return json({ ...liveView(row), events: r.last.events, result: r.result ?? null });
      if (r.status !== "live" || r.turn !== turn) return json({ error: "The match moved on. Here's where it stands.", code: "STALE", ...liveView(row), result: r.result ?? null }, 409);
      const phase = (r.fight as FightState).phase;
      if ((phase === "attack" && !move) || (phase === "defend" && !guard)) return json({ error: "Choose a move." }, 400);

      const { state, events } = act(r.fight, { move, guard, timing: timing as Timing }, dice);
      const next: any = { ...r, turn: turn + 1, fight: state, last: { turn, events } };
      const change: any = { rewards: next, turn_log: [...(Array.isArray(row.turn_log) ? row.turn_log : []), ...events] };
      let gained = 0;
      if (state.phase === "over") {
        const won = state.foe.hp <= 0;
        const { data: now } = await db.from("spiders").select(COLS).eq("id", row.player_spider_id).maybeSingle();
        const e = (await earned([row.player_spider_id])).get(row.player_spider_id)!;
        const gains: Gains = won && now && !r.no_points ? gainsFromFight(now as Row, state, r.difficulty === "tougher", roomToGrow(e.week, e.ever)) : {};
        gained = totalGain(gains);
        next.status = "done";
        next.gains = gains;
        next.result = { won, gains, rounds: state.round, power_before: (now as any)?.power_score ?? r.mine.power_score, power_after: ((now as any)?.power_score ?? r.mine.power_score) + gained, room: roomToGrow(e.week + gained, e.ever + gained), no_points: !!r.no_points };
        change.winner_side = won ? "A" : "B";
        change.winner_spider_id = won ? row.player_spider_id : r.opponent.id;
      }
      // Only one request can move the match on from this turn.
      const { data: saved, error: saveErr } = await db.from("spider_skirmishes").update(change).eq("id", fightId).eq("rewards->>turn", String(turn)).select("id");
      if (saveErr) throw saveErr;
      if (!saved?.length) {
        const { data: fresh } = await db.from("spider_skirmishes").select("id, rewards").eq("id", fightId).maybeSingle();
        const f = fresh?.rewards as any;
        if (f?.last?.turn === turn) return json({ ...liveView(fresh), events: f.last.events, result: f.result ?? null });
        return json({ error: "The match moved on. Try that again.", code: "STALE" }, 409);
      }
      if (gained > 0 && !(await addPoints(row.player_spider_id, next.gains))) {
        // Never record points the spider didn't get.
        next.gains = {};
        next.result = { ...next.result, gains: {}, power_after: next.result.power_before };
        await db.from("spider_skirmishes").update({ rewards: next }).eq("id", fightId);
      }
      return json({ ...liveView({ id: fightId, rewards: next }), events, result: next.result ?? null });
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

    /** Someone else's spider, picked from its own page. Any approved catch by a real player will do. */
    const challenge = async (id: string) => {
      const { data } = await db.from("spiders").select(COLS).eq("id", id).eq("is_approved", true).neq("owner_id", userId).gt("power_score", 0).maybeSingle();
      const spider = data as Row | null;
      if (!spider || isStarterSpider(spider)) return undefined;
      const { data: p } = await db.from("profiles").select("display_name, is_demo").eq("id", spider.owner_id).maybeSingle();
      if (!p || p.is_demo) return undefined;
      return { spider, difficulty: difficultyOf(mine.power_score, spider.power_score), owner: p.display_name || "A player", noPoints: !earnsPoints(mine.power_score, spider.power_score) };
    };

    if (body.action === "opponents") {
      return json({ left: Math.max(0, SPARRING.PER_DAY - usedToday), opponents: (await offer()).map((o) => ({ ...o.spider, difficulty: o.difficulty, owner_name: o.owner })) });
    }

    if (body.action === "start") {
      const requestId = String(body.request_id ?? "");
      const opponentId = String(body.opponent_id ?? "");
      if (!UUID.test(requestId) || !UUID.test(opponentId)) return json({ error: "Choose an opponent." }, 400);
      // A repeated tap gets the same match, and one match has to end before the next begins.
      const open = todayRows?.find((r: any) => r.rewards?.request_id === requestId || r.rewards?.status === "live");
      if (open) return json({ ...liveView(open), result: (open.rewards as any).result ?? null });
      if (usedToday >= SPARRING.PER_DAY) return json({ error: "That's all your sparring for today. You get three more after midnight Pacific.", code: "NONE_LEFT", resetsAt: clock.resetsAt.toISOString() }, 429);
      // Either one of the three on offer, or a spider the player went and found (`direct`).
      const choice: { spider: SparSpider; difficulty: string; owner: string; noPoints?: boolean } | undefined = (await offer()).find((o) => o.spider.id === opponentId) ?? (body.direct === true ? await challenge(opponentId) : undefined);
      if (!choice) return json({ error: body.direct === true ? "That spider can't spar right now." : "That opponent has moved on. Here are your current options.", code: "STALE" }, 409);
      const theirs = choice.spider as Row;
      const brief = (s: Row) => ({ id: s.id, nickname: s.nickname, species: s.species, image_url: s.image_url, power_score: s.power_score });
      const rewards = {
        status: "live", request_id: requestId, turn: 0, gains: {}, difficulty: choice.difficulty, no_points: !!choice.noPoints,
        fight: startFight(statsOf(mine), statsOf(theirs), dice), mine: brief(mine), opponent: { ...brief(theirs), owner_name: choice.owner },
      };
      // The unique (player, key) index is what enforces three a day, even for simultaneous taps.
      for (let n = usedToday + 1; n <= SPARRING.PER_DAY; n++) {
        const { data, error } = await db.from("spider_skirmishes").insert({
          initiator_user_id: userId, player_spider_id: mine.id, opponent_spider_id: theirs.id, winner_side: "B", winner_spider_id: theirs.id,
          matchup_score: Math.round((mine.power_score / Math.max(1, theirs.power_score)) * 100), rng_seed: "rolled live", turn_log: [], rewards, idempotency_key: `${prefix}${n}`,
          player_spider_snapshot: { ...brief(mine), stats: statsOf(mine) }, opponent_spider_snapshot: { ...brief(theirs), stats: statsOf(theirs), owner_name: choice.owner },
        }).select("id, rewards").single();
        if (data) return json({ ...liveView(data), result: null });
        if (error?.code !== "23505") throw error;
        // Two taps at once: the other one made the match, so join it.
        const { data: twin } = await db.from("spider_skirmishes").select("id, rewards").eq("initiator_user_id", userId).eq("idempotency_key", `${prefix}${n}`).maybeSingle();
        if ((twin?.rewards as any)?.status === "live") return json({ ...liveView(twin), result: null });
      }
      return json({ error: "That's all your sparring for today. You get three more after midnight Pacific.", code: "NONE_LEFT", resetsAt: clock.resetsAt.toISOString() }, 429);
    }

    // For pages opened before the dice fights shipped. Safe to remove once those are gone.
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

      if (gained > 0 && !(await addPoints(mine.id, out.gains))) {
        // Never record points the spider didn't get: give the match back instead.
        await db.from("spider_skirmishes").delete().eq("id", slotId);
        return json({ error: "Your result didn't save, so this match doesn't count. Try again." }, 503);
      }
      return json({ ...result, left: Math.max(0, SPARRING.PER_DAY - usedToday - 1) });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error("spar error", e);
    return json({ error: "Sparring isn't available right now. Try again in a minute." }, 500);
  }
});
