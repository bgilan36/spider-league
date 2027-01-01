import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import LeagueBrand from "@/components/brand/LeagueBrand";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { lockWords } from "@/lib/cupTime";
import { scrollToPageTop } from "@/lib/scrollToPageTop";
import { ensureStarterSpider } from "@/lib/starterSpider";

const beats = ({ day, time }: ReturnType<typeof lockWords>) => [
  ["Catch spiders all week", "Photograph real ones. We identify each spider and give it attributes to match."],
  ["Spar to get stronger", "Three matches a day against other players' spiders."],
  [`Watch the Cup on ${day}`, `Entries lock at ${time}, then the bracket plays out.`],
];

/** The first thing a new player sees, once. Someone who played the old game sees it again, told as what has changed. */
export default function OnboardingModal({ open, caught, onComplete }: { open: boolean; /** Spiders of their own. */ caught: number; onComplete: () => void }) {
  const { user, isDemo } = useAuth();
  const navigate = useNavigate();
  const [starter, setStarter] = useState(true);
  const back = !isDemo && !!user && Date.now() - new Date(user.created_at).getTime() > 7 * 86_400_000;

  // Their starter spider is made while they read, whichever way they leave.
  useEffect(() => {
    if (open && user) void ensureStarterSpider(user.id).then((r) => setStarter(r.status === "ready"));
  }, [open, user]);

  const leave = (to?: string) => {
    if (user) void supabase.from("profile_settings").upsert({ id: user.id, has_completed_onboarding: true }, { onConflict: "id" }).then(({ error }) => error && console.warn("Welcome will show again", error.message));
    onComplete();
    if (to) navigate(to); else scrollToPageTop();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) leave(); }}>
      <DialogContent className="max-w-md" onCloseAutoFocus={(e) => e.preventDefault()}>
        <LeagueBrand layout="symbol" width={72} decorative />
        <DialogTitle className="pr-8 text-2xl font-extrabold">{back ? "Welcome back" : "Welcome to Spider League"}</DialogTitle>
        <DialogDescription>{back ? "Spider League works differently now. It's one tournament a week:" : "One tournament a week. Here's how it goes."}</DialogDescription>
        <ol className="divide-y divide-border border-y border-border">
          {beats(lockWords()).map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[2rem_1fr] gap-3 py-4">
              <span className="font-score text-2xl font-bold leading-none text-primary">{i + 1}</span>
              <span><span className="block font-semibold leading-snug">{title}</span><span className="mt-0.5 block text-sm text-muted-foreground">{body}</span></span>
            </li>
          ))}
        </ol>
        {caught > 0 ? <p className="text-sm text-muted-foreground">Your spiders are still here. If you don't catch a new one this week, one of them goes into the Cup for you.</p> : starter && <p className="text-sm text-muted-foreground">There's a starter spider in your collection to look at. Only spiders you catch can {isDemo ? "spar" : "spar or enter the Cup"}.</p>}
        <div className="space-y-2">
          <Button size="lg" className="w-full" onClick={() => leave("/upload")}><Camera /> {caught > 0 ? "Upload a spider" : "Upload your first spider"}</Button>
          <Button variant="ghost" className="w-full" onClick={() => leave()}>Look around first</Button>
          <CreateAccountButton from="welcome" variant="ghost" className="w-full text-primary">Skip the demo and create an account</CreateAccountButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
