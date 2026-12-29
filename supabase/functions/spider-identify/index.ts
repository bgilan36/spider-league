import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type {} from "../_shared/ai-gateway.types.ts";
import { cluesFrom, combineReadings, formatLocation, parseReading, speciesLabel, SPECIES_MIN, type Candidate, type Reading, type Verdict } from "../_shared/species-identification.ts";
import { ATTRIBUTE_KEYS, buildAttributes, rarityOf } from "../_shared/spider-attributes.ts";
import { comparisonRow, inBackground, lookQuietly, outsideUS } from "../_shared/quiet-look.ts";
import { chooseReaders, readPhoto, settleByCutoff, VisionError, type Reader } from "../_shared/vision.ts";
import refSpecies from "../_shared/spider-species.json" with { type: "json" };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

type RefSpecies = {
  slug: string; common_name: string; scientific_name: string; family: string; habitat: string; us_range: string;
  size_min_mm: number; size_max_mm: number; diagnostic_features: string; danger: string; harmful_reason: string | null;
  special_abilities: string[]; is_native: boolean; image_url: string | null; image_credit: string | null; wikipedia_url: string | null;
};
const REF_BY_SCI = new Map((refSpecies as unknown as RefSpecies[]).map((r) => [r.scientific_name.toLowerCase(), r]));

/** Facts from the field guide, for the species we have a page on. */
function refFacts(sci: string) {
  const r = REF_BY_SCI.get(sci.toLowerCase());
  if (!r) return null;
  return {
    slug: r.slug, habitat: r.habitat, range: r.us_range, sizeMm: [r.size_min_mm, r.size_max_mm],
    diagnosticFeatures: r.diagnostic_features, imageUrl: r.image_url, imageCredit: r.image_credit, wikipediaUrl: r.wikipedia_url,
  };
}

function dangerFrom(venom: number): "minimal" | "low" | "moderate" | "high" | "extreme" {
  return venom >= 97 ? "extreme" : venom >= 80 ? "high" : venom >= 50 ? "moderate" : venom >= 20 ? "low" : "minimal";
}
const HARM_NOTE: Record<string, string> = {
  extreme: "Bites from this group can be life-threatening. Keep well back and never handle it.",
  high: "Medically significant venom. Seek medical care if bitten.",
  moderate: "Bites can be painful and worth medical advice.",
};

const NICKNAME_ADJECTIVES = [
  "Shadow","Crimson","Iron","Silk","Night","Ember","Storm","Ghost","Venom","Glimmer",
  "Swift","Steel","Dark","Thunder","Frost","Cinder","Obsidian","Velvet","Rogue","Mystic",
  "Savage","Lunar","Solar","Phantom","Wicked","Onyx","Scarlet","Ivory","Jade","Cobalt",
  "Amber","Hollow","Wild","Feral","Silent","Brutal","Toxic","Arcane","Hex","Rune",
  "Vex","Grim","Bone","Ash","Blood","Twilight","Midnight","Eclipse","Nebula","Quantum",
  "Razor","Spectral","Hexed","Cursed","Sable","Crystal","Plasma","Neon","Chrome","Rust",
  "Bramble","Thistle","Nettle","Moss","Fern","Bog","Dune","Tundra","Marble","Granite",
  "Whisper","Echo","Pulse","Riot","Havoc","Doom","Fury","Wrath","Mercy","Grace",
], NICKNAME_NOUNS = [
  "Weaver","Stalker","Spinner","Fang","Crawler","Prowler","Skitter","Bite","Warden","Hunter",
  "Striker","Whisper","Reaper","Shade","Specter","Wraith","Drifter","Maven","Sentinel","Marauder",
  "Talon","Claw","Sting","Veil","Knot","Thread","Loom","Snare","Tangle","Vortex",
  "Husk","Shroud","Glyph","Sigil","Oracle","Herald","Pilgrim","Nomad","Voyager","Vagabond",
  "Jester","Knight","Baron","Duchess","Empress","Witch","Sorceress","Mage","Druid","Shaman",
  "Banshee","Goblin","Imp","Gremlin","Pixie","Sprite","Faun","Wisp","Mote","Cinder",
], MYTHIC_NAMES = [
  "Anansi","Arachne","Atropos","Charlotte","Morrigan","Nyx","Hecate","Lilith","Medusa","Selene",
  "Persephone","Banshee","Mothra","Shelob","Aragog","Ungoliant","Cthulhu","Loki","Hades","Cerberus",
  "Nidhogg","Tiamat","Echidna","Scylla","Charybdis","Mab","Titania","Morgana","Circe","Calypso",
], SINGLE_WORDS = [
  "Inkwell","Pepper","Domino","Pumpkin","Biscuit","Mocha","Cricket","Pebble","Marble","Truffle",
  "Hazel","Saffron","Clover","Juniper","Sage","Cypress","Onyx","Indigo","Cobweb","Bramble",
  "Twitch","Wiggle","Scuttle","Tippy","Boots","Mittens","Pickle","Noodle","Beanie","Sprout",
];

function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function generateNickname(usedNames: Set<string> = new Set()): string {
  const isUsed = (n: string) => usedNames.has(n.toLowerCase());
  for (let i = 0; i < 60; i++) {
    let candidate: string;
    const r = Math.random();
    if (r < 0.55) candidate = `${pick(NICKNAME_ADJECTIVES)}${pick(NICKNAME_NOUNS)}`;
    else if (r < 0.75) candidate = pick(SINGLE_WORDS);
    else if (r < 0.9) candidate = pick(MYTHIC_NAMES);
    else candidate = `${pick(NICKNAME_ADJECTIVES)} ${pick(MYTHIC_NAMES)}`;
    if (!isUsed(candidate)) return candidate;
  }
  // Fallback: append a number until unique
  const base = `${pick(NICKNAME_ADJECTIVES)}${pick(NICKNAME_NOUNS)}`;
  for (let n = 2; n < 9999; n++) {
    const candidate = `${base}${n}`;
    if (!isUsed(candidate)) return candidate;
  }
  return `${base}${Date.now()}`;
}


async function sha256(bytes: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function dataUrl(bytes: Uint8Array, mime: string): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(bin)}`;
}

/** How long to hold out for both models before going ahead with whichever has answered. */
const BOTH_BY_MS = 13_000;
const TIE_BREAK_MS = 10_000;

/** Told to a waiting player as it happens. */
type Progress = { stage: "clues"; clues: string[] } | { stage: "tie_break" };

/** Two models look at the photo separately. A third look settles it only when they clash. */
async function identify(image: string, context: string, speciesMin: number, tell: (p: Progress) => void): Promise<{ verdict: Verdict; readers: string[] }> {
  const env = { gemini: Deno.env.get("GEMINI_API_KEY"), openai: Deno.env.get("OPENAI_API_KEY"), lovable: Deno.env.get("LOVABLE_API_KEY") };
  const keyFor = (r: Reader) => (r.provider === "google" ? env.gemini : r.provider === "openai" ? env.openai : env.lovable) ?? "";
  const plans = [
    chooseReaders({ gemini: !!env.gemini, openai: !!env.openai, lovable: false }),
    chooseReaders({ gemini: false, openai: false, lovable: !!env.lovable }),
  ].filter((p) => p.length);
  if (!plans.length) throw new VisionError("no_provider", "No AI key is configured");

  let lastError: VisionError | null = null;
  for (const readers of plans) {
    const started = Date.now();
    const seconds = new Map<string, number>();
    const settled = await settleByCutoff(readers.map(async (r) => {
      const answer = await readPhoto(r, keyFor(r), image, context);
      seconds.set(r.id, Math.round((Date.now() - started) / 100) / 10);
      const early = seconds.size === 1 ? parseReading(answer) : null;
      const clues = early?.isSpider ? cluesFrom(early) : [];
      if (clues.length) tell({ stage: "clues", clues });
      return answer;
    }), BOTH_BY_MS);
    console.log("Reader seconds", Object.fromEntries(seconds));
    const readings: Reading[] = [];
    const used: string[] = [];
    settled.forEach((s, i) => {
      if (s.status === "rejected") {
        lastError = s.reason instanceof VisionError ? s.reason : new VisionError("failed", String(s.reason));
        console.error("Reader failed:", lastError.code, lastError.message);
        return;
      }
      const reading = parseReading(s.value);
      if (reading) { readings.push(reading); used.push(readers[i].id); }
      else console.warn("Unreadable answer from", readers[i].id);
    });
    if (!readings.length) continue;

    let verdict = combineReadings(readings, false, speciesMin);
    if (verdict.outcome === "disagree") {
      tell({ stage: "tie_break" });
      const options = verdict.candidates.map((c) => {
        const ref = REF_BY_SCI.get(c.scientificName.toLowerCase());
        return `- ${speciesLabel(c)}, ${c.family}${ref ? `. Field marks: ${ref.diagnostic_features}` : ""}`;
      }).join("\n");
      // Whoever answered fastest takes the second look: the player is still waiting.
      const judge = readers.filter((r) => used.includes(r.id)).sort((a, b) => (seconds.get(a.id) ?? 999) - (seconds.get(b.id) ?? 999))[0] ?? readers[0];
      try {
        const third = parseReading(await readPhoto(judge, keyFor(judge), image, context,
          `Two earlier looks at this photo did not agree. Their suggestions, in no particular order:\n${options || "- one look saw no spider at all"}\nCheck each against what you can actually see. You may reject all of them.`, TIE_BREAK_MS));
        if (third) { verdict = combineReadings([third], true, speciesMin); used.push("tie-break"); }
        else verdict = combineReadings(readings, true, speciesMin);
      } catch (e) {
        console.warn("Tie-break failed", e instanceof Error ? e.message : e);
        verdict = combineReadings(readings, true, speciesMin);
      }
    }
    return { verdict, readers: used };
  }
  throw lastError ?? new VisionError("failed", "No reader returned a usable answer");
}

function describe(c: Candidate, seed: string, rank: number) {
  const ref = REF_BY_SCI.get(c.scientificName.toLowerCase());
  const label = speciesLabel(c);
  const a = buildAttributes(label, seed, c.family);
  const danger = dangerFrom(a.venom);
  const { level: _l, family: _f, power_score, ...stats } = a;
  return {
    species: label, commonName: c.commonName, scientificName: c.scientificName, scientificFamily: c.family, commonNames: [c.commonName],
    level: c.rank, confidence: c.confidence, isUSNative: ref ? ref.is_native : null, isCommonInvasive: false,
    dangerLevel: danger, harmfulToHumans: danger === "minimal" || danger === "low" ? "Harmless" : `Yes. ${ref?.harmful_reason ?? HARM_NOTE[danger]}`, harmfulReason: ref?.harmful_reason ?? HARM_NOTE[danger] ?? null,
    specialAbilities: ref?.special_abilities ?? [], reasoning: c.evidence, reference: refFacts(c.scientificName), rank,
    attributes: { ...stats, power_score, rarity: rarityOf(power_score) },
  };
}

function buildPayload(verdict: Verdict, readers: string[], seed: string, nickname: string) {
  // Long shots aren't offered as alternatives, so nobody can pick a stronger spider the photo doesn't support.
  const candidates = verdict.candidates.filter((c, i) => i === 0 || c.confidence >= 20).map((c, i) => describe(c, seed, i + 1));
  const top = candidates[0];
  const sure = verdict.agreement === "both" ? verdict.confidence + 5 : verdict.confidence;
  return {
    species: top.species, scientificFamily: top.scientificFamily, commonNames: top.commonNames, nickname,
    confidence: verdict.confidence, identificationLevel: verdict.level, agreement: verdict.agreement,
    identificationQuality: sure >= 85 ? "very_high" : sure >= 70 ? "high" : sure >= 50 ? "medium" : "low",
    topCandidates: candidates.slice(0, 3), tierUsed: readers.join(" + "), seed,
    observedFeatures: verdict.observedFeatures, imageQuality: verdict.imageQuality,
    isUSNative: top.isUSNative, harmfulToHumans: top.harmfulToHumans, dangerLevel: top.dangerLevel,
    specialAbilities: top.specialAbilities, attributes: top.attributes, stats: top.attributes, family: top.scientificFamily,
  };
}

/** Saved without an identification, or only as a family (which is as far as players can go by hand). */
const NEEDS_ID = /unverified|unidentified|unknown|^[a-z]+idae (sp\.|family)/i;

async function handle(authHeader: string | null, payload: any, tell: (p: Progress) => void): Promise<Response> {
  try {
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const supabase = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authHeader } } });
    const { data: claims, error: claimsError } = await supabase.auth.getClaims(authHeader.replace("Bearer ", ""));
    const userId = claims?.claims?.sub as string | undefined;
    if (claimsError || !userId) return json({ error: "Unauthorized" }, 401);

    const { image, location, reidentify_spider_id: spiderId } = payload ?? {};
    let photo = image as string;
    let seed = "";
    let existing: any = null;
    let admin: any = null;

    if (spiderId != null) {
      // Second chance for a spider saved while identification was down. Owner or admin only.
      if (typeof spiderId !== "string" || !/^[0-9a-f-]{36}$/i.test(spiderId)) return json({ error: "Unknown spider." }, 400);
      admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
      const { data: row } = await admin.from("spiders").select("id, owner_id, nickname, species, image_url, latitude, longitude, location_name, created_at").eq("id", spiderId).maybeSingle();
      const { data: isAdmin } = await admin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
      if (!row || (row.owner_id !== userId && !isAdmin)) return json({ error: "Unknown spider." }, 404);
      if (!NEEDS_ID.test(row.species)) return json({ error: "This spider already has a species." }, 409);
      if (!String(row.image_url).startsWith(`${url}/storage/v1/object/public/`)) return json({ error: "This spider's photo can't be read." }, 422);
      const res = await fetch(row.image_url);
      const mime = (res.headers.get("content-type") ?? "").split(";")[0];
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(mime) || bytes.length > 9_000_000) return json({ error: "This spider's photo can't be read." }, 422);
      photo = dataUrl(bytes, mime);
      seed = await sha256(bytes);
      existing = row;
    } else {
      const badLocation = location != null && (typeof location !== "object"
        || (location.name != null && (typeof location.name !== "string" || location.name.length > 250))
        || (location.latitude != null && (!Number.isFinite(location.latitude) || Math.abs(location.latitude) > 90))
        || (location.longitude != null && (!Number.isFinite(location.longitude) || Math.abs(location.longitude) > 180)));
      if (typeof image !== "string" || image.length > 12_000_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || badLocation) {
        return json({ error: "Provide a valid JPEG, PNG or WebP photo and valid optional location." }, 400);
      }
      seed = await sha256(new TextEncoder().encode(image));
    }

    const { data: cfg } = await supabase.from("species_id_config").select("min_confidence").eq("id", 1).maybeSingle();
    const speciesMin = Number.isFinite(cfg?.min_confidence) ? cfg!.min_confidence : SPECIES_MIN;
    const month = new Date(existing?.created_at ?? Date.now()).toLocaleString("en-US", { month: "long", timeZone: "America/Los_Angeles" });
    const context = `Identify the spider in this photo.\nWhere: ${formatLocation(existing ? { latitude: existing.latitude, longitude: existing.longitude, name: existing.location_name } : location)}\nMonth: ${month}`;

    // Our own identifier sees the same photo in the background. Its answer is kept for comparison and never shown.
    const service = admin ?? createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const quiet = lookQuietly(service, photo);
    const started = Date.now();
    const { verdict, readers } = await identify(photo, context, speciesMin, tell);
    const answerMs = Date.now() - started;
    inBackground(quiet.then(async (look) => {
      if (!look) return;
      const row = comparisonRow(verdict, readers, answerMs, look, outsideUS(existing ?? location));
      const { error } = await service.from("species_model_comparisons").insert({ ...row, user_id: userId, source: existing ? "recheck" : "upload" });
      if (error) console.warn("Quiet look not saved:", error.message);
      else console.log("Quiet look", { ok: row.bioclip_ok, error: row.bioclip_error, ms: row.bioclip_ms, picked: row.picked, p: row.picked_p, same: [row.same_species, row.same_genus, row.same_family] });
    }));
    console.log("Identification", { outcome: verdict.outcome, level: verdict.level, name: verdict.scientificName, confidence: verdict.confidence, agreement: verdict.agreement, readers });
    if (verdict.outcome === "not_spider") {
      return json({ error: "We couldn't see a spider in this photo. Try a clearer shot with the spider filling more of the frame.", isSpider: false, code: "NOT_A_SPIDER" }, 422);
    }
    if (verdict.outcome === "unclear") {
      return json({ error: "There's a spider here, but the photo is too dark or blurry to tell what kind. A brighter, closer shot should do it.", code: "UNCLEAR" }, 422);
    }
    if (verdict.outcome !== "identified") throw new VisionError("failed", "No usable reading");

    if (existing) {
      const top = describe(verdict.candidates[0], seed, 1);
      const { rarity: _r, ...base } = top.attributes;
      const stats: Record<string, number> = { ...base };
      // Points earned by sparring stay earned.
      const { data: spars } = await admin.from("spider_skirmishes").select("rewards").eq("player_spider_id", existing.id).like("idempotency_key", "spar:%");
      for (const row of spars ?? []) {
        for (const k of ATTRIBUTE_KEYS) {
          const n = Math.min(100 - stats[k], Number((row.rewards as any)?.gains?.[k]) || 0);
          stats[k] += n; stats.power_score += n;
        }
      }
      const nickname = String(existing.nickname).replace(/\s*unverified\s*$/i, "").trim() || existing.nickname;
      const { data: updated, error } = await admin.from("spiders").update({ species: top.species, nickname, ...stats }).eq("id", existing.id).select("*").single();
      if (error) throw error;
      return json({ spider: updated, identificationLevel: verdict.level, confidence: verdict.confidence });
    }

    const used = new Set<string>();
    const { data: names } = await supabase.from("spiders").select("nickname").eq("owner_id", userId);
    for (const r of names ?? []) if (r?.nickname) used.add(String(r.nickname).toLowerCase());
    return json(buildPayload(verdict, readers, seed, generateNickname(used)));
  } catch (error) {
    if (error instanceof VisionError) {
      console.error("Identification unavailable:", error.code, error.message);
      const busy = error.code === "rate_limited";
      return json({
        code: busy ? "BUSY" : "UNAVAILABLE",
        error: busy ? "Lots of spiders are being identified right now. Wait a moment, then try again." : "We couldn't identify this spider just now. Your photo is safe. Try again, or name the species yourself.",
      }, busy ? 429 : 503);
    }
    console.error("spider-identify error:", error);
    return json({ error: "Something went wrong while identifying this spider. Try again." }, 500);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const auth = req.headers.get("Authorization");
  const payload = await req.json().catch(() => null);
  if (payload?.stream !== true) return handle(auth, payload, () => {});

  // Same answer, but the player hears about each step as it finishes.
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => { try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)); } catch { /* the player left */ } };
      const res = await handle(auth, payload, send);
      send({ stage: "done", status: res.status, body: await res.json() });
      try { controller.close(); } catch { /* already closed */ }
    },
  });
  return new Response(body, { headers: { ...corsHeaders, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
});
