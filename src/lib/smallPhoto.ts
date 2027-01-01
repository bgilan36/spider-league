/** Every photo a player adds has a small copy beside it, made by the site. Anything else, such as a library picture, is used as it is. */
const SMALL = ".small.jpg", SIDE = 640;
const PLAYER_PHOTO = /\/object\/public\/spiders\/[0-9a-f]{8}-[0-9a-f-]{27}\/[^/?]+$/i;
/** Copies that turned out not to exist, so they're only asked for once. */
const missing = new Set<string>();

export const smallName = (path: string) => `${path}${SMALL}`;
export const hasSmall = (url: string) => PLAYER_PHOTO.test(url) && !url.endsWith(SMALL);
export const smallPhoto = (url: string) => (hasSmall(url) && !missing.has(url) ? smallName(url) : url);
export const noSmall = (url: string) => { missing.add(url); };

/** A copy big enough for a tile on a sharp phone screen: about 70 KB, where the original can be several MB. */
export async function makeSmall(photo: Blob): Promise<Blob> {
  const url = URL.createObjectURL(photo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, SIDE / Math.min(img.naturalWidth, img.naturalHeight)), canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * k); canvas.height = Math.round(img.naturalHeight * k);
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingQuality = "high";
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No copy"))), "image/jpeg", 0.8));
  } finally { URL.revokeObjectURL(url); }
}
