import { asPng, cover, createCard, drawBrand, drawFooter, fitText, heading, ice, ink, label, loadCardFonts, loadCardImage, muted, paper } from "@/lib/shareCardCanvas";

export interface BattleShareImageInput {
  winnerName: string;
  winnerImageUrl: string;
  loserName: string;
  loserImageUrl: string;
  rounds: number;
  iWon: boolean;
  isDraw?: boolean;
  tagline?: string;
}

export async function generateBattleShareImage(input: BattleShareImageInput): Promise<Blob | null> {
  const card = createCard();
  if (!card) return null;
  const { canvas, ctx } = card;
  const [winner, loser] = await Promise.all([loadCardImage(input.winnerImageUrl), loadCardImage(input.loserImageUrl), loadCardFonts()]);
  cover(ctx, winner, 48, 182, 506, 262);
  cover(ctx, loser, 646, 182, 506, 262);
  // Ice, not gold: a battle win is not a Cup.
  ctx.fillStyle = ice;
  ctx.fillRect(48, 182, 506, 7);
  ctx.fillStyle = "#4A6173";
  ctx.fillRect(646, 182, 506, 7);
  ctx.fillStyle = ink;
  ctx.fillRect(527, 280, 146, 73);
  ctx.fillStyle = paper;
  ctx.textAlign = "center";
  ctx.font = heading(44);
  ctx.fillText("VS", 600, 332);
  await drawBrand(ctx);
  ctx.textAlign = "right";
  ctx.fillStyle = ice;
  ctx.font = heading(30, 700);
  ctx.fillText(input.isDraw ? "Draw" : input.iWon ? "Victory" : "Battle result", 1152, 70);
  ctx.textAlign = "left";
  ctx.fillStyle = muted;
  ctx.font = label(21);
  ctx.fillText(input.isDraw ? "First spider" : "Winner", 48, 476);
  ctx.fillText(input.isDraw ? "Second spider" : "Challenger", 646, 476);
  ctx.fillStyle = paper;
  ctx.fillText(fitText(ctx, input.winnerName, 490, 43), 48, 523);
  ctx.fillText(fitText(ctx, input.loserName, 490, 43), 646, 523);
  ctx.textAlign = "center";
  ctx.fillStyle = muted;
  ctx.font = label(22);
  ctx.fillText(`${input.rounds} ${input.rounds === 1 ? "round" : "rounds"}`, 600, 141);
  drawFooter(ctx);
  return asPng(canvas);
}
