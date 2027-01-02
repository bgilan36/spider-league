import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import type { ProviderId } from "@/components/auth/providers";
import { samePerson } from "@/lib/samePerson";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signingIn: boolean;
  signOut: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string) => Promise<{ error: any }>;
  signInWith: (provider: ProviderId) => Promise<{ error: any }>;
  signInAsDemo: () => Promise<{ error: any }>;
  /** True for throwaway demo accounts (kept out of rankings and public feeds). */
  isDemo: boolean;
  /** End the demo. If that fails, the player is still in it. */
  leaveDemo: () => Promise<{ error: any }>;
}

export const isDemoEmail = (email?: string | null) => !!email && /^demo\+.*@spiderleague\.com$/i.test(email);

/** Logging out is for the device in your hand. Left to itself, Supabase ends the login on every device they use. */
const signOutHere = () => supabase.auth.signOut({ scope: "local" });

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUserRaw] = useState<User | null>(null);
  // A login renews itself every hour and each time the tab comes back. That's the same player, so nothing should start over.
  const setUser = useCallback((next: User | null) => setUserRaw((was) => samePerson(was, next) ? was : next), []);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    
    // Clear OAuth in progress flag if we're returning from OAuth
    const isOAuthCallback = window.location.hash.includes('access_token') || 
                             window.location.search.includes('code=');
    if (isOAuthCallback) {
      sessionStorage.removeItem('oauth_in_progress');
    }
    
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
        setSigningIn(false); // Always clear signingIn when auth state changes
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      // Skip rememberMe checks if this is an OAuth callback (URL has auth tokens)
      const isOAuthCallback = window.location.hash.includes('access_token') || 
                               window.location.search.includes('code=');
      
      // Check if user should remain logged in
      if (session && !isOAuthCallback) {
        const rememberMeTimestamp = localStorage.getItem('rememberMe');
        const tempSession = sessionStorage.getItem('tempSession');
        
        // If neither flag exists, the user didn't choose to stay logged in and browser was closed
        if (!rememberMeTimestamp && !tempSession) {
          localStorage.removeItem('rememberMe');
          sessionStorage.removeItem('tempSession');
          // Use async/await properly to ensure state is set after sign out completes
          signOutHere().finally(() => {
            setSession(null);
            setUser(null);
            setLoading(false);
          });
          return;
        }
        
        // If rememberMe exists, check if 30 days have passed
        if (rememberMeTimestamp && !tempSession) {
          const loginTime = parseInt(rememberMeTimestamp, 10);
          const thirtyDaysInMs = 30 * 24 * 60 * 60 * 1000;
          const now = Date.now();
          
          if (now - loginTime > thirtyDaysInMs) {
            localStorage.removeItem('rememberMe');
            sessionStorage.removeItem('tempSession');
            signOutHere().finally(() => {
              setSession(null);
              setUser(null);
              setLoading(false);
            });
            return;
          }
          // Counted from their last visit, so nobody who keeps playing is logged out.
          localStorage.setItem('rememberMe', String(now));
        }
      }
      
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [setUser]);

  const signIn = async (email: string, password: string) => {
    setSigningIn(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (!error) {
      // Keep showing loader until auth state change completes
      setTimeout(() => setSigningIn(false), 1500);
    } else {
      setSigningIn(false);
    }
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl
      }
    });
    return { error };
  };

  const signInWith = async (provider: ProviderId) => {
    setSigningIn(true);
    const redirectUrl = `${window.location.origin}/`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      }
    });
    if (error) {
      setSigningIn(false);
      return { error };
    }

    const url = data?.url;
    if (url) {
      try {
        // Store a flag to indicate OAuth flow is in progress
        sessionStorage.setItem('oauth_in_progress', 'true');
        // Navigate within the current window (Lovable preview friendly)
        // Sign-in pages refuse to load inside a frame, so leave one if we're in it.
        try { (window.top ?? window).location.href = url; } catch { window.location.href = url; }
      } catch {
        // Fallback to opening a new tab
        window.open(url, '_blank', 'noopener,noreferrer');
        sessionStorage.removeItem('oauth_in_progress');
        setSigningIn(false);
      }
    } else {
      setSigningIn(false);
    }
    return { error: null };
  };

  const signInAsDemo = async () => {
    setSigningIn(true);
    // Generate cryptographically secure random password
    const generateSecurePassword = () => {
      const array = new Uint8Array(16);
      crypto.getRandomValues(array);
      return Array.from(array, byte => byte.toString(36)).join('').slice(0, 16);
    };

    // Generate cryptographically secure random identifier for demo email
    const generateSecureId = () => {
      const array = new Uint8Array(8);
      crypto.getRandomValues(array);
      return Array.from(array, byte => byte.toString(36)).join('');
    };

    // Create a fresh ephemeral demo user with secure password and random identifier
    const demoEmail = `demo+${Date.now()}_${generateSecureId()}@spiderleague.com`;
    const password = generateSecurePassword();

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: demoEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { is_demo: true, name: 'Demo Player' },
      },
    });

    // Demo sessions survive refreshes and in-app navigation in this tab. Without this flag the
    // "remember me" check signed demo users out on the next page load.
    sessionStorage.setItem('tempSession', 'true');

    if (signUpError) {
      sessionStorage.removeItem('tempSession');
      setSigningIn(false);
      return { error: signUpError };
    } else if (signUpData?.session) {
      // Sign up returned a session when email confirmation is disabled
      window.__lovableEvents?.track?.("project.demo_started", { account_type: "demo" });
      setTimeout(() => setSigningIn(false), 1500);
      return { error: null };
    } else {
      // No session returned; try signing in again with the ephemeral email
      const signInResult = await supabase.auth.signInWithPassword({
        email: demoEmail,
        password,
      });
      if (!signInResult.error) {
        window.__lovableEvents?.track?.("project.demo_started", { account_type: "demo" });
        setTimeout(() => setSigningIn(false), 1500);
      } else {
        setSigningIn(false);
      }
      return { error: signInResult.error };
    }
  };
  const signOut = async () => {
    // Clear remember me flags and timestamp
    localStorage.removeItem('rememberMe');
    sessionStorage.removeItem('tempSession');
    await signOutHere();
  };

  const leaveDemo = async () => {
    setLeaving(true);
    try {
      const { error } = await signOutHere();
      // This device lets go before the server is told, so no answer doesn't mean they're still in it.
      if (error && (await supabase.auth.getSession()).data.session) return { error };
      localStorage.removeItem('rememberMe');
      sessionStorage.removeItem('tempSession');
      return { error: null };
    } catch (error) {
      return { error };
    } finally {
      setLeaving(false);
    }
  };
  const isDemo = isDemoEmail(user?.email);


  return (
    <AuthContext.Provider value={{ user, session, loading, signingIn, signOut, signIn, signUp, signInWith, signInAsDemo, isDemo, leaveDemo }}>
      {signingIn && <SpiderLogoLoader label="Logging you in" />}
      {leaving && <SpiderLogoLoader label="Leaving the demo" />}
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
