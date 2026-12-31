import * as React from "react";
import { cn } from "@/lib/utils";

export type StatKey =
  | "hp"
  | "damage"
  | "speed"
  | "defense"
  | "venom"
  | "webcraft";

const META: Record<
  StatKey,
  { label: string; cssVar: string }
> = {
  hp:       { label: "HP",       cssVar: "stat-hp" },
  damage:   { label: "Damage",   cssVar: "stat-damage" },
  speed:    { label: "Speed",    cssVar: "stat-speed" },
  defense:  { label: "Defense",  cssVar: "stat-defense" },
  venom:    { label: "Venom",    cssVar: "stat-venom" },
  webcraft: { label: "Webcraft", cssVar: "stat-webcraft" },
};

interface Props {
  stat: StatKey;
  value: number;
  max?: number;
  /** Points of this value that came from sparring. */
  gain?: number;
  /** Leave room for earned points on every row, so the bars stay the same length and can be compared. */
  roomy?: boolean;
  /** Kept so older callers still compile. */
  delay?: number;
  className?: string;
}

/** One attribute: name, number and a bar. `gain` marks points earned by sparring. */
const StatBar: React.FC<Props> = ({ stat, value, max = 100, gain = 0, roomy, className }) => {
  const meta = META[stat];
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const color = `hsl(var(--${meta.cssVar}))`;
  return (
    <div className={cn("grid items-center gap-3 text-sm", roomy ? "grid-cols-[5.25rem_minmax(0,1fr)_1.75rem_1.25rem]" : "grid-cols-[5.25rem_minmax(0,1fr)_1.75rem]", className)}>
      <span className="text-muted-foreground">{meta.label}</span>
      <span className="relative h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: pct(value), background: color }} />
        {gain > 0 && <span className="absolute inset-y-0 bg-foreground" style={{ left: pct(value - gain), width: pct(gain) }} />}
      </span>
      <span className="font-score text-right text-base font-semibold leading-none">{value}</span>
      {roomy && <span className="font-score text-sm font-semibold leading-none text-success">{gain > 0 && `+${gain}`}</span>}
    </div>
  );
};

export default StatBar;
