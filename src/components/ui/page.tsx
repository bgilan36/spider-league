import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Standard page frame: one width, one set of margins. */
export function Page({ children, className, narrow }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return <div className={cn("mx-auto w-full px-4 pb-16 pt-6 sm:px-6 sm:pt-10", narrow ? "max-w-3xl" : "max-w-6xl", className)}>{children}</div>;
}

export function PageTitle({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
        {children && <div className="mt-2 max-w-[60ch] text-muted-foreground">{children}</div>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

/** A page with one thing to say: not found, not out yet, didn't load. */
export function StatusPage({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Page className="max-w-xl py-20 text-center sm:py-28">
      <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
      {children && <p className="mt-3 text-muted-foreground">{children}</p>}
      {action && <div className="mt-7 flex flex-wrap justify-center gap-3">{action}</div>}
    </Page>
  );
}
