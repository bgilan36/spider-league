import { useState } from "react";
import { Share2 } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ShareMoment } from "@/lib/share/moments";
import ShareSheet from "./ShareSheet";

/** Demo players' spiders are private to the demo, so only a real Cup can be shared from there. */
const PUBLIC = new Set<ShareMoment["kind"]>(["match", "champion", "climb"]);

export default function ShareButton({ moment, label = "Share", iconOnly, ...button }: { moment: ShareMoment | null; label?: string; iconOnly?: boolean } & Omit<ButtonProps, "onClick" | "asChild" | "children">) {
  const { isDemo } = useAuth();
  const [open, setOpen] = useState(false);
  if (!moment || (isDemo && !PUBLIC.has(moment.kind))) return null;
  return (
    <>
      <Button type="button" variant="outline" {...button} aria-label={iconOnly ? label : undefined} size={iconOnly ? "icon" : button.size} onClick={() => setOpen(true)}><Share2 />{!iconOnly && label}</Button>
      {open && <ShareSheet moment={moment} onClose={() => setOpen(false)} />}
    </>
  );
}
