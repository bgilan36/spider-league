import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/auth/AuthProvider";
import LeagueBrand from "@/components/brand/LeagueBrand";

export type AuthMode = "signup" | "login";

/** Create an account or log in, with Google or email. */
export default function AuthDialog({ mode, onModeChange }: { mode: AuthMode | null; onModeChange: (mode: AuthMode | null) => void }) {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const isSignUp = mode === "signup";
  const setIsSignUp = (v: boolean) => onModeChange(v ? "signup" : "login");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive"
      });
      return;
    }
    setLoading(true);
    try {
      const {
        error
      } = isSignUp ? await signUp(email, password) : await signIn(email, password);
      if (error) {
        let message = error.message;
        if (error.message.includes("Invalid login credentials")) {
          message = "Invalid email or password";
        } else if (error.message.includes("User already registered")) {
          message = "This email is already registered. Try signing in instead.";
        }
        toast({
          title: isSignUp ? "Your account wasn't created" : "You're not logged in",
          description: message,
          variant: "destructive"
        });
      } else {
        // Set remember me preference on successful sign in
        if (!isSignUp) {
          if (rememberMe) {
            // Store timestamp for 30-day expiration check
            localStorage.setItem('rememberMe', Date.now().toString());
          } else {
            sessionStorage.setItem('tempSession', 'true');
            localStorage.removeItem('rememberMe');
          }
        }
        if (isSignUp) {
          toast({
            title: "Account created!",
            description: "Please check your email to verify your account."
          });
        } else {
          toast({
            title: "Welcome back!",
            description: "You've successfully signed in."
          });
        }
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Something went wrong",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onModeChange(null)}>
      <DialogContent className="max-h-[94dvh] max-w-md overflow-y-auto p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{isSignUp ? "Create an account" : "Log in"}</DialogTitle>
          <DialogDescription>Use Google or your email.</DialogDescription>
        </DialogHeader>
          <Card className="w-full border-0 bg-transparent shadow-none">
            <CardHeader className="pt-8 text-center">
              <LeagueBrand layout="display" width={188} className="mx-auto mb-5" />
              <CardTitle>{isSignUp ? "Create an account" : "Log in"}</CardTitle>
              <CardDescription>
                {isSignUp ? "Your first spider could be in Sunday's Cup." : "Welcome back."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 mb-4">
                <Button type="button" variant="outline" className="google-account-button w-full" onClick={async () => {
                setLoading(true);
                // Store remember preference with timestamp (default to true for Google auth)
                localStorage.setItem('rememberMe', Date.now().toString());
                const {
                  error
                } = await signInWithGoogle();
                if (error) {
                  toast({
                    title: "Google sign-in failed",
                    description: error.message,
                    variant: "destructive"
                  });
                  setLoading(false);
                }
                // On success, Supabase will redirect to Google and come back
              }} disabled={loading}>
                  {/* Simple Google "G" svg */}
                  <svg className="mr-2 h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  Continue with Google
                </Button>
                <div className="text-center text-xs text-muted-foreground">or continue with email</div>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} required />
                </div>
                {!isSignUp && <div className="flex items-center space-x-2">
                    <Checkbox id="remember-main" checked={rememberMe} onCheckedChange={checked => setRememberMe(checked as boolean)} />
                    <Label htmlFor="remember-main" className="text-sm font-normal cursor-pointer">
                      Keep me logged in for 30 days
                    </Label>
                  </div>}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {isSignUp ? "Creating your account…" : "Logging in…"}
                    </> : isSignUp ? "Create an account" : "Log in"}
                </Button>
              </form>
              
              <div className="mt-4 text-center">
                <Button variant="link" onClick={() => {
                setIsSignUp(!isSignUp);
                setEmail("");
                setPassword("");
              }}>
                  {isSignUp ? "Already have an account? Log in" : "New here? Create an account"}
                </Button>
              </div>
            </CardContent>
          </Card>
      </DialogContent>
    </Dialog>
  );
}
