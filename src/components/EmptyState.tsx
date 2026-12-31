import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Action { label: string; to?: string; href?: string; onClick?: () => void; variant?: ButtonProps["variant"]; icon?: LucideIcon }

function ActionButton({ action: a, variant }: { action: Action; variant: ButtonProps["variant"] }) {
  const inside = <>{a.icon && <a.icon />}{a.label}</>;
  if (a.to) return <Button asChild variant={a.variant ?? variant}><Link to={a.to}>{inside}</Link></Button>;
  if (a.href) return <Button asChild variant={a.variant ?? variant}><a href={a.href} target="_blank" rel="noopener noreferrer">{inside}</a></Button>;
  return <Button variant={a.variant ?? variant} onClick={a.onClick}>{inside}</Button>;
}

/** Nothing here yet, and what to do about it. */
export function EmptyState({ title, description, primaryAction, secondaryAction, className }: { title: string; description: string; primaryAction?: Action; secondaryAction?: Action; className?: string; /** Only used by retired pages. */ icon?: LucideIcon; compact?: boolean }) {
  return (
    <div className={cn("rounded-2xl border border-dashed border-input px-6 py-12 text-center sm:py-16", className)}>
      <h2 className="font-display text-2xl font-extrabold leading-tight">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">{description}</p>
      {(primaryAction || secondaryAction) && <div className="mt-6 flex flex-wrap justify-center gap-3">{primaryAction && <ActionButton action={primaryAction} variant="default" />}{secondaryAction && <ActionButton action={secondaryAction} variant="outline" />}</div>}
    </div>
  );
}

export default EmptyState;
