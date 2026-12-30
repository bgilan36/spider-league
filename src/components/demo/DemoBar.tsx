import { useAuth } from "@/auth/AuthProvider";
import { CreateAccountButton, ExitDemoButton } from "./LeaveDemo";

/** On every page of the demo and always in view: where you are, how to get an account, and the way out. */
export default function DemoBar() {
  const { isDemo } = useAuth();
  if (!isDemo) return null;
  return (
    <section aria-label="Demo" className="sticky top-0 z-30 border-b border-border bg-secondary md:top-[4.5rem] lg:top-16">
      <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-2 px-4 py-1.5 sm:px-6">
        <p className="min-w-0 flex-1 truncate text-sm"><span className="font-semibold sm:hidden">Demo</span><span className="hidden font-semibold sm:inline">You're in the demo.</span><span className="hidden text-muted-foreground lg:inline"> Spiders you catch here stay out of the Cup and don't move to your account.</span></p>
        <ExitDemoButton from="bar" size="sm" className="shrink-0" />
        <CreateAccountButton from="bar" size="sm" className="shrink-0" />
      </div>
    </section>
  );
}
