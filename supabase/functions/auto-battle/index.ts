import { TOURNAMENT } from "../_shared/tournament-config.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BattleState {
  p1_hp: number;
  p2_hp: number;
  turns: any[];
}

function capDamageForTurn(damage: number, defenderHp: number, turnCount: number, maxTurns: number): number {
  if (defenderHp <= 0 || damage <= 0) return 0;
  if (turnCount >= maxTurns) return Math.min(damage, defenderHp);
  const maxChunk = Math.max(1, Math.floor(defenderHp * (turnCount <= 4 ? 0.35 : 0.55)));
  return Math.min(damage, maxChunk, Math.max(1, defenderHp - 1));
}

// UUID validation regex
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

    // AUTHORIZATION: Validate JWT and get user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.log("Auto-battle: Missing or invalid Authorization header");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create a client with the user's token to validate it
    const userSupabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await userSupabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.log("Auto-battle: Invalid JWT token", claimsError);
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = claimsData.claims.sub;
    console.log("Auto-battle: Authenticated user:", userId);

    const body = await req.json();
    const { battleId } = body;

    // INPUT VALIDATION: Validate battleId is a valid UUID
    if (!battleId || typeof battleId !== 'string') {
      return new Response(
        JSON.stringify({ error: "battleId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!UUID_REGEX.test(battleId)) {
      return new Response(
        JSON.stringify({ error: "battleId must be a valid UUID" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch battle details
    const { data: battle, error: battleError } = await supabase
      .from("battles")
      .select("*")
      .eq("id", battleId)
      .single();

    if (battleError) throw battleError;

    const spider1 = battle.team_a.spider;
    const spider2 = battle.team_b.spider;
    const user1 = battle.team_a.userId;
    const user2 = battle.team_b.userId;
    const stakesType = battle.stakes_type || 'training';

    // AUTHORIZATION: Verify caller is a battle participant
    if (userId !== user1 && userId !== user2) {
      console.log("Auto-battle: User is not a battle participant", { userId, user1, user2 });
      return new Response(
        JSON.stringify({ error: "Not a battle participant" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Auto-battle: Participant verified, starting battle", { battleId, userId, stakesType });
    // Initialize battle state
    const state: BattleState = {
      p1_hp: spider1.hit_points,
      p2_hp: spider2.hit_points,
      turns: [],
    };

    let turnCount = 0;
    let currentTurnUser = user1;
    const maxTurns = 12; // Hard cap so a battle can never drag forever

    // Dice roll function (1-20)
    const rollDice = () => Math.floor(Math.random() * 20) + 1;

    // Run battle simulation — stop the moment one spider is KO'd so we never
    // end with BOTH spiders at 0 HP. Only one spider can reach 0, and only on
    // the final, decisive turn.
    while (state.p1_hp > 0 && state.p2_hp > 0 && turnCount < maxTurns) {
      turnCount++;
      const isP1Turn = currentTurnUser === user1;
      const attacker = isP1Turn ? spider1 : spider2;
      const defender = isP1Turn ? spider2 : spider1;
      const attackerHp = isP1Turn ? state.p1_hp : state.p2_hp;
      const defenderHp = isP1Turn ? state.p2_hp : state.p1_hp;

      // Roll dice for both attacker and defender
      const attackerDice = rollDice();
      const defenderDice = rollDice();
      
      // Choose action (75% attack, 25% special for more excitement)
      const rand = Math.random();
      let actionType: string;
      let damage = 0;
      let isCritical = false;
      let dodged = false;

      if (rand < 0.75) {
        actionType = "attack";
        const baseDamage = Math.floor(attacker.damage * 0.26) + Math.floor(attackerDice / 4);
        const defense = Math.floor(defender.defense / 10) + (defenderDice > 17 ? 2 : 0);
        
        // Dodge on defender rolling 19-20 and attacker not rolling 20
        if (defenderDice >= 19 && attackerDice < 20) {
          damage = 0;
          dodged = true;
        } else {
          const minDmg = Math.max(1, Math.floor(defender.hit_points * 0.06));
          damage = Math.max(minDmg, baseDamage - defense);
          
          // Critical hit on natural 20
          if (attackerDice === 20) {
            damage = Math.floor(damage * 1.6);
            isCritical = true;
          }
        }
      } else {
        actionType = "special";
        const baseDamage = Math.floor(attacker.venom * 0.3) + Math.floor(attackerDice / 4);
        const defense = Math.floor(defender.defense / 11) + (defenderDice > 18 ? 2 : 0);
        
        // Dodge on defender rolling 20
        if (defenderDice === 20 && attackerDice < 19) {
          damage = 0;
          dodged = true;
        } else {
          const minDmg = Math.max(1, Math.floor(defender.hit_points * 0.09));
          damage = Math.max(minDmg, baseDamage - defense);
          
          // Critical on 19-20 for special
          if (attackerDice >= 19) {
            damage = Math.floor(damage * 1.45);
            isCritical = true;
          }
        }
      }

      // Never overshoot the displayed HP — damage shown in the log always
      // equals the HP delta on the bar.
      damage = capDamageForTurn(damage, defenderHp, turnCount, maxTurns);
      const newDefenderHp = defenderHp - damage;

      // Update state
      if (isP1Turn) {
        state.p2_hp = newDefenderHp;
      } else {
        state.p1_hp = newDefenderHp;
      }

      // Determine special move description
      let specialMoveDescription = "";
      if (actionType === "special" && attacker.special_attacks && Array.isArray(attacker.special_attacks) && attacker.special_attacks.length > 0) {
        const randomSpecial = attacker.special_attacks[Math.floor(Math.random() * attacker.special_attacks.length)];
        specialMoveDescription = randomSpecial.name || "Venom Strike";
      }

      // Record turn
      const turnResult = {
        turn_index: turnCount,
        actor_user_id: currentTurnUser,
        action_type: actionType,
        action_payload: {},
        result_payload: {
          action: actionType,
          damage: damage,
          new_defender_hp: newDefenderHp,
          attacker_hp: attackerHp,
          attacker_name: attacker.nickname,
          defender_name: defender.nickname,
          special_move: specialMoveDescription,
          old_defender_hp: defenderHp,
          attacker_dice: attackerDice,
          defender_dice: defenderDice,
          is_critical: isCritical,
          dodged: dodged,
        },
      };

      state.turns.push(turnResult);

      // Insert turn into database
      await supabase.from("battle_turns").insert({
        battle_id: battleId,
        ...turnResult,
      });

      // Quick delay for real-time display (2 seconds per turn for suspense)
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Switch turn
      currentTurnUser = currentTurnUser === user1 ? user2 : user1;
    }

    // Determine winner
    let winner: string;
    let winnerUser: string;

    if (state.p1_hp > state.p2_hp) {
      winner = "A";
      winnerUser = user1;
    } else if (state.p2_hp > state.p1_hp) {
      winner = "B";
      winnerUser = user2;
    } else {
      // Tie - highest power score wins
      winner = spider1.power_score >= spider2.power_score ? "A" : "B";
      winnerUser = winner === "A" ? user1 : user2;
    }

    const loserUser = winnerUser === user1 ? user2 : user1;

    // Update battle as complete
    await supabase
      .from("battles")
      .update({
        winner: winner,
        is_active: false,
        turn_count: turnCount,
        p1_current_hp: state.p1_hp,
        p2_current_hp: state.p2_hp,
      })
      .eq("id", battleId);

    // If linked to challenge, resolve it using the updated RPC
    // (which handles training vs all-or-nothing stakes, streaks, cooldowns)
    if (battle.challenge_id) {
      const { error: resolveError } = await supabase.rpc('resolve_battle_challenge', {
        challenge_id: battle.challenge_id,
        winner_user_id: winnerUser,
        loser_user_id: loserUser,
        battle_id_param: battleId,
      });

      if (resolveError) {
        console.error('Resolve error:', resolveError);
        throw new Error(`Failed to resolve challenge: ${resolveError.message}`);
      }

      console.log('Battle challenge resolved successfully');

      // Award badges
      const { error: badgeError } = await supabase.rpc("award_badges_for_user", {
        user_id_param: winnerUser,
      });

      if (badgeError) {
        console.error('Badge award error:', badgeError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        battleId,
        winner: winnerUser,
        turns: state.turns.length,
        finalState: {
          p1_hp: state.p1_hp,
          p2_hp: state.p2_hp,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Auto-battle error:", error);
    return new Response(
      JSON.stringify({ error: 'An internal error occurred. Please try again.' }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
