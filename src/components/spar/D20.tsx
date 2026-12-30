import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const HEX = "50,3 91,26 91,74 50,97 9,74 9,26";
const FACE = "50,22 77,68 23,68";
const EDGES = ["50,3 50,22", "91,26 50,22", "9,26 50,22", "91,26 77,68", "9,26 23,68", "91,74 77,68", "9,74 23,68", "50,97 77,68", "50,97 23,68"];

/** A twenty-sided die, seen face on. While it tumbles the number flickers; the real roll comes from the server. */
export default function D20({ value, rolling, tone, special, charged }: { value: number | null; rolling: boolean; tone: "mine" | "theirs"; special?: "best" | "worst" | null; charged?: boolean }) {
  const [flicker, setFlicker] = useState(20);
  useEffect(() => {
    if (!rolling) return;
    const t = window.setInterval(() => setFlicker(1 + Math.floor(Math.random() * 20)), 70);
    return () => window.clearInterval(t);
  }, [rolling]);
  const shown = rolling ? flicker : value;
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("h-20 w-20 shrink-0 sm:h-24 sm:w-24", rolling && "d20-tumble", !rolling && value === null && "opacity-35", !rolling && value !== null && "d20-land", charged && "d20-charged")}>
      <polygon points={HEX} className={cn("stroke-background", tone === "mine" ? "fill-primary" : "fill-foreground/80", !rolling && special === "best" && "fill-critical", !rolling && special === "worst" && "fill-muted-foreground")} strokeWidth={2} />
      <polygon points={FACE} className="fill-background/20" />
      {EDGES.map((e) => <polyline key={e} points={e} className="fill-none stroke-background/45" strokeWidth={1.4} />)}
      <polygon points={FACE} className="fill-none stroke-background/60" strokeWidth={1.4} />
      {shown !== null && <text x={50} y={62} textAnchor="middle" className="font-score fill-background text-[27px] font-extrabold">{shown}</text>}
    </svg>
  );
}
