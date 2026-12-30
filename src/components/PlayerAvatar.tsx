import { useState } from "react";
import { avatarSrc, defaultAvatar } from "@/lib/avatars";
import { cn } from "@/lib/utils";

/** A player's picture. With none set, or one that no longer loads, they get a spider of their own. */
export default function PlayerAvatar({ id, url, alt = "", className }: { id: string; url?: string | null; alt?: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const src = url && broken !== url ? avatarSrc(url) : defaultAvatar(id);
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => url && setBroken(url)} className={cn("shrink-0 rounded-full bg-secondary object-cover", className)} />;
}
