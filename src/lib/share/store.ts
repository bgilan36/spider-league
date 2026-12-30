/** Saves the wide picture where link previews can find it. A share still works if this fails. */
import { supabase } from "@/integrations/supabase/client";
import { drawCard } from "./canvas";
import { cardFor, type ShareMoment } from "./moments";

const VERSION = "v4";
const done = new Set<string>();

/** Does the saved picture show this spider as it is now? Power is part of the name, so sparring gains get a new one. */
export const isCurrentCard = (url: string | null | undefined, power: number) => !!url?.endsWith(`-${VERSION}-${power}.jpg`);

const base64 = (blob: Blob) => new Promise<string>((resolve) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
  r.readAsDataURL(blob);
});

export async function storePreview(moment: ShareMoment, userId: string | undefined) {
  if (!userId) return;
  try {
    if (moment.kind === "catch" || (moment.kind === "spider" && moment.mine)) {
      const s = moment.spider as typeof moment.spider & { share_image_url?: string | null };
      const key = `${s.id}-${s.power_score}`;
      if (done.has(key) || isCurrentCard(s.share_image_url, s.power_score)) return;
      done.add(key);
      const blob = await drawCard(cardFor({ kind: "spider", spider: s, mine: true, ...(moment.kind === "spider" ? { titles: moment.titles, titleWeek: moment.titleWeek } : {}) }), "wide");
      if (!blob) return;
      const path = `${userId}/share-cards/spider-${s.id}-${VERSION}-${s.power_score}.jpg`;
      const { error } = await supabase.storage.from("spiders").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: true });
      if (error) throw error;
      await supabase.from("spiders").update({ share_image_url: supabase.storage.from("spiders").getPublicUrl(path).data.publicUrl }).eq("id", s.id);
    } else if (moment.kind === "champion" && moment.result && moment.owner && !done.has(moment.cupId)) {
      done.add(moment.cupId);
      const blob = await drawCard(cardFor(moment), "wide");
      if (blob) await supabase.functions.invoke("weekly-tournament", { body: { action: "store_cup_card", week_id: moment.cupId, image: await base64(blob) } });
    }
  } catch (e) {
    console.warn("Link preview not saved", e);
  }
}
