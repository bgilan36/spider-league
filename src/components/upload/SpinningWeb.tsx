import { cn } from "@/lib/utils";

const C = { x: 51, y: 48 };
const SPOKES = 13;
const RINGS = 9;
// Slightly uneven, like a real one.
const angle = (i: number) => ((i % SPOKES) / SPOKES) * Math.PI * 2 + Math.sin(i * 2.4) * 0.07 * (i % SPOKES === 0 ? 0 : 1);
const at = (i: number, r: number) => [C.x + Math.cos(angle(i)) * r, C.y + Math.sin(angle(i)) * r] as const;
const n = (v: number) => v.toFixed(2);

const spokes = Array.from({ length: SPOKES }, (_, i) => { const [x, y] = at(i, 80); return `M${C.x} ${C.y}L${n(x)} ${n(y)}`; });
const spiral = (() => {
  let d = "";
  for (let k = 0; k <= SPOKES * RINGS; k++) {
    const r = 5 + (k / (SPOKES * RINGS)) * 58;
    const [x, y] = at(k, r);
    if (!k) { d = `M${n(x)} ${n(y)}`; continue; }
    // Threads sag toward the middle between spokes.
    const mid = (angle(k - 1) + angle(k) + (k % SPOKES === 0 ? Math.PI * 2 : 0)) / 2;
    const sag = r * 0.88;
    d += `Q${n(C.x + Math.cos(mid) * sag)} ${n(C.y + Math.sin(mid) * sag)} ${n(x)} ${n(y)}`;
  }
  return d;
})();

/** A web that gets spun over the photo while we work on it. Decoration only: the words beside it carry the status. */
export default function SpinningWeb({ done, quick }: { done: boolean; quick?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden className={cn("spinning-web pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500", done && "opacity-0", quick && "quick")}>
      {spokes.map((d, i) => <path key={i} d={d} pathLength={1} className="spoke" style={{ animationDelay: `${i * (quick ? 15 : 90)}ms` }} />)}
      <path d={spiral} pathLength={1} className="spiral" />
    </svg>
  );
}
