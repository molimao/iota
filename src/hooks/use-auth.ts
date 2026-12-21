import { authCallbackIssue, authReturnUrl, type AuthIssue } from "@/lib/auth-errors";
import { consumePendingLogin, failPendingLogin, startPendingLogin, trackPendingLookupReturn } from "@/lib/analytics";
import { createContext, createElement, type ReactNode, useContext, useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { profileFromUser, type AuthProfile } from "@/lib/auth-profile";

export type { AuthProfile } from "@/lib/auth-profile";
export { profileFromUser } from "@/lib/auth-profile";

export type AuthState = AuthProfile & {
  ready: boolean;
  signingIn: boolean;
  error: string | null;
  signInWithGoogle: (entry?: "iota_lookup") => Promise<void>;
  signOut: () => Promise<void>;
};

const emptyProfile: AuthProfile = { userId: null, email: null, name: null, avatarUrl: null };

const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  return useContext(AuthContext)!;
}

export function AuthProvider({ children }: { children?: ReactNode }) {
  return createElement(AuthContext.Provider, { value: useAuthSession() }, children);
}

function useAuthSession(): AuthState {
  const [profile, setProfile] = useState<AuthProfile>(emptyProfile);
  const [ready, setReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { hash, search } = window.location;
    trackPendingLookupReturn(search, hash);
    const startupIssue: AuthIssue | null = authCallbackIssue(hash, search);
    if (startupIssue) {
      setError(startupIssue);
      failPendingLogin(startupIssue);
    }
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      failPendingLogin(startupIssue ?? "login_unavailable");
      setError(startupIssue ?? "login_unavailable");
      setReady(true);
    }, 12000);
    const apply = (user: User | null) => {
      if (!active) return;
      window.clearTimeout(timer);
      if (user) setError(null);
      setProfile(profileFromUser(user));
      setReady(true);
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user)
        consumePendingLogin(Date.now(), session.user.created_at);
      apply(session?.user ?? null);
    });
    void supabase.auth
      .getSession()
      .then(({ data: current, error: sessionError }) => {
        if (sessionError && active) {
          failPendingLogin(startupIssue ?? "login_unavailable");
          setError(startupIssue ?? "login_unavailable");
        }
        if (current.session?.user) consumePendingLogin(Date.now(), current.session.user.created_at);
        apply(current.session?.user ?? null);
      })
      .catch(() => {
        if (active) {
          window.clearTimeout(timer);
          failPendingLogin(startupIssue ?? "login_unavailable");
          setError(startupIssue ?? "login_unavailable");
          setReady(true);
        }
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async (entry?: "iota_lookup") => {
    setError(null);
    setSigningIn(true);
    try {
      startPendingLogin(entry);
      const redirect = authReturnUrl(window.location.href);
      const result =
        import.meta.env["VITE_IOTA_DIRECT_AUTH"] === "true"
          ? await supabase.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: redirect },
            })
          : await lovable.auth.signInWithOAuth("google", { redirect_uri: redirect });
      if (result.error) {
        try {
          failPendingLogin("login_failed");
        } catch {
          /* Best effort. */
        }
        setError("login_failed");
        return;
      }
      if (("redirected" in result && result.redirected) || ("data" in result && result.data?.url))
        return;
    } catch {
      try {
        failPendingLogin("login_failed");
      } catch {
        /* Best effort. */
      }
      setError("login_failed");
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(emptyProfile);
  }, []);

  return { ...profile, ready, signingIn, error, signInWithGoogle, signOut };
}
