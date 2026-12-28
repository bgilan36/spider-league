import { cn } from "@/lib/utils";

/** A small either/or switch. */
export default function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: NoInfer<T>) => void; options: { value: NoInfer<T>; label: string }[]; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-lg bg-secondary p-1", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cn("min-h-10 flex-1 whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition-colors", value === o.value ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
