import { cupWeekLabel } from "@/lib/tournament";
import { artUrl, RATIO } from "@/components/brand/art";
import type { CupResult } from "@/lib/cupAward";
import { asPng, cover, createCard, drawFooter, fitText, heading, ink, label, loadCardFonts, loadCardImage, muted, paper } from "@/lib/shareCardCanvas";
import { supabase } from "@/integrations/supabase/client";

/** Gold is only used here and in CupAward. */
const gold = "#FFCF4A";

/** The Cup champion's card. It needs the verified result, so an unfinished Cup can't have one. */
export async function generateCupShareImage(input: { result: CupResult; name: string; species: string; imageUrl: string | null; owner?: string | null }) {
  const card = createCard();
  if (!card) return null;
  const { canvas, ctx } = card;
  const [image, crest] = await Promise.all([input.imageUrl ? loadCardImage(input.imageUrl) : null, loadCardImage(artUrl("champion", "display", "dark")), loadCardFonts()]);
  cover(ctx, image, 616, 6, 584, 534);
  const shade = ctx.createLinearGradient(460, 0, 750, 0);
  shade.addColorStop(0, ink);
  shade.addColorStop(1, `${ink}00`);
  ctx.fillStyle = shade;
  ctx.fillRect(460, 6, 290, 534);
  if (crest) ctx.drawImage(crest, 48, 44, 262, 262 / RATIO.display);
  ctx.textAlign = "left";
  ctx.fillStyle = gold;
  ctx.font = heading(38);
  ctx.fillText("Cup champion", 48, 306);
  ctx.fillStyle = muted;
  ctx.font = label(24);
  ctx.fillText(`Spider Cup, ${cupWeekLabel(input.result.week)}`, 48, 340, 525);
  ctx.fillStyle = paper;
  ctx.fillText(fitText(ctx, input.name, 525, 78), 48, 424);
  ctx.fillStyle = muted;
  ctx.font = `italic ${label(25, 500)}`;
  ctx.fillText(input.species || "Spider", 48, 466, 525);
  if (input.owner) {
    ctx.font = label(23);
    ctx.fillText(`Caught by ${input.owner}`, 48, 502, 525);
  }
  drawFooter(ctx);
  return asPng(canvas);
}

/** Uploads the cup card once (server stores it at a fixed public path) so link previews show it. */
export async function ensureCupCard(weekId: string, input: Parameters<typeof generateCupShareImage>[0]) {
  try {
    const blob = await generateCupShareImage(input);
    if (!blob) return;
    const b64 = await new Promise<string>((res) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(",")[1] ?? "");
      r.readAsDataURL(blob);
    });
    await supabase.functions.invoke("weekly-tournament", { body: { action: "store_cup_card", week_id: weekId, png: b64 } });
  } catch (e) {
    console.warn("cup card failed", e);
  }
}
