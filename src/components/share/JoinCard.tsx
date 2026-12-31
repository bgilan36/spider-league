import { useAuth } from "@/auth/AuthProvider";
import CreateAccountLink from "@/components/auth/CreateAccountLink";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";

/** For visitors and demo players. Hidden for anyone with an account of their own. */
export default function JoinCard({ title }: { title: string }) {
  const { user, loading, isDemo } = useAuth();
  if (loading || (user && !isDemo)) return null;
  return (
    <section aria-label="Create an account" className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-card p-6 sm:flex-row sm:items-center sm:p-8">
      <div><h2 className="font-display text-xl font-bold">{title}</h2><p className="mt-1.5 max-w-[52ch] text-muted-foreground">{isDemo ? "Demo spiders can't enter the Cup. Create a free account, and the next spider you photograph is in." : "It's free. Photograph a real spider this week and it's in Sunday's Cup."}</p></div>
      {isDemo
        ? <CreateAccountButton from="card" size="lg" className="shrink-0" />
        : <CreateAccountLink size="lg" className="shrink-0" />}
    </section>
  );
}
