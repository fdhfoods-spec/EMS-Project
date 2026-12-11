import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

function buildFailureRedirect(
  origin: string,
  safeNext: string,
  message: string,
  reason: "expired" | "invalid" = "invalid",
) {
  if (safeNext === "/set-password") {
    return NextResponse.redirect(
      new URL(
        `/set-password?reason=${reason}&error=${encodeURIComponent(message)}`,
        origin,
      ),
    );
  }
  return NextResponse.redirect(
    new URL(`/login?error=${encodeURIComponent(message)}`, origin),
  );
}

function classifyAuthError(
  errorCode: string | null,
  message: string,
): "expired" | "invalid" {
  const combined = `${errorCode ?? ""} ${message}`.toLowerCase();
  if (
    combined.includes("expired") ||
    combined.includes("otp_expired") ||
    combined.includes("token_expired")
  ) {
    return "expired";
  }
  return "invalid";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const authError = url.searchParams.get("error");
  const authErrorCode = url.searchParams.get("error_code");
  const authErrorDescription = url.searchParams.get("error_description");
  const next = url.searchParams.get("next") ?? "/workspace";
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") ? next : "/workspace";

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=Supabase%20is%20not%20configured", url.origin),
    );
  }

  if (authError || authErrorDescription) {
    const message =
      authErrorDescription ||
      "This invitation or sign-in link is invalid or has expired.";
    const reason = classifyAuthError(authErrorCode, message);
    return buildFailureRedirect(url.origin, safeNext, message, reason);
  }

  if (tokenHash && type) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error) {
        const reason = classifyAuthError(
          (error as { code?: string }).code ?? null,
          error.message,
        );
        return buildFailureRedirect(url.origin, safeNext, error.message, reason);
      }
    } catch {
      return buildFailureRedirect(
        url.origin,
        safeNext,
        "Could not verify the invitation link. Please request a fresh invite.",
        "invalid",
      );
    }
  } else if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        const reason = classifyAuthError(
          (error as { code?: string }).code ?? null,
          error.message,
        );
        return buildFailureRedirect(url.origin, safeNext, error.message, reason);
      }
    } catch {
      return buildFailureRedirect(
        url.origin,
        safeNext,
        "Could not complete sign-in. Please request a fresh invite.",
        "invalid",
      );
    }
  }

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
