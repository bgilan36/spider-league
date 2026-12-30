import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";

/** For visitors who followed a shared link. Hidden once they're signed in. */
export default function JoinCard({ title }: { title: string }) {
  const { user, loading } = useAuth();
  if (user || loading) return null;
  return (
    <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-card p-6 sm:flex-row sm:items-center sm:p-8">
      <div><h2 className="font-display text-xl font-bold">{title}</h2><p className="mt-1.5 text-muted-foreground">Photograph a real spider this week and it's in Sunday's Cup.</p></div>
      <Button asChild size="lg"><Link to="/">Join the league</Link></Button>
    </div>
  );
}
