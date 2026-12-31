// Removes hidden details, above all where a photo was taken, from photos added before the site did it on upload.
// Admins only. Works through the files a few at a time: call again with `next` until `done`. Safe to run twice.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
import { withoutHiddenDetails } from "../_shared/photo-privacy.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const AT_ONCE = 8;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const { data: who } = token ? await db.auth.getUser(token) : { data: null };
    const { data: role } = who?.user ? await db.from("user_roles").select("role").eq("user_id", who.user.id).eq("role", "admin").maybeSingle() : { data: null };
    if (!role) return json({ error: "Admins only." }, 403);

    const { after } = await req.json().catch(() => ({}));
    const { data: files, error } = await db.rpc("photo_files", { p_after: typeof after === "string" ? after : "", p_limit: AT_ONCE });
    if (error) throw error;
    let cleaned = 0;
    const failed: string[] = [];
    for (const f of (files ?? []) as { bucket: string; path: string; kind: string }[]) {
      try {
        const store = db.storage.from(f.bucket);
        const { data: file, error: readError } = await store.download(f.path);
        if (readError || !file) throw readError ?? new Error("empty");
        const bare = withoutHiddenDetails(new Uint8Array(await file.arrayBuffer()));
        if (!bare) continue;
        const { error: saveError } = await store.update(f.path, new Blob([bare], { type: f.kind }), { contentType: f.kind, upsert: true });
        if (saveError) throw saveError;
        cleaned++;
      } catch (e) {
        console.error("Photo not cleaned:", f.bucket, f.path, e instanceof Error ? e.message : e);
        failed.push(f.path);
      }
    }
    const last = files?.length ? files[files.length - 1] : null;
    return json({ looked: files?.length ?? 0, cleaned, failed: failed.length, next: last ? `${last.bucket}/${last.path}` : null, done: (files?.length ?? 0) < AT_ONCE });
  } catch (e) {
    console.error("clean-photos error:", e);
    return json({ error: "That didn't work. Try again." }, 500);
  }
});
