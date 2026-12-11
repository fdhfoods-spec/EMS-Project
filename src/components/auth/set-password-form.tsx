"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type SessionPhase = "checking" | "ready" | "invalid" | "activation_retry";

function parseHashParams(hash: string): URLSearchParams {
  const cleaned = hash.startsWith("#") ? hash.slice(1) : hash;
  return new URLSearchParams(cleaned);
}

export function SetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const configured = isSupabaseConfigured();

  const [phase, setPhase] = useState<SessionPhase>("checking");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<{
    title: string;
    description: string;
  } | null>(null);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const queryError = searchParams.get("error");
  const queryReason = searchParams.get("reason");

  useEffect(() => {
    let active = true;

    async function verifyInvitationSession() {
      if (!configured) {
        if (!active) return;
        setPhase("ready");
        return;
      }

      if (queryError) {
        const isExpired =
          queryReason === "expired" ||
          queryError.toLowerCase().includes("expired");
        if (!active) return;
        setSessionError({
          title: isExpired
            ? "Your invitation link has expired"
            : "This invitation link is invalid",
          description: isExpired
            ? "Invitation links expire after a short time for security. Ask your administrator to resend your invitation."
            : queryError,
        });
        setPhase("invalid");
        return;
      }

      try {
        const supabase = createSupabaseBrowserClient();

        // Handle implicit-flow hash fragments if Supabase returned tokens or errors in #hash.
        if (typeof window !== "undefined" && window.location.hash) {
          const hashParams = parseHashParams(window.location.hash);
          const hashError =
            hashParams.get("error_description") ?? hashParams.get("error");
          const hashErrorCode = hashParams.get("error_code");
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");

          // Clean sensitive tokens/errors from browser history immediately.
          window.history.replaceState(
            null,
            "",
            `${window.location.pathname}${window.location.search}`,
          );

          if (hashError) {
            const isExpired =
              hashErrorCode?.toLowerCase().includes("expired") ||
              hashError.toLowerCase().includes("expired");
            if (!active) return;
            setSessionError({
              title: isExpired
                ? "Your invitation link has expired"
                : "This invitation link is invalid",
              description: isExpired
                ? "Ask your administrator to resend your invitation from the Admin panel."
                : hashError,
            });
            setPhase("invalid");
            return;
          }

          if (accessToken && refreshToken) {
            const { error: setSessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (setSessionError) {
              if (!active) return;
              setSessionError({
                title: "Could not verify your invitation",
                description: setSessionError.message,
              });
              setPhase("invalid");
              return;
            }
          }
        }

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (userError || !user) {
          setSessionError({
            title: "No active invitation session",
            description:
              "Open the invitation link from your email to set your password. If the link has expired, ask your administrator to resend it.",
          });
          setPhase("invalid");
          return;
        }

        setUserEmail(user.email ?? null);
        setPhase("ready");
      } catch {
        if (!active) return;
        setSessionError({
          title: "Could not verify your invitation",
          description:
            "There was a problem checking your session. Please reopen your invitation link or ask your administrator for a fresh invite.",
        });
        setPhase("invalid");
      }
    }

    void verifyInvitationSession();
    return () => {
      active = false;
    };
  }, [configured, queryError, queryReason]);

  const activateAccount = useCallback(async () => {
    const response = await fetch("/api/auth/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };

    if (!response.ok) {
      throw new Error(
        payload.error ?? "Could not activate your employee profile.",
      );
    }
  }, []);

  const handleRetryActivation = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setActivationError(null);

    try {
      await activateAccount();
      toast.success("Account activated", {
        description: "Your Orbit workspace is ready.",
      });
      router.push("/workspace");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not complete account activation.";
      setActivationError(message);
      toast.error("Activation failed", { description: message });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || phase !== "ready") return;

    if (password.length < 8) {
      toast.error("Choose a stronger password", {
        description: "Use at least 8 characters.",
      });
      return;
    }

    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }

    if (!configured) {
      toast("Demo mode", {
        description: "Connect Supabase Auth to enable account setup.",
      });
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setActivationError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error("Could not set your password", {
          description: error.message,
        });
        return;
      }

      try {
        await activateAccount();
      } catch (actError) {
        const message =
          actError instanceof Error
            ? actError.message
            : "Your password was saved, but account activation could not be completed.";
        setActivationError(message);
        setPhase("activation_retry");
        toast.error("Password saved, activation pending", {
          description: "Click Retry activation to finish setting up your profile.",
        });
        return;
      }

      toast.success("Password updated & account activated", {
        description: "Your Orbit account is ready.",
      });
      router.push("/workspace");
      router.refresh();
    } catch (error) {
      toast.error("Could not set your password", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (phase === "checking") {
    return (
      <div className="w-full max-w-[400px] rounded-2xl border border-border/70 bg-card p-6 text-center shadow-sm">
        <Loader2 className="mx-auto size-6 animate-spin text-primary" />
        <h1 className="mt-3 text-[18px] font-semibold tracking-tight">
          Verifying your invitation…
        </h1>
        <p className="mt-1 text-[12.5px] text-muted-foreground">
          Please wait while we confirm your secure invitation session.
        </p>
      </div>
    );
  }

  if (phase === "invalid") {
    return (
      <div className="w-full max-w-[420px] rounded-2xl border border-danger/25 bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
            <AlertTriangle className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-danger">
              Invitation required
            </p>
            <h1 className="mt-1 text-[20px] font-bold tracking-tight">
              {sessionError?.title ?? "Invalid invitation session"}
            </h1>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
              {sessionError?.description ??
                "Please open the invitation link from your email or ask your administrator to resend it."}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="gradient" size="sm" className="flex-1">
            <Link href="/login">Go to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "activation_retry") {
    return (
      <div className="w-full max-w-[420px] rounded-2xl border border-warning/30 bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning">
            <RefreshCw className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-warning">
              Almost done
            </p>
            <h1 className="mt-1 text-[20px] font-bold tracking-tight">
              Finish activating your account
            </h1>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
              Your password has been saved, but we couldn&apos;t finish updating
              your employee profile status yet.
            </p>
            {activationError ? (
              <p className="mt-2 rounded-lg border border-danger/20 bg-danger-soft/40 px-3 py-2 text-[11.5px] text-danger">
                {activationError}
              </p>
            ) : null}
          </div>
        </div>
        <Button
          type="button"
          variant="gradient"
          size="lg"
          className="mt-5 w-full"
          disabled={loading}
          onClick={handleRetryActivation}
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Activating…
            </>
          ) : (
            <>
              <RefreshCw className="size-4" />
              Retry activation
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[400px]">
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
          Account setup
        </p>
        <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.035em]">
          Create your password
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Choose a password you&apos;ll use to access your Orbit workspace.
        </p>
        {userEmail ? (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-secondary/50 px-3 py-1 text-[11.5px] font-medium text-foreground">
            <Mail className="size-3.5 text-primary" />
            {userEmail}
          </div>
        ) : null}
      </div>

      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">New password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="pl-10 pr-10"
              required
              minLength={8}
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

        <div className="space-y-1.5">
          <Label htmlFor="confirm-password">Confirm password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Repeat your password"
              className="pl-10"
              required
              minLength={8}
            />
          </div>
        </div>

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
              Saving…
            </>
          ) : (
            "Save password & continue"
          )}
        </Button>
      </form>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-success/20 bg-success-soft/30 p-3">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Your invitation link is private. If it has expired, ask People
          Experience to send a fresh invite.
        </p>
      </div>
    </div>
  );
}
