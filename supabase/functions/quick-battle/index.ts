import { TOURNAMENT } from "../_shared/tournament-config.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { findBattleByKey, isDemoUser, loadPlayerSpider, pickOpponent, validateOpponent } from "../_shared/matchmaking.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function capDamageForTurn(damage: number, defenderHp: number, turnCount: number, maxTurns: number): number {
  if (defenderHp <= 0 || damage <= 0) return 0;
  if (turnCount >= maxTurns) return Math.min(damage, defenderHp);
  const maxChunk = Math.max(1, Math.floor(defenderHp * (turnCount <= 4 ? 0.35 : 0.55)));
  return Math.min(damage, maxChunk, Math.max(1, defenderHp - 1));
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (!TOURNAMENT.DIRECT_BATTLES_ENABLED) return new Response(JSON.stringify({ error: "Direct battles are paused. Enter the weekly Global Cup instead.", code: "WEEKLY_CUP_ONLY" }), {
    status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Validate JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userSupabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await userSupabase.auth.getUser(token);
    if (claimsError || !claimsData?.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userId = claimsData.user.id;
    const now = new Date().toISOString();

    // Parse request body for optional spiderId and private league scope
    let requestedSpiderId: string | null = null;
    let leagueId: string | null = null;
    let requestedOpponentSpiderId: string | null = null;
    let requestedOpponentUserId: string | null = null;
    let bindOpponent = false;
    let idempotencyKey: string | null = null;
    try {
      const body = await req.json();
      requestedSpiderId = body?.spiderId || null;
      leagueId = body?.leagueId || null;
      requestedOpponentSpiderId = body?.opponentSpiderId || null;
      requestedOpponentUserId = body?.opponentUserId || null;
      bindOpponent = body?.bindOpponent === true;
      idempotencyKey = typeof body?.idempotencyKey === "string" && /^[A-Za-z0-9-]{8,80}$/.test(body.idempotencyKey)
        ? body.idempotencyKey : null;
    } catch { /* no body */ }

    let leagueOpponentOwnerIds: string[] | null = null;
    if (leagueId) {
      const { data: membership, error: membershipError } = await supabase
        .from("private_league_members")
        .select("user_id")
        .eq("league_id", leagueId);

      if (membershipError) throw membershipError;

      const isMember = membership?.some((member: any) => member.user_id === userId);
      if (!isMember) {
        return new Response(JSON.stringify({ error: "You are not a member of this pod." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      leagueOpponentOwnerIds = (membership || [])
        .map((member: any) => member.user_id)
        .filter((memberId: string) => memberId !== userId);

      if (leagueOpponentOwnerIds.length === 0) {
        return new Response(JSON.stringify({ error: "Invite at least one friend before starting a pod battle." }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const json = (obj: unknown) => new Response(JSON.stringify(obj),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const existingByKey = await findBattleByKey(supabase, userId, idempotencyKey);
    if (existingByKey) return json({ success: true, battleId: existingByKey, resumed: true });

    const playerSpider = await loadPlayerSpider(supabase, userId, requestedSpiderId);
    if (!playerSpider) {
      return json({ error: "No eligible spiders available. Your spider may be on cooldown or expired.", code: "PLAYER_INELIGIBLE" });
    }

    let opponent: any = null;
    if (requestedOpponentSpiderId) {
      const v = await validateOpponent(supabase, userId, requestedOpponentSpiderId, leagueOpponentOwnerIds);
      if (v.opponent) opponent = v.opponent;
      else if (bindOpponent) return json({ error: v.reason, code: "MATCHUP_INVALID", reason: v.reason });
    }
    if (!opponent && requestedOpponentUserId && requestedOpponentUserId !== userId &&
        (!leagueOpponentOwnerIds || leagueOpponentOwnerIds.includes(requestedOpponentUserId))) {
      const { data } = await supabase.from("spiders").select("*")
        .eq("owner_id", requestedOpponentUserId).eq("is_approved", true)
        .gt("eligible_until", now).order("power_score", { ascending: false }).limit(1);
      if (data?.[0] && !(await isDemoUser(supabase, requestedOpponentUserId))) opponent = data[0];
    }
    if (!opponent) opponent = await pickOpponent(supabase, userId, playerSpider, leagueOpponentOwnerIds);
    if (!opponent) return json({ error: "No opponent spiders available right now.", code: "NO_OPPONENT" });
    const playerIsDemo = await isDemoUser(supabase, userId);

    // Create challenge (training, auto-accepted)
    const { data: challengeData, error: challengeError } = await supabase
      .from("battle_challenges")
      .insert({
        challenger_id: userId,
        challenger_spider_id: playerSpider.id,
        accepter_id: opponent.owner_id,
        accepter_spider_id: opponent.id,
        status: "ACCEPTED",
        is_all_or_nothing: false,
        challenge_message: leagueId ? "Pod Quick Battle" : "Quick Battle",
        league_id: leagueId,
      })
      .select("id")
      .single();

    if (challengeError) throw challengeError;

    // Create battle
    const { data: battleData, error: battleError } = await supabase
      .from("battles")
      .insert({
        challenge_id: challengeData.id,
        stakes_type: "training",
        team_a: { userId, spider: playerSpider },
        team_b: { userId: opponent.owner_id, spider: opponent },
        current_turn_user_id: userId,
        p1_current_hp: playerSpider.hit_points,
        p2_current_hp: opponent.hit_points,
        is_active: true,
        rng_seed: Math.random().toString(36).substring(7),
        league_id: leagueId,
        idempotency_key: idempotencyKey,
        is_demo: playerIsDemo,
      })
      .select("id")
      .single();

    if (battleError) {
      const raced = await findBattleByKey(supabase, userId, idempotencyKey);
      if (raced) {
        await supabase.from("battle_challenges").delete().eq("id", challengeData.id);
        return json({ success: true, battleId: raced, resumed: true });
      }
      throw battleError;
    }

    // Update challenge with battle_id
    await supabase
      .from("battle_challenges")
      .update({ battle_id: battleData.id })
      .eq("id", challengeData.id);

    // Run the battle simulation inline (similar to auto-battle).
    // Stop the moment one spider is KO'd so we never end with both at 0 HP.
    const state = { p1_hp: playerSpider.hit_points, p2_hp: opponent.hit_points, turns: [] as any[] };
    let turnCount = 0;
    let currentTurnUser = userId;
    const maxTurns = 12;
    const rollDice = () => Math.floor(Math.random() * 20) + 1;

    while (state.p1_hp > 0 && state.p2_hp > 0 && turnCount < maxTurns) {
      turnCount++;
      const isP1Turn = currentTurnUser === userId;
      const attacker = isP1Turn ? playerSpider : opponent;
      const defender = isP1Turn ? opponent : playerSpider;
      const defenderHp = isP1Turn ? state.p2_hp : state.p1_hp;

      const attackerDice = rollDice();
      const defenderDice = rollDice();
      const rand = Math.random();
      let actionType: string;
      let damage = 0;
      let isCritical = false;
      let dodged = false;

      if (rand < 0.75) {
        actionType = "attack";
        const baseDamage = Math.floor(attacker.damage * 0.26) + Math.floor(attackerDice / 4);
        const defense = Math.floor(defender.defense / 10) + (defenderDice > 17 ? 2 : 0);
        if (defenderDice >= 19 && attackerDice < 20) { damage = 0; dodged = true; }
        else {
          const minDmg = Math.max(1, Math.floor(defender.hit_points * 0.06));
          damage = Math.max(minDmg, baseDamage - defense);
          if (attackerDice === 20) { damage = Math.floor(damage * 1.6); isCritical = true; }
        }
      } else {
        actionType = "special";
        const baseDamage = Math.floor(attacker.venom * 0.3) + Math.floor(attackerDice / 4);
        const defense = Math.floor(defender.defense / 11) + (defenderDice > 18 ? 2 : 0);
        if (defenderDice === 20 && attackerDice < 19) { damage = 0; dodged = true; }
        else {
          const minDmg = Math.max(1, Math.floor(defender.hit_points * 0.09));
          damage = Math.max(minDmg, baseDamage - defense);
          if (attackerDice >= 19) { damage = Math.floor(damage * 1.45); isCritical = true; }
        }
      }

      // Cap damage to remaining HP so the displayed damage equals the bar delta.
      damage = capDamageForTurn(damage, defenderHp, turnCount, maxTurns);
      const newDefenderHp = defenderHp - damage;
      if (isP1Turn) state.p2_hp = newDefenderHp; else state.p1_hp = newDefenderHp;

      await supabase.from("battle_turns").insert({
        battle_id: battleData.id,
        turn_index: turnCount,
        actor_user_id: currentTurnUser,
        action_type: actionType,
        action_payload: {},
        result_payload: { action: actionType, damage, new_defender_hp: newDefenderHp, attacker_name: attacker.nickname, defender_name: defender.nickname, is_critical: isCritical, dodged },
      });

      currentTurnUser = currentTurnUser === userId ? opponent.owner_id : userId;
    }

    // Determine winner
    let winner: string;
    let winnerUser: string;
    if (state.p1_hp > state.p2_hp) { winner = "A"; winnerUser = userId; }
    else if (state.p2_hp > state.p1_hp) { winner = "B"; winnerUser = opponent.owner_id; }
    else { winner = playerSpider.power_score >= opponent.power_score ? "A" : "B"; winnerUser = winner === "A" ? userId : opponent.owner_id; }

    const loserUser = winnerUser === userId ? opponent.owner_id : userId;

    // Update battle as complete
    await supabase.from("battles").update({
      winner, is_active: false, turn_count: turnCount,
      p1_current_hp: state.p1_hp, p2_current_hp: state.p2_hp,
    }).eq("id", battleData.id);

    // Resolve challenge (uses updated RPC that handles training vs all-or-nothing)
    const { error: resolveError } = await supabase.rpc("resolve_battle_challenge", {
      challenge_id: challengeData.id,
      winner_user_id: winnerUser,
      loser_user_id: loserUser,
      battle_id_param: battleData.id,
    });

    if (resolveError) {
      console.error("Resolve error:", resolveError);
    }

    // Award badges
    await supabase.rpc("award_badges_for_user", { user_id_param: winnerUser });

    return new Response(JSON.stringify({
      success: true,
      battleId: battleData.id,
      winner: winnerUser,
      stakesType: "training",
      leagueId,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (error: any) {
    console.error("Quick-battle error:", error);
    return new Response(JSON.stringify({ error: 'An internal error occurred. Please try again.' }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
