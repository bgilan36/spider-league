import SignInForm, { AUTH_TEXT, type AuthMode } from "@/components/auth/SignInForm";
import LeagueBrand from "@/components/brand/LeagueBrand";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type { AuthMode };

/** Create an account or log in, without leaving the page. */
export default function AuthDialog({ mode, onModeChange }: { mode: AuthMode | null; onModeChange: (mode: AuthMode | null) => void }) {
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onModeChange(null)}>
      <DialogContent className="block max-h-[94dvh] max-w-md overflow-y-auto p-6 sm:p-8">
        <LeagueBrand layout="display" width={168} decorative className="mx-auto mb-5" />
        <DialogTitle className="font-display text-center text-2xl font-extrabold">{AUTH_TEXT[mode ?? "login"][0]}</DialogTitle>
        <DialogDescription className="mb-6 mt-2 text-center text-base">{AUTH_TEXT[mode ?? "login"][1]}</DialogDescription>
        {mode && <SignInForm mode={mode} onModeChange={onModeChange} />}
      </DialogContent>
    </Dialog>
  );
}
