"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function LoginForm() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const showDemoCredentials =
    !configured &&
    process.env.NEXT_PUBLIC_ENABLE_DEMO_CREDENTIALS === "true";
  const [email, setEmail] = useState(() =>
    showDemoCredentials ? "dhanush.kumar@orbit.team" : "",
  );
  const [password, setPassword] = useState(() =>
    showDemoCredentials ? "orbit-demo" : "",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email || password.length < 4) {
      toast.error("Check your details", {
        description: "Enter your work email and password to continue.",
      });
      return;
    }

    if (!configured) {
      setLoading(true);
      window.setTimeout(() => {
        toast.success("Welcome back, Dhanush", {
          description: "Taking you to your demo workspace.",
        });
        router.push("/workspace");
      }, 700);
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast.error("Could not sign you in", {
          description: error.message,
        });
        return;
      }

      toast.success("Welcome back", {
        description: "Taking you to your workspace.",
      });
      router.push("/workspace");
      router.refresh();
    } catch (error) {
      toast.error("Could not sign you in", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    if (!configured) {
      toast("Google sign-in", {
        description: "OAuth is enabled once Supabase auth is connected.",
      });
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        toast.error("Google sign-in failed", { description: error.message });
      }
    } catch (error) {
      toast.error("Google sign-in failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  const sendResetLink = async () => {
    if (!configured) {
      toast("Reset link preview", {
        description:
          "Connect Supabase Auth to send real password reset instructions.",
      });
      return;
    }

    if (!email) {
      toast.error("Enter your work email first.");
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/set-password`,
        },
      );
      if (error) {
        toast.error("Could not send the reset link", {
          description: error.message,
        });
        return;
      }
      toast.success("Reset link sent", {
        description: "Check your inbox for password reset instructions.",
      });
    } catch (error) {
      toast.error("Could not send the reset link", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  return (
    <div className="w-full max-w-[400px]">
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
          Sign in
        </p>
        <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.035em]">
          Welcome back
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Your people, your progress, your day — all in one place.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 bg-card/60 text-[11.5px]"
          onClick={signInWithGoogle}
        >
          <span className="text-[13px] font-black text-[#4285F4]">G</span>
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 bg-card/60 text-[11.5px]"
          onClick={() =>
            toast("Company SSO", {
              description: "SAML and Okta support arrive in phase 2.",
            })
          }
        >
          <Lock className="size-3.5" />
          Company SSO
        </Button>
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          or continue with email
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={signIn} className="space-y-3.5">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Work email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="pl-10"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <button
              type="button"
              onClick={sendResetLink}
              className="text-[10.5px] font-semibold text-primary transition-opacity hover:opacity-80"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              className="pl-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-muted-foreground">
          <span
            className={cn(
              "grid size-4 place-items-center rounded-[5px] border transition-colors",
              remember
                ? "border-primary bg-primary text-white"
                : "border-input bg-card",
            )}
          >
            {remember ? (
              <svg viewBox="0 0 12 12" className="size-2.5" fill="none">
                <path
                  d="M2.5 6.2 5 8.6l4.5-5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </span>
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="sr-only"
          />
          Keep me signed in on this device
        </label>

        <Button
          type="submit"
          variant="gradient"
          size="lg"
          className="w-full"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Signing you in…
            </>
          ) : (
            "Sign in to Orbit"
          )}
        </Button>
      </form>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-primary/15 bg-primary-soft/50 p-3">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          {configured ? (
            <>
              <span className="font-semibold text-foreground">
                Secure workspace.
              </span>{" "}
              Sign in with the Orbit account your People team invited you to.
            </>
          ) : showDemoCredentials ? (
            <>
              <span className="font-semibold text-foreground">
                Demo workspace.
              </span>{" "}
              Credentials are pre-filled — just sign in to explore.
            </>
          ) : (
            <>
              <span className="font-semibold text-foreground">
                Demo workspace.
              </span>{" "}
              Enter any email and password to explore.
            </>
          )}
        </p>
      </div>

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        New to Orbit?{" "}
        <button
          type="button"
          onClick={() =>
            toast("Ask People Experience", {
              description: "Ananya will set up your Orbit account.",
            })
          }
          className="font-semibold text-primary transition-opacity hover:opacity-80"
        >
          Talk to People Experience
        </button>
      </p>
    </div>
  );
}
