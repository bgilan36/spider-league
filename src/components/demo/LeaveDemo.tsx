import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { Button, type ButtonProps } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { scrollToPageTop } from "@/lib/scrollToPageTop";

/** Out of the demo and back to the front page, with the create-account form open when that's what they asked for. */
export function useLeaveDemo() {
  const { leaveDemo } = useAuth();
  const navigate = useNavigate();
  return async (from: string, form?: "signup") => {
    window.__lovableEvents?.track?.("project.demo_left", { from, next: form ?? "home" });
    // Home first, so no page has to cope with its player disappearing.
    navigate("/", { replace: true, state: form ? { auth: form } : null });
    const { error } = await leaveDemo();
    // The front page starts at the top, wherever they were in the demo.
    scrollToPageTop();
    if (!error) return;
    navigate("/", { replace: true, state: null });
    toast({ title: "You're still in the demo", description: "Check your connection and try again.", variant: "destructive" });
  };
}

type Props = { from: string } & Omit<ButtonProps, "onClick" | "asChild">;

/** Shown to demo players only. `from` says which button worked. */
export function CreateAccountButton({ from, children = "Create an account", ...button }: Props) {
  const { isDemo } = useAuth();
  const leave = useLeaveDemo();
  return isDemo ? <Button type="button" {...button} onClick={() => void leave(from, "signup")}>{children}</Button> : null;
}

export function ExitDemoButton({ from, children = "Exit demo", ...button }: Props) {
  const { isDemo } = useAuth();
  const leave = useLeaveDemo();
  return isDemo ? <Button type="button" variant="outline" {...button} onClick={() => void leave(from)}>{children}</Button> : null;
}
