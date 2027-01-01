// Adds a spider to a player's collection. This is the only way one gets in, apart from the starter spider.
// The species and attributes come from what we saw in the photo, never from the request.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { ATTRIBUTE_KEYS } from "../_shared/spider-attributes.ts";
import { cleanPlace, settle, speciesEntry, type Find } from "../_shared/catches.ts";
import { alertNewSpider } from "../_shared/new-spider-alert.ts";
import { withoutHiddenDetails } from "../_shared/photo-privacy.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = "id, owner_id, nickname, species, image_url, power_score, rarity, hit_points, damage, speed, defense, venom, webcraft, created_at";
const MAX_PHOTO = 30_000_000;
/** A save that never finished lets go of its photo after this long. */
const STUCK_MS = 60_000;

const sha256 = async (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).map((b) => b.toString(16).padStart(2, "0")).join("");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Log in to add a spider.", code: "SIGNED_OUT" }, 401);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: who } = await db.auth.getUser(auth.slice(7));
    const userId = who?.user?.id;
    if (!userId) return json({ error: "Log in again, then add your spider.", code: "SIGNED_OUT" }, 401);

    const body = await req.json().catch(() => null);
    const nickname = typeof body?.nickname === "string" ? body.nickname.trim().slice(0, 40) : "";
    const photo = typeof body?.photo === "string" ? body.photo : "";
    if (!nickname) return json({ error: "Give your spider a name.", code: "BAD_REQUEST" }, 400);
    // Only a photo from the player's own folder.
    if (!photo.startsWith(`${userId}/`) || !/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/i.test(photo)) return json({ error: "Choose a photo.", code: "BAD_REQUEST" }, 400);

    const bucket = db.storage.from("spiders");
    // The site puts a small copy beside each photo (src/lib/smallPhoto.ts).
    const drop = () => bucket.remove([photo, `${photo}.small.jpg`]).catch(() => {});

    const { data: found, error: findErr } = UUID.test(String(body.find_id ?? ""))
      ? await db.from("spider_finds").select("id, seed, status, choices, created_at, spider_id, used_at").eq("id", body.find_id).eq("user_id", userId).maybeSingle()
      : { data: null, error: null };
    if (findErr) throw findErr;
    const find = found as (Find & { used_at: string | null }) | null;

    // The first answer never arrived, so they tapped again. Their spider is already in.
    if (find?.spider_id) {
      const { data: row } = await db.from("spiders").select(COLS).eq("id", find.spider_id).eq("owner_id", userId).maybeSingle();
      if (row) {
        if (!String(row.image_url).endsWith(`/${photo}`)) await drop();
        return json({ spider: row, already: true });
      }
    }

    const { data: file, error: fileErr } = await bucket.download(photo);
    if (fileErr || !file || !file.size || file.size > MAX_PHOTO) return json({ error: "We couldn't open that photo. Try adding it again.", code: "BAD_REQUEST" }, 400);
    const bytes = await file.arrayBuffer(), hash = await sha256(bytes);

    const picked = settle(find, { choice: body.choice, kind: body.kind }, hash);
    if ("error" in picked) { await drop(); return json(picked, picked.code === "LOOK_AGAIN" ? 409 : 400); }

    const seen = { error: "We've seen this photo before. It's already in the league.", code: "DUPLICATE_PHOTO" };
    // The same picture saved as a different file is still the same picture.
    const { data: twin, error: twinErr } = await db.from("spider_finds").select("id").eq("seed", find!.seed).not("spider_id", "is", null).limit(1).maybeSingle();
    if (twinErr) throw twinErr;
    if (twin) { await drop(); return json(seen, 409); }

    // The site already re-saves photos before sending them. This is for anything that didn't come through the site.
    const bare = withoutHiddenDetails(new Uint8Array(bytes));
    if (bare) {
      const { error: bareErr } = await bucket.update(photo, new Blob([bare], { type: file.type }), { contentType: file.type, upsert: true });
      if (bareErr) throw bareErr;
    }

    // One look makes one spider, even if two requests arrive together.
    const { data: mine, error: claimErr } = await db.from("spider_finds").update({ used_at: new Date().toISOString() }).eq("id", find!.id).is("spider_id", null)
      .or(`used_at.is.null,used_at.lt.${new Date(Date.now() - STUCK_MS).toISOString()}`).select("id");
    if (claimErr) throw claimErr;
    if (!mine?.length) return json({ error: "Your spider is still being added. Give it a moment.", code: "BUSY" }, 409);
    const release = () => db.from("spider_finds").update({ used_at: null }).eq("id", find!.id);

    const stats = Object.fromEntries(ATTRIBUTE_KEYS.map((k) => [k, picked.attributes[k]]));
    const place = cleanPlace(body.place);
    const { data: spider, error } = await db.from("spiders").insert({
      owner_id: userId, nickname, species: picked.species, image_url: bucket.getPublicUrl(photo).data.publicUrl, is_approved: true,
      ...stats, power_score: ATTRIBUTE_KEYS.reduce((n, k) => n + picked.attributes[k], 0), rng_seed: hash.slice(0, 16), image_hash: hash,
      latitude: place.latitude, longitude: place.longitude, location_name: place.name, location_accuracy_m: place.accuracy,
      identified_at: find!.status === "identified" ? new Date().toISOString() : null,
    }).select(COLS).single();
    if (error) {
      await release();
      if (String(error.message).includes("DUPLICATE_PHOTO")) { await drop(); return json(seen, 409); }
      throw error;
    }
    const { error: linkErr } = await db.from("spider_finds").update({ spider_id: spider.id }).eq("id", find!.id);
    if (linkErr) console.error("Find not linked", linkErr.message);

    // None of these should lose the player their spider.
    const { error: countErr } = await db.rpc("increment_weekly_upload", { user_id_param: userId, spider_id_param: spider.id });
    if (countErr) console.warn("Weekly upload not counted:", countErr.message);
    const entry = speciesEntry(picked.species);
    const { data: claim, error: claimSpeciesErr } = await db.rpc("claim_species_for_spider", { p_spider_id: spider.id, p_species_slug: entry.slug, p_common_name: entry.name });
    if (claimSpeciesErr) console.warn("Species not counted:", claimSpeciesErr.message);
    // The player doesn't wait for this.
    const alert = alertNewSpider(db, spider, entry.name, place.name);
    (globalThis as any).EdgeRuntime?.waitUntil?.(alert);

    return json({
      spider,
      new_species: claim?.new_species ? { count: claim.distinct_species ?? 1, xp: claim.xp_awarded ?? 50, badge: claim.badge_unlocked ?? null } : null,
    });
  } catch (e) {
    console.error("add-spider error:", e);
    return json({ error: "Your spider wasn't saved. Check your connection and try again. Nothing was lost.", code: "FAILED" }, 500);
  }
});
