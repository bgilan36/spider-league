import heic2any from "heic2any";

/** iPhones save HEIC, which browsers and the identification models can't read. */
export async function ensureJpeg(file: File): Promise<File> {
  const type = (file.type || "").toLowerCase();
  const name = file.name || "";
  const isHeic = type.includes("heic") || type.includes("heif") || /\.(heic|heif)$/i.test(name);
  if (!isHeic) return file;
  try {
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
    const blob = Array.isArray(converted) ? (converted[0] as Blob) : (converted as Blob);
    return new File([blob], name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
  } catch (e) {
    console.warn("HEIC to JPEG conversion failed, using original file", e);
    return file;
  }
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

