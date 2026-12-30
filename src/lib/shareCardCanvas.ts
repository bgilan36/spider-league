// One visual system for downloadable cards and link-preview cards.
// These canvas colors are artwork colors, not interface theme colors.
import { artUrl, RATIO } from "@/components/brand/art";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const ink = "#081523";
export const paper = "#F5F8F7";
export const ice = "#64DAF4";
export const muted = "#A9B9C4";
/** Bold condensed Archivo for names, numbers and headings. */
export const heading = (size: number, weight = 800) => `${weight} condensed ${size}px Archivo, Impact, sans-serif`;
export const label = (size: number, weight = 600) => `${weight} ${size}px Archivo, system-ui, sans-serif`;

/** The page may not have used every weight yet, and a canvas won't wait for one. */
export async function loadCardFonts() {
  try { await Promise.all([heading(40), heading(40, 700), label(20), label(20, 700), `italic ${label(20, 500)}`].map((f) => document.fonts.load(f))); } catch { /* falls back to a system font */ }
}

export function createCard() {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = ice;
  ctx.fillRect(0, 0, CARD_WIDTH, 6);
  return { canvas, ctx };
}

export function loadCardImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement | null, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (image) {
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const iw = image.naturalWidth * scale;
    const ih = image.naturalHeight * scale;
    ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  } else {
    ctx.fillStyle = "#14283A";
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

export function fitText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number, maxSize: number, weight = 800) {
  const text = (value || "Unknown").trim();
  let size = maxSize;
  do {
    ctx.font = heading(size, weight);
    if (ctx.measureText(text).width <= maxWidth) return text;
    size -= 2;
  } while (size >= 28);
  ctx.font = heading(28, weight);
  let output = text;
  while (output.length > 1 && ctx.measureText(output + "…").width > maxWidth) output = output.slice(0, -1);
  return output + "…";
}

/** The league logo, unchanged, in the top left. */
export async function drawBrand(ctx: CanvasRenderingContext2D) {
  const logo = await loadCardImage(artUrl("league", "horizontal", "dark"));
  if (logo) ctx.drawImage(logo, 48, 34, 320, 320 / RATIO.horizontal);
}

export function drawFooter(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = ink;
  ctx.fillRect(0, 540, CARD_WIDTH, 90);
  ctx.fillStyle = "#2A4152";
  ctx.fillRect(48, 540, CARD_WIDTH - 96, 1);
  ctx.fillStyle = paper;
  ctx.textAlign = "left";
  ctx.font = heading(28, 700);
  ctx.fillText("spiderleague.app", 48, 593);
  ctx.fillStyle = muted;
  ctx.textAlign = "right";
  ctx.font = label(21);
  ctx.fillText("A new Spider Cup every Sunday", CARD_WIDTH - 48, 592);
}

export function asPng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}
