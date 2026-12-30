import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import LeagueBrand from "@/components/brand/LeagueBrand";
import { Button } from "@/components/ui/button";
import { Camera, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";
import { useNavigate } from "react-router-dom";
import { ensureStarterSpider, type StarterSpider } from "@/lib/starterSpider";
import { scrollToPageTop } from "@/lib/scrollToPageTop";

interface OnboardingModalProps {
  open: boolean;
  onComplete: () => void;
}

const OnboardingModal = ({ open, onComplete }: OnboardingModalProps) => {
  const { user, isDemo } = useAuth();
  const navigate = useNavigate();
  const [starterSpider, setStarterSpider] = useState<StarterSpider | null>(null);
  const [starterState, setStarterState] =
    useState<"idle" | "loading" | "ready" | "inactive" | "session_expired" | "failed">("idle");
  const creatingSpider = starterState === "loading";

  // Provision as soon as onboarding opens — independent of which slide is viewed,
  // so skipping or jumping ahead can never leave an empty roster.
  useEffect(() => {
    if (open && user && starterState === "idle") createStarterSpider();
  }, [open, user, starterState]);

  const createStarterSpider = async () => {
    if (!user) return;
    setStarterState("loading");
    const res = await ensureStarterSpider(user.id);
    if (res.status === "ready") {
      setStarterSpider(res.spider);
      setStarterState(res.active ? "ready" : "inactive");
    } else {
      setStarterState(res.status);
    }
  };

  const markComplete = async () => {
    // Skipping still waits for the starter so the roster isn't empty when the modal closes.
    let spiderId = starterSpider?.id;
    if (user && !spiderId) {
      const res = await ensureStarterSpider(user.id);
      if (res.status === "ready") { setStarterSpider(res.spider); spiderId = res.spider.id; }
    }
    if (user) {
      await supabase
        .from("profile_settings")
        .upsert({ id: user.id, has_completed_onboarding: true }, { onConflict: "id" });
    }
    onComplete();
    // Radix's focus scope parks the page wherever its last focused element was,
    // so a new player would land mid-page. Always start them at the very top.
    scrollToPageTop();
    // Nudge the Starting 5 to reload now that the starter exists.
    if (spiderId) navigate('/', { replace: true, state: { newSpiderId: spiderId } });
  };

  const handleCatch = async () => {
    if (user) {
      await supabase.from("profile_settings").upsert({ id: user.id, has_completed_onboarding: true }, { onConflict: "id" });
    }
    onComplete();
    navigate("/upload");
  };

  const beats = [
    ["Catch spiders all week", "Photograph real ones. We identify each spider and give it attributes to match."],
    ["Spar to get stronger", "Three matches a day against other players' spiders."],
    ["Watch the Cup on Sunday", "Entries lock at 5 pm Pacific, then the bracket plays out."],
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) markComplete(); }}>
      <DialogContent
        className="max-h-[90dvh] w-[95vw] max-w-md overflow-y-auto focus-visible:outline-none"
        // Keep the dialog's own focus handling from scrolling the page behind it.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <LeagueBrand layout="symbol" width={72} decorative />
        <DialogTitle className="font-display pr-8 text-2xl font-extrabold leading-tight">Welcome to Spider League</DialogTitle>
        <DialogDescription>One tournament a week. Here's how it goes.</DialogDescription>
        <ol className="divide-y divide-border border-y border-border">
          {beats.map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[2rem_1fr] gap-3 py-4">
              <span className="font-score text-2xl font-bold leading-none text-primary">{i + 1}</span>
              <span><span className="block font-semibold leading-snug">{title}</span><span className="mt-0.5 block text-sm text-muted-foreground">{body}</span></span>
            </li>
          ))}
        </ol>
        {starterSpider && <p className="text-sm text-muted-foreground">We've put a starter spider, {starterSpider.nickname}, in your collection so it isn't empty. Only spiders you catch can {isDemo ? "spar" : "spar or enter the Cup"}.</p>}
        <div className="space-y-2">
          <Button size="lg" className="w-full" onClick={handleCatch}><Camera /> Upload your first spider</Button>
          <Button variant="ghost" className="w-full" onClick={markComplete} disabled={creatingSpider}>{creatingSpider ? <Loader2 className="animate-spin" /> : "Look around first"}</Button>
          <CreateAccountButton from="welcome" variant="ghost" className="w-full text-primary">Skip the demo and create an account</CreateAccountButton>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OnboardingModal;
