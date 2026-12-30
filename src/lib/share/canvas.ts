/**
 * Draws share pictures. One set of contents, two shapes: tall (fills a text message or a phone screen)
 * and wide (link previews). Upright edges lean the same way as the letters in the Spider League logo.
 * Colors here are artwork colors, the same values as the site's dark theme.
 */
import { artUrl, RATIO } from "@/components/brand/art";
import type { CardSpec } from "./moments";

export type Shape = "tall" | "wide";
export const SIZE: Record<Shape, [number, number]> = { tall: [1080, 1350], wide: [1200, 630] };
/** The lean of the logo's lettering. */
const LEAN = 0.18;

const INK = "#081523", PANEL = "#122232", SNOW = "#F5F8F7", ICE = "#64DAF4", MUTED = "#A9B9C4", RULE = "#2A4152";
/** Only drawn with a verified Cup result. */
const GOLD = "#FFCF4A";
const STAT: Record<string, string> = { hp: "#56D28C", damage: "#F26E7B", speed: "#F8D64F", defense: "#57B9FA", venom: "#CC91F3", webcraft: "#5ED4D0" };
const RARITY: Record<string, string> = { COMMON: "#A8B1C2", UNCOMMON: "#56D28C", RARE: "#57B9FA", EPIC: "#CC91F3", LEGENDARY: "#FC8D55" };

type Ctx = CanvasRenderingContext2D;
type Img = HTMLImageElement | null;
const head = (size: number, weight = 800) => `${weight} condensed ${size}px Archivo, Impact, sans-serif`;
const body = (size: number, weight = 500, italic = false) => `${italic ? "italic " : ""}${weight} ${size}px Archivo, system-ui, sans-serif`;

async function fontsReady() {
  // The page may not have used every weight yet, and a canvas won't wait for one.
  try { await Promise.all([head(40), head(40, 700), body(20), body(20, 600), body(20, 500, true)].map((f) => document.fonts.load(f))); } catch { /* a system font will do */ }
}

export function loadImage(src: string | null | undefined): Promise<Img> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/* ---------- pieces ---------- */

/** A box whose left and right edges can lean like the logo. */
function slab(ctx: Ctx, x: number, y: number, w: number, h: number, left = true, right = true) {
  const d = h * LEAN;
  ctx.beginPath();
  ctx.moveTo(x + (left ? d : 0), y);
  ctx.lineTo(x + w + (right ? d : 0), y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

/** Fills whatever is clipped, keeping the middle of the photo. */
function cover(ctx: Ctx, image: Img, x: number, y: number, w: number, h: number, mark: Img) {
  if (image) {
    const k = Math.max(w / image.naturalWidth, h / image.naturalHeight), iw = image.naturalWidth * k, ih = image.naturalHeight * k;
    ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    return;
  }
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  if (mark) { const s = Math.min(w, h) * 0.42; ctx.drawImage(mark, x + (w - s) / 2, y + (h - s / RATIO.symbol) / 2, s, s / RATIO.symbol); }
}

function shade(ctx: Ctx, x: number, y: number, w: number, h: number, from = 0, to = 0.92) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(8,21,35,${from})`);
  g.addColorStop(1, `rgba(8,21,35,${to})`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Sets the largest type that fits, on one line or two. Returns the lines and the size used. */
function fit(ctx: Ctx, value: string, width: number, max: number, min: number, lines = 1): { text: string[]; size: number } {
  const words = value.trim().split(/\s+/);
  for (let size = max; size >= min; size -= 2) {
    ctx.font = head(size);
    if (ctx.measureText(value).width <= width) return { text: [value.trim()], size };
    // Two lines only once a single line would have to get small.
    if (lines > 1 && words.length > 1 && size <= max * 0.8) {
      for (let i = words.length - 1; i > 0; i--) {
        const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
        if (ctx.measureText(a).width <= width && ctx.measureText(b).width <= width) return { text: [a, b], size };
      }
    }
  }
  ctx.font = head(min);
  let cut = value.trim();
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return { text: [`${cut.trimEnd()}…`], size: min };
}

function plain(ctx: Ctx, value: string, x: number, y: number, width: number, size: number, color: string, weight = 500, italic = false) {
  let s = size;
  do { ctx.font = body(s, weight, italic); s -= 1; } while (ctx.measureText(value).width > width && s > size * 0.62);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, width);
}

function tag(ctx: Ctx, value: string, x: number, y: number, h: number, right = false) {
  ctx.font = head(h * 0.62, 700);
  const w = ctx.measureText(value).width + h * 0.9, at = right ? x - w - h * LEAN : x;
  ctx.fillStyle = ICE;
  slab(ctx, at, y, w, h);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.fillText(value, at + (w + h * LEAN) / 2, y + h * 0.73);
  ctx.textAlign = "left";
}

/** The die from the matches, holding a score or a word. */
function hex(ctx: Ctx, cx: number, cy: number, r: number, value: string) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; ctx[i ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.lineWidth = Math.max(5, r * 0.07);
  ctx.strokeStyle = ICE;
  ctx.stroke();
  ctx.fillStyle = SNOW;
  ctx.textAlign = "center";
  let size = r * 0.86;
  do { ctx.font = head(size); size -= 2; } while (ctx.measureText(value).width > r * 1.36);
  const box = ctx.measureText(value);
  ctx.fillText(value, cx, cy + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  ctx.textAlign = "left";
}

function bars(ctx: Ctx, stats: NonNullable<CardSpec["stats"]>, x: number, y: number, w: number, columns: number, rowH: number, size: number) {
  const gap = 56, cw = (w - gap * (columns - 1)) / columns, rows = Math.ceil(stats.length / columns);
  stats.forEach(([name, value, id], i) => {
    const cx = x + Math.floor(i / rows) * (cw + gap), cy = y + (i % rows) * rowH, th = Math.max(8, size * 0.42);
    ctx.font = body(size, 500); ctx.fillStyle = MUTED; ctx.fillText(name, cx, cy);
    ctx.font = head(size * 1.25, 700); ctx.fillStyle = SNOW; ctx.textAlign = "right"; ctx.fillText(String(value), cx + cw, cy); ctx.textAlign = "left";
    ctx.fillStyle = RULE; slab(ctx, cx, cy + size * 0.5, cw - th * LEAN, th); ctx.fill();
    ctx.fillStyle = STAT[id] ?? ICE; slab(ctx, cx, cy + size * 0.5, Math.max(4, (cw - th * LEAN) * Math.min(1, value / 100)), th); ctx.fill();
  });
}

/* ---------- the photo area ---------- */

async function hero(ctx: Ctx, spec: CardSpec, x: number, y: number, w: number, h: number, shape: Shape, mark: Img) {
  const { hero: H } = spec, tall = shape === "tall";
  const inside = (draw: () => void) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); draw(); ctx.restore(); };
  const edge = (at: number) => { ctx.fillStyle = ICE; slab(ctx, at - 4, y, 8, h); ctx.fill(); };

  if (H.type === "photo") {
    const image = await loadImage(H.src);
    inside(() => cover(ctx, image, x, y, w, h, mark));
    if (spec.big) inside(() => {
      shade(ctx, x, y + h * 0.35, w, h * 0.65);
      const f = fit(ctx, spec.big!, w - 120, tall ? 380 : 260, 80);
      ctx.fillStyle = SNOW; ctx.fillText(f.text[0], x + 56, y + h - (tall ? 62 : 40));
    });
    return;
  }

  if (H.type === "strips" || H.type === "duel") {
    const duel = H.type === "duel";
    const items = duel ? [{ src: H.winner.image_url, name: H.winner.name, power: H.winner.power }, { src: H.loser.image_url, name: H.loser.name, power: H.loser.power }] : H.items;
    const images = await Promise.all(items.map((i) => loadImage(i.src))), cw = w / items.length, d = h * LEAN;
    inside(() => {
      items.forEach((it, i) => {
        const first = i === 0, last = i === items.length - 1;
        // Leaning cuts sit centered on the even split, so every strip gets the same room.
        const lx = first ? x : x + cw * i - d / 2, rx = last ? x + w : x + cw * (i + 1) - d / 2;
        ctx.save();
        slab(ctx, lx, y, rx - lx, h, !first, !last); ctx.clip();
        cover(ctx, images[i], lx, y, rx - lx + (last ? 0 : d), h, mark);
        if (duel && i === 1) { ctx.fillStyle = "rgba(8,21,35,.5)"; ctx.fillRect(x, y, w, h); }
        shade(ctx, x, y + h * 0.62, w, h * 0.38, 0, 0.9);
        ctx.restore();
        if (it.name) {
          // Names sit low in the strip, where the cuts have leaned most of the way over. A tag needs its own room underneath.
          const pad = tall ? 30 : 24, lift = spec.tag ? (tall ? 38 : 26) : 0, tx = lx + (first ? (tall ? 56 : 48) : d * 0.24 + pad);
          const room = (last ? x + w - pad : rx + d * 0.1 - pad * 0.6) - tx, big = tall ? (items.length === 3 ? 50 : 62) : 42, base = y + h - (tall ? 78 : 52) - lift;
          const f = fit(ctx, it.name, room, big, tall ? 32 : 26, 2);
          ctx.fillStyle = duel && i === 1 ? MUTED : SNOW;
          f.text.forEach((t, k) => ctx.fillText(t, tx, base - (f.text.length - 1 - k) * f.size * 0.98));
          ctx.font = body(tall ? 30 : 23, 500); ctx.fillStyle = MUTED;
          ctx.fillText(`${it.power} Power`, tx, base + (tall ? 42 : 31));
        }
      });
      for (let i = 1; i < items.length; i++) edge(x + cw * i - d / 2);
    });
    if (duel) hex(ctx, x + w / 2, y + h * (tall ? 0.42 : 0.4), tall ? 104 : 74, H.badge);
    return;
  }

  // A wall of finds, with the spots still open left as outlines.
  const cols = tall ? 4 : 4, rows = 3, gap = tall ? 14 : 10, images = await Promise.all(H.srcs.slice(0, cols * rows).map(loadImage));
  inside(() => {
    const m = tall ? 14 : 10, tw = (w - m * 2 - gap * (cols - 1)) / cols, th = (h - m * 2 - gap * (rows - 1)) / rows;
    for (let i = 0; i < cols * rows; i++) {
      const tx = x + m + (i % cols) * (tw + gap), ty = y + m + Math.floor(i / cols) * (th + gap);
      if (i < images.length) { ctx.save(); ctx.beginPath(); ctx.rect(tx, ty, tw, th); ctx.clip(); cover(ctx, images[i], tx, ty, tw, th, mark); ctx.restore(); continue; }
      if (i >= H.total) continue;
      ctx.fillStyle = PANEL; ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = "#3B5568"; ctx.font = head(th * 0.42, 700); ctx.textAlign = "center"; ctx.fillText("?", tx + tw / 2, ty + th * 0.64); ctx.textAlign = "left";
    }
  });
}

/* ---------- the two layouts ---------- */

function rarityChip(ctx: Ctx, rarity: string | null | undefined, x: number, y: number, h: number) {
  const key = (rarity || "").toUpperCase(), color = RARITY[key];
  if (!color) return 0;
  const name = key.charAt(0) + key.slice(1).toLowerCase();
  ctx.font = head(h * 0.62, 700);
  const w = ctx.measureText(name).width + h * 0.8;
  ctx.fillStyle = color; slab(ctx, x, y, w, h); ctx.fill();
  ctx.fillStyle = INK; ctx.fillText(name, x + h * 0.4 + (h * LEAN) / 2, y + h * 0.73);
  return w + h * LEAN;
}

async function tallCard(ctx: Ctx, spec: CardSpec) {
  const [W, H] = SIZE.tall, X = 56, full = !!spec.crown?.full;
  const [logo, mark, crest, crown] = await Promise.all([loadImage(artUrl("league", "horizontal", "dark")), loadImage(artUrl("league", "symbol", "dark")), full ? loadImage(artUrl("champion", "display", "dark")) : null, spec.crown ? loadImage(artUrl("champion", "crown", "dark")) : null]);
  const photoH = spec.stats ? (spec.line ? 694 : 726) : full ? 846 : 930;
  await hero(ctx, spec, 0, 0, W, photoH, "tall", mark);
  ctx.fillStyle = INK; ctx.fillRect(0, photoH, W, H - photoH);
  ctx.fillStyle = full ? GOLD : ICE; ctx.fillRect(0, photoH, W, 8);
  if (spec.tag) tag(ctx, spec.tag, X, photoH - 32, 64);

  let y = photoH + (spec.tag ? 128 : 116), left = X, room = W - X * 2;
  if (full && crest) { const w = 330, h = w / RATIO.display; ctx.drawImage(crest, X, photoH + 54, w, h); left = X + w + 52; room = W - left - X; y = photoH + 88; plain(ctx, "Cup champion", left, y, room, 46, GOLD, 700); plain(ctx, `Spider Cup, ${spec.crown!.week}`, left, y + 44, room, 30, MUTED); y += 142; }

  const powerW = spec.power ? 250 : 0;
  const f = fit(ctx, spec.headline, room - powerW, spec.stats ? 92 : 104, 46, spec.stats && !full ? 1 : 2);
  ctx.fillStyle = SNOW;
  f.text.forEach((t, i) => ctx.fillText(t, left, y + i * f.size * 0.98));
  if (spec.power) {
    ctx.textAlign = "right"; ctx.font = head(92); ctx.fillStyle = SNOW; ctx.fillText(String(spec.power.value), W - X, photoH + (spec.tag ? 128 : 116));
    ctx.font = body(28, 500); ctx.fillStyle = MUTED; ctx.fillText("Power", W - X, photoH + (spec.tag ? 128 : 116) + 44); ctx.textAlign = "left";
  }
  y += (f.text.length - 1) * f.size * 0.98;
  if (spec.sub) { y += 54; plain(ctx, spec.sub, left, y, room - powerW, 38, SNOW, 500); }
  if (spec.line) { y += 44; plain(ctx, spec.line, left, y, room - (spec.stats ? powerW : 0), 31, MUTED, 500, !!spec.italic && !full); }
  if (spec.crown && !full && crown) { ctx.drawImage(crown, X, photoH - 74, 104, 104 / RATIO.crown); ctx.font = head(38, 700); ctx.fillStyle = GOLD; ctx.fillText(`Cup champion, ${spec.crown.week}`, X + 124, photoH - 36); }
  if (spec.progress) { const [a, b] = spec.progress, w = W - X * 2 - 6; y += 48; ctx.fillStyle = RULE; slab(ctx, X, y, w, 26); ctx.fill(); ctx.fillStyle = ICE; slab(ctx, X, y, Math.max(10, w * Math.min(1, a / b)), 26); ctx.fill(); }
  if (spec.stats) bars(ctx, spec.stats, X, y + 84, W - X * 2, 2, 80, 29);

  ctx.fillStyle = RULE; ctx.fillRect(X, H - 128, W - X * 2, 2);
  // The champion crest already carries the name, so the foot doesn't repeat it.
  if (full) { plain(ctx, "spiderleague.app", X, H - 62, 400, 30, SNOW, 600); ctx.textAlign = "right"; plain(ctx, spec.foot, W - X, H - 62, 560, 30, MUTED); ctx.textAlign = "left"; return; }
  if (logo) ctx.drawImage(logo, X, H - 98, 330, 330 / RATIO.horizontal);
  ctx.textAlign = "right"; plain(ctx, spec.foot, W - X, H - 80, 520, 27, SNOW, 600); plain(ctx, "spiderleague.app", W - X, H - 44, 520, 27, MUTED); ctx.textAlign = "left";
}

async function wideCard(ctx: Ctx, spec: CardSpec) {
  const [W, H] = SIZE.wide, X = 48, full = !!spec.crown?.full, split = spec.hero.type === "photo" || spec.hero.type === "mosaic";
  const [logo, mark, crest, crown] = await Promise.all([loadImage(artUrl("league", "horizontal", "dark")), loadImage(artUrl("league", "symbol", "dark")), full ? loadImage(artUrl("champion", "display", "dark")) : null, spec.crown ? loadImage(artUrl("champion", "crown", "dark")) : null]);
  const foot = () => { plain(ctx, "spiderleague.app", X, H - 42, 260, 25, SNOW, 600); };

  if (split) {
    // Words on the left, photo on the right behind a leaning edge.
    const px = 604, d = H * LEAN;
    ctx.save(); slab(ctx, px - d / 2, 0, W - px + d / 2, H, true, false); ctx.clip();
    await hero(ctx, spec, px - d / 2, 0, W - px + d / 2, H, "wide", mark);
    ctx.restore();
    ctx.fillStyle = full ? GOLD : ICE; slab(ctx, px - d / 2 - 4, 0, 8, H); ctx.fill();
    const room = px - d / 2 - X - 34;
    let y = 0;
    if (full) {
      if (crest) ctx.drawImage(crest, X, 40, 236, 236 / RATIO.display);
      y = 278; plain(ctx, "Cup champion", X, y, room, 36, GOLD, 700); y += 34; plain(ctx, `Spider Cup, ${spec.crown!.week}`, X, y, room, 23, MUTED); y += 76;
    } else {
      if (logo) ctx.drawImage(logo, X, 38, 300, 300 / RATIO.horizontal);
      if (spec.crown && crown) { ctx.drawImage(crown, X, 132, 74, 74 / RATIO.crown); plain(ctx, `Cup champion, ${spec.crown.week}`, X + 90, 160, room - 90, 26, GOLD, 700); }
      else if (spec.tag) tag(ctx, spec.tag, X, 128, 46);
      y = 262;
    }
    const f = fit(ctx, spec.headline, room, full ? 70 : 84, 38, 2);
    ctx.fillStyle = SNOW; f.text.forEach((t, i) => ctx.fillText(t, X, y + i * f.size * 0.98)); y += (f.text.length - 1) * f.size * 0.98;
    if (spec.sub) { y += 42; plain(ctx, spec.sub, X, y, room, 29, SNOW); }
    if (spec.line) { y += 34; plain(ctx, spec.line, X, y, room, 24, MUTED, 500, !!spec.italic && !full); }
    if (spec.progress) { const [a, b] = spec.progress, w = room - 10; y += 34; ctx.fillStyle = RULE; slab(ctx, X, y, w, 20); ctx.fill(); ctx.fillStyle = ICE; slab(ctx, X, y, Math.max(8, w * Math.min(1, a / b)), 20); ctx.fill(); }
    if (spec.power) {
      const base = Math.max(y + 92, 474);
      ctx.font = head(78); ctx.fillStyle = SNOW; const v = String(spec.power.value), vw = ctx.measureText(v).width; ctx.fillText(v, X, base);
      ctx.font = body(24, 500); ctx.fillStyle = MUTED; ctx.fillText("Power", X + vw + 14, base); const lw = ctx.measureText("Power").width;
      rarityChip(ctx, spec.power.rarity, X + vw + lw + 40, base - 32, 38);
    }
    foot();
    return;
  }

  const photoH = 404;
  await hero(ctx, spec, 0, 0, W, photoH, "wide", mark);
  ctx.fillStyle = INK; ctx.fillRect(0, photoH, W, H - photoH); ctx.fillStyle = ICE; ctx.fillRect(0, photoH, W, 6);
  if (spec.tag) tag(ctx, spec.tag, X, photoH - 23, 46);
  const f = fit(ctx, spec.headline, 740, 70, 40, 1);
  ctx.fillStyle = SNOW; ctx.fillText(f.text[0], X, photoH + 98);
  if (spec.sub) plain(ctx, spec.sub, X, photoH + 136, 740, 27, MUTED);
  foot();
  if (logo) ctx.drawImage(logo, W - X - 300, H - 92, 300, 300 / RATIO.horizontal);
}

/** JPEG, so a photo card stays around 200 KB. Some apps won't show a preview over 600 KB. */
export async function drawCard(spec: CardSpec, shape: Shape): Promise<Blob | null> {
  const [w, h] = SIZE[shape], canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  await fontsReady();
  ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  await (shape === "tall" ? tallCard(ctx, spec) : wideCard(ctx, spec));
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
}
