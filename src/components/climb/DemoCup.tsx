import { cn } from "@/lib/utils";

/** What three wins in a row earn. It's always Ice, and it says DEMO: gold and the Champion logo belong to the real Spider Cup. */
export default function DemoCup({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" aria-hidden className={cn("shrink-0", className)}>
      {/* Four legs a side for handles. */}
      <g fill="hsl(var(--primary))">
        {["M72 58 L34 22 L8 70 L16 73 L37 38 L74 74Z", "M76 76 L26 62 L10 112 L18 113 L33 74 L80 92Z", "M82 94 L34 98 L26 146 L34 146 L42 109 L88 108Z", "M90 110 L54 130 L50 172 L58 171 L62 138 L98 122Z"].map((d) => <g key={d}><path d={d} /><path d={d} transform="matrix(-1 0 0 1 240 0)" /></g>)}
      </g>
      <path d="M66 42H174C174 92 160 128 130 142V168H110V142C80 128 66 92 66 42Z" fill="hsl(var(--primary))" />
      <path d="M120 42H174C174 92 160 128 130 142V168H120Z" fill="hsl(var(--background))" opacity=".16" />
      {/* The web it was won with. */}
      <g fill="none" stroke="hsl(var(--background))" strokeWidth="3" strokeLinecap="round">
        <path d="M120 54V134M120 54L90 120M120 54L150 120M120 54L77 88M120 54L163 88" />
        <path d="M101 69Q109 78 120 78Q131 78 139 69M90 78Q104 97 120 98Q136 97 150 78M95 110Q108 118 120 118Q132 118 145 110" />
      </g>
      <rect x="58" y="32" width="124" height="14" rx="3" fill="hsl(var(--foreground))" />
      <path d="M96 166H144L150 182H90Z" fill="hsl(var(--foreground))" />
      <path d="M78 182H162L170 224H70Z" fill="hsl(var(--primary))" />
      <text x="120" y="212" textAnchor="middle" className="font-score" fontSize="27" fontWeight="800" letterSpacing="2" fill="hsl(var(--primary-foreground))">DEMO</text>
    </svg>
  );
}
