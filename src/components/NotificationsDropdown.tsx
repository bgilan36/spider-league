import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Trophy } from "lucide-react";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useActivity } from "@/components/profile/useActivity";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/auth/AuthProvider";
import { ago } from "@/lib/dates";
import { cn } from "@/lib/utils";

const WEEK = 7 * 86_400_000;
const key = (userId: string) => `activity-seen:${userId}`;
/** Until they've looked once, the last week counts as new. */
function readSeen(userId: string) {
  try { return localStorage.getItem(key(userId)) ?? new Date(Date.now() - WEEK).toISOString(); } catch { return new Date(Date.now() - WEEK).toISOString(); }
}

export default function NotificationsDropdown() {
  const { user } = useAuth();
  return user ? <Notifications key={user.id} userId={user.id} /> : null;
}

function Notifications({ userId }: { userId: string }) {
  const { data = [], isPending, isError, refetch } = useActivity(userId);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => readSeen(userId));
  /** What was new when the panel opened, so it stays marked while they read. */
  const [since, setSince] = useState(seen);
  const fresh = data.filter((a) => a.at > seen).length;

  const change = (on: boolean) => {
    setOpen(on);
    if (!on) return;
    const now = new Date().toISOString();
    setSince(seen); setSeen(now);
    try { localStorage.setItem(key(userId), now); } catch { /* They'll be marked new again next time. */ }
  };

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={fresh ? `Notifications, ${fresh} new` : "Notifications"}>
          <Bell />
          {fresh > 0 && <span aria-hidden className="absolute right-1 top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-primary px-1 text-[0.6875rem] font-bold leading-none text-primary-foreground">{fresh > 9 ? "9+" : fresh}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} collisionPadding={12} className="max-h-[min(32rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-2xl bg-card p-0 shadow-lg">
        <h2 className="px-5 pb-2 pt-4 font-semibold">Notifications</h2>
        {isPending ? <div className="space-y-3 px-5 pb-5" role="status" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-secondary/60" />)}</div>
          : isError ? <p className="px-5 pb-5 text-sm text-muted-foreground">They didn't load. <button type="button" className="font-medium text-primary hover:underline" onClick={() => refetch()}>Try again</button></p>
          : !data.length ? <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">Nothing yet. Messages on your wall, bites, chat mentions and Cup results show up here.</p>
          : (
            <ul className="pb-2">
              {data.map((a) => (
                <li key={a.id}>
                  <Link to={a.to} state={a.state} onClick={() => setOpen(false)} className="flex gap-3 px-5 py-3 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                    {a.who ? <PlayerAvatar id={a.who.id} url={a.who.url} className="h-9 w-9 shrink-0" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-foreground"><Trophy className="h-4 w-4" /></span>}
                    <span className="min-w-0 flex-1 text-sm leading-snug">
                      <span className="block">{a.who && <span className="font-semibold">{a.who.name} </span>}<span className={cn(!a.who && "font-semibold")}>{a.says}</span></span>
                      {a.message && <span className="mt-0.5 line-clamp-2 block break-words text-muted-foreground">{a.message}</span>}
                      <span className="mt-0.5 block text-muted-foreground">{ago(a.at)}</span>
                    </span>
                    {a.at > since && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"><span className="sr-only">New</span></span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </PopoverContent>
    </Popover>
  );
}
