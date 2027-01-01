import { useState, type ImgHTMLAttributes } from "react";
import { noSmall, smallPhoto } from "@/lib/smallPhoto";

/** A spider's photo wherever it's shown small. Uses the small copy, and falls back to the photo itself if there isn't one. */
export default function SmallPhoto({ src, alt = "", onError, ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string }) {
  const [, retry] = useState(0);
  const shown = smallPhoto(src);
  return <img {...rest} src={shown} alt={alt} decoding="async" onError={(e) => { if (shown === src) { onError?.(e); return; } noSmall(src); retry((n) => n + 1); }} />;
}
