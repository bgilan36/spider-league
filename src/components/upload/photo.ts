/** iPhones save HEIC, which most browsers and our identifier can't read. Throws if one can't be converted. */
export async function ensureJpeg(file: File): Promise<File> {
  const type = (file.type || "").toLowerCase();
  const name = file.name || "";
  const isHeic = type.includes("heic") || type.includes("heif") || /\.(heic|heif)$/i.test(name);
  if (!isHeic) return file;
  try {
    // iPhones and Macs can open their own photos, so ask the browser first.
    const native = await openHere(file).catch(() => null);
    if (native) return new File([native], name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
    // The converter is bigger than the rest of the app, so it's only fetched when someone picks one of these.
    const { default: heic2any } = await import("heic2any");
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
    const blob = Array.isArray(converted) ? (converted[0] as Blob) : (converted as Blob);
    return new File([blob], name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
  } catch (e) {
    console.warn("HEIC to JPEG conversion failed", e);
    throw new Error("We couldn't open that photo. Save it as a JPEG, then try again.");
  }
}

/** The photo as a JPEG, if this browser can already read it. */
async function openHere(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  } finally { URL.revokeObjectURL(url); }
}

/** Big enough to show eye pattern and leg spines, small enough to send quickly. */
export const toDataUrl = (file: File, maxDim = 1280, quality = 0.86) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

