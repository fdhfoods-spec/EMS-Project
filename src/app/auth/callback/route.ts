import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = url.searchParams.get("next") ?? "/workspace";
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") ? next : "/workspace";

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=Supabase%20is%20not%20configured", url.origin),
    );
  }

  if (tokenHash && type) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error) {
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent(error.message)}`,
            url.origin,
          ),
        );
      }
    } catch {
      return NextResponse.redirect(
        new URL("/login?error=Could%20not%20verify%20the%20link", url.origin),
      );
    }
  } else if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent(error.message)}`,
            url.origin,
          ),
        );
      }
    } catch {
      return NextResponse.redirect(
        new URL("/login?error=Could%20not%20complete%20sign-in", url.origin),
      );
    }
  }

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
