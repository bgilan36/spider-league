/**
 * Phones write where a photo was taken inside the file itself. Our photos are public, so that has to go.
 * This drops the hidden details and leaves the picture alone: nothing is redrawn or compressed again.
 * The one thing kept is which way up the photo goes.
 */
const text = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
const join = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

/** 1 to 8, as cameras record it. 1 is upright. `at` is where the TIFF header starts. */
function orientationOf(b: Uint8Array, at: number, end: number): number {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), little = text(b, at, 2) === "II";
  const dir = at + v.getUint32(at + 4, little);
  if (dir + 2 > end) return 1;
  for (let i = 0, n = v.getUint16(dir, little); i < n; i++) {
    const e = dir + 2 + i * 12;
    if (e + 12 > end) break;
    if (v.getUint16(e, little) === 0x0112) { const o = v.getUint16(e + 8, little); return o >= 1 && o <= 8 ? o : 1; }
  }
  return 1;
}
/** Details that say only which way up. */
const NOTE = 26;
const uprightNote = (o: number) => new Uint8Array([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
const isNote = (b: Uint8Array, at: number, size: number) => size === NOTE && uprightNote(b[at + 19]).every((x, i) => b[at + i] === x);
const crc32 = (b: Uint8Array) => { let c = -1; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };

function jpeg(b: Uint8Array): Uint8Array | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), keep: Uint8Array[] = [b.subarray(0, 2)];
  let at = 2, turned = 1, dropped = false;
  while (at + 2 <= b.length) {
    if (b[at] !== 0xff) return null; // Not a file we understand, so leave it as it is.
    const mark = b[at + 1];
    if (mark === 0xff) { at++; continue; }
    if (mark === 0xd9) { at += 2; break; }
    if (at + 4 > b.length) return null;
    const size = v.getUint16(at + 2), end = at + 2 + size;
    if (size < 2 || end > b.length) return null;
    // 1: camera details and place. 2, when it isn't a color profile: pointers to extra pictures. 3 to 13 and comments: captions and editing notes.
    const exif = mark === 0xe1 && text(b, at + 4, 4) === "Exif";
    const hidden = mark === 0xe1 || (mark === 0xe2 && text(b, at + 4, 11) !== "ICC_PROFILE") || (mark >= 0xe3 && mark <= 0xed) || mark === 0xfe;
    if (exif && size > 16) turned = orientationOf(b, at + 10, end);
    const ours = exif && isNote(b, at + 10, size - 8);
    if (hidden && !ours) dropped = true; else if (!ours) keep.push(b.subarray(at, end));
    at = end;
    if (mark !== 0xda) continue;
    // Picture data runs until the next real marker.
    const from = at;
    while (at + 1 < b.length && !(b[at] === 0xff && b[at + 1] !== 0 && !(b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7) && b[at + 1] !== 0xff)) at++;
    if (at + 1 >= b.length) { at = b.length; keep.push(b.subarray(from)); break; }
    keep.push(b.subarray(from, at));
  }
  // Anything after the picture ends is a second picture or a clip, with details of its own.
  if (at < b.length) dropped = true;
  if (!dropped) return null;
  if (turned !== 1) keep.splice(1, 0, new Uint8Array([0xff, 0xe1, 0, NOTE + 8, 0x45, 0x78, 0x69, 0x66, 0, 0]), uprightNote(turned));
  keep.push(new Uint8Array([0xff, 0xd9]));
  return join(keep);
}

function png(b: Uint8Array): Uint8Array | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), keep: Uint8Array[] = [b.subarray(0, 8)];
  let at = 8, turned = 1, dropped = false;
  while (at + 12 <= b.length) {
    const end = at + 12 + v.getUint32(at), type = text(b, at + 4, 4);
    if (end > b.length) return null;
    const ours = type === "eXIf" && isNote(b, at + 8, end - at - 12);
    if (type === "eXIf" && !ours && end - at > 26) turned = orientationOf(b, at + 8, end - 4);
    if (!ours && ["eXIf", "tEXt", "zTXt", "iTXt"].includes(type)) dropped = true; else keep.push(b.subarray(at, end));
    at = end;
    if (type === "IEND") break;
  }
  if (!dropped && at >= b.length) return null;
  if (turned !== 1) {
    const chunk = join([new Uint8Array([0, 0, 0, NOTE, 0x65, 0x58, 0x49, 0x66]), uprightNote(turned), new Uint8Array(4)]);
    new DataView(chunk.buffer).setUint32(8 + NOTE, crc32(chunk.subarray(4, 8 + NOTE)));
    keep.splice(2, 0, chunk); // Right after the header, before the picture data.
  }
  return join(keep);
}

function webp(b: Uint8Array): Uint8Array | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), keep: Uint8Array[] = [b.slice(0, 12)];
  let at = 12, turned = 1, dropped = false;
  while (at + 8 <= b.length) {
    const type = text(b, at, 4), size = v.getUint32(at + 4, true), end = at + 8 + size + (size % 2);
    if (at + 8 + size > b.length) return null;
    const tiff = at + 8 + (text(b, at + 8, 4) === "Exif" ? 6 : 0);
    if (type === "EXIF" && !isNote(b, at + 8, size)) { dropped = true; if (size > 20) turned = orientationOf(b, tiff, at + 8 + size); }
    else if (type === "XMP ") dropped = true;
    else keep.push(b.slice(at, Math.min(end, b.length)));
    at = end;
  }
  if (!dropped) return null;
  if (turned !== 1) keep.push(new Uint8Array([0x45, 0x58, 0x49, 0x46, NOTE, 0, 0, 0]), uprightNote(turned));
  const head = keep.find((k) => text(k, 0, 4) === "VP8X");
  if (head) head[8] = (head[8] & ~0x0c) | (turned !== 1 ? 0x08 : 0);
  const out = join(keep);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

/** The same photo without its hidden details, or null when there's nothing to remove. */
export function withoutHiddenDetails(b: Uint8Array): Uint8Array | null {
  if (b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b);
  if (text(b, 1, 3) === "PNG") return png(b);
  if (text(b, 0, 4) === "RIFF" && text(b, 8, 4) === "WEBP") return webp(b);
  return null;
}
