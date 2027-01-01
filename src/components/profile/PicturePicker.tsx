import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, Check, Loader2 } from "lucide-react";
import SpiderImageCropper from "@/components/SpiderImageCropper";
import { Button } from "@/components/ui/button";
import { ensureJpeg } from "@/components/upload/photo";
import { supabase } from "@/integrations/supabase/client";
import { AVATARS, avatarSrc, avatarUrl } from "@/lib/avatars";
import { isStarterSpider } from "@/lib/tournament";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { cn } from "@/lib/utils";

export type Picture = { url: string } | { file: File; preview: string };

const tile = "relative aspect-square w-full overflow-hidden rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95";

/** Upload a photo, take one of the league's spiders, or use a spider you caught. Photos are cropped before they're used. */
export default function PicturePicker({ userId, value, onChange }: { userId: string; value: string | null; onChange: (p: Picture) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const { data: mine } = useQuery({
    queryKey: ["picture-spiders", userId],
    queryFn: async () => ((await supabase.from("spiders").select("id, nickname, species, image_url").eq("owner_id", userId).eq("is_approved", true).order("created_at", { ascending: false }).limit(9)).data ?? []).filter((s) => !isStarterSpider(s)).slice(0, 8),
  });

  const open = async (key: string, get: () => Promise<File>) => {
    setBusy(key); setError("");
    try { setCrop(await get()); } catch { setError("That photo didn't load. Try another one."); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-6">
      <div>
        <input ref={input} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => {
          const file = e.target.files?.[0]; e.target.value = "";
          if (!file) return;
          if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) { setError("Choose an image file."); return; }
          void open("upload", () => ensureJpeg(file));
        }} />
        <Button type="button" variant="outline" className="w-full" disabled={!!busy} onClick={() => input.current?.click()}>{busy === "upload" ? <Loader2 className="animate-spin" /> : <Camera />}Upload a photo</Button>
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </div>

      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Or pick a spider</legend>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
          {AVATARS.map((a) => {
            const on = !!value && avatarSrc(value) === avatarSrc(avatarUrl(a.id));
            return (
              <button key={a.id} type="button" aria-pressed={on} aria-label={a.name} title={a.name} onClick={() => onChange({ url: avatarUrl(a.id) })} className={cn(tile, on && "ring-[3px] ring-primary ring-offset-2 ring-offset-background")}>
                <img src={avatarSrc(avatarUrl(a.id))} alt="" className="h-full w-full object-cover" />
                {on && <span className="absolute inset-0 grid place-items-center bg-background/45"><Check className="h-6 w-6 text-primary" strokeWidth={3} /></span>}
              </button>
            );
          })}
        </div>
      </fieldset>

      {!!mine?.length && (
        <fieldset>
          <legend className="mb-3 text-sm font-semibold">Or use one you caught</legend>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {mine.map((s) => (
              <button key={s.id} type="button" aria-label={`Crop your photo of ${s.nickname}`} title={s.nickname} disabled={!!busy} className={tile}
                onClick={() => open(s.id, async () => { const r = await fetch(s.image_url); if (!r.ok) throw new Error(String(r.status)); const b = await r.blob(); return new File([b], `${s.nickname}.jpg`, { type: b.type || "image/jpeg" }); })}>
                <SmallPhoto src={s.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                {busy === s.id && <span className="absolute inset-0 grid place-items-center bg-background/60"><Loader2 className="h-5 w-5 animate-spin" /></span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <SpiderImageCropper file={crop} round size={512} title="Crop your picture" description="Drag to move the photo. Pinch or use the slider to zoom." onCancel={() => setCrop(null)} onConfirm={(file) => { setCrop(null); onChange({ file, preview: URL.createObjectURL(file) }); }} />
    </div>
  );
}
