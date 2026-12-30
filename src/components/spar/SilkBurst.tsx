import { cn } from "@/lib/utils";

const at = (deg: number, r: number) => `${(50 + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)},${(50 + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
const SPOKES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * 45 + 22.5);
/** One ring of a web: each thread sags toward the middle between two spokes. */
const ring = (r: number) => `M${at(SPOKES[0], r)}${SPOKES.map((d) => `Q${at(d + 22.5, r * 0.8)} ${at(d + 45, r)}`).join("")}`;

/** Threads of silk shoot out and a web flashes for half a second: the reward for perfect timing. */
export default function SilkBurst({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("silk-burst pointer-events-none absolute fill-none stroke-foreground", className)}>
      {SPOKES.map((d) => <line key={d} x1={at(d, 9).split(",")[0]} y1={at(d, 9).split(",")[1]} x2={at(d, 48).split(",")[0]} y2={at(d, 48).split(",")[1]} pathLength={1} strokeWidth={1.6} strokeLinecap="round" />)}
      <path d={ring(19)} strokeWidth={1.1} />
      <path d={ring(33)} strokeWidth={0.9} />
    </svg>
  );
}
