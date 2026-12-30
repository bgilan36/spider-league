import { asPng, cover, createCard, drawBrand, drawFooter, fitText, heading, ice, ink, label, loadCardFonts, loadCardImage, muted, paper } from "@/lib/shareCardCanvas";

export interface SpiderShareImageInput {
  nickname: string;
  species: string;
  rarity: string;
  powerScore: number;
  imageUrl: string;
  tagline?: string;
}

const tierColors: Record<string, string> = {
  COMMON: "#a5b2bc", UNCOMMON: "#62c894", RARE: "#70b9f5", EPIC: "#cf97f4", LEGENDARY: "#FC8D55",
};

export async function generateSpiderShareImage(input: SpiderShareImageInput): Promise<Blob | null> {
  const card = createCard();
  if (!card) return null;
  const { canvas, ctx } = card;
  const [image] = await Promise.all([loadCardImage(input.imageUrl), loadCardFonts()]);
  const tier = (input.rarity || "COMMON").toUpperCase();
  const accent = tierColors[tier] || tierColors.COMMON;

  cover(ctx, image, 616, 6, 584, 534);
  // Keep the fighter photo legible while separating the information column.
  const shade = ctx.createLinearGradient(460, 0, 750, 0);
  shade.addColorStop(0, ink);
  shade.addColorStop(1, `${ink}00`);
  ctx.fillStyle = shade;
  ctx.fillRect(460, 6, 290, 534);
  ctx.fillStyle = accent;
  ctx.fillRect(616, 6, 7, 534);
  await drawBrand(ctx);
  ctx.fillStyle = ice;
  ctx.font = label(23, 700);
  ctx.fillText("Meet the fighter", 48, 158);
  ctx.fillStyle = paper;
  ctx.textAlign = "left";
  ctx.fillText(fitText(ctx, input.nickname, 525, 72), 48, 243);
  ctx.fillStyle = muted;
  ctx.font = `italic ${label(26, 500)}`;
  const species = input.species || "Spider";
  ctx.fillText(species, 48, 290, 525);
  ctx.fillStyle = accent;
  ctx.font = heading(25);
  const tag = tier.charAt(0) + tier.slice(1).toLowerCase();
  ctx.fillRect(48, 330, ctx.measureText(tag).width + 32, 44);
  ctx.fillStyle = ink;
  ctx.font = heading(25);
  ctx.fillText(tag, 64, 361);
  ctx.fillStyle = paper;
  const power = fitText(ctx, String(input.powerScore), 270, 88), powerWidth = ctx.measureText(power).width;
  ctx.fillText(power, 48, 481);
  ctx.fillStyle = muted;
  ctx.font = label(23);
  ctx.fillText("Power", 48 + powerWidth + 14, 481);
  drawFooter(ctx);
  return asPng(canvas);
}
