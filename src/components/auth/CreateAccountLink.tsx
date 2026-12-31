import { Link, useLocation } from "react-router-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Straight to the sign-up form, and back to `next` (or this page) once they're in. */
export default function CreateAccountLink({ next, children = "Create an account", onNavigate, ...button }: { next?: string; onNavigate?: () => void } & Omit<ButtonProps, "asChild" | "onClick">) {
  const { pathname, search } = useLocation();
  return <Button asChild {...button}><Link to="/auth" state={{ mode: "signup", next: next ?? pathname + search }} onClick={onNavigate}>{children}</Link></Button>;
}
