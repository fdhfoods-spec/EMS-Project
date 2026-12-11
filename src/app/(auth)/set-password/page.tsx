import { Suspense } from "react";
import type { Metadata } from "next";

import { SetPasswordForm } from "@/components/auth/set-password-form";
import { LogoMark } from "@/components/shared/logo";

export const metadata: Metadata = {
  title: "Set your password",
  description: "Finish setting up your Orbit account.",
};

export default function SetPasswordPage() {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_80%_0%,hsl(var(--primary)/0.08),transparent_60%)]" />
      <header className="relative flex items-center gap-2 px-5 py-4 sm:px-8">
        <LogoMark className="size-8" />
        <span className="text-[15px] font-bold tracking-tight">Orbit</span>
      </header>
      <div className="relative flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
        <div className="animate-fade-up w-full max-w-[420px] flex justify-center">
          <Suspense
            fallback={
              <div className="w-full max-w-[400px] rounded-2xl border border-border/70 bg-card p-6 text-center text-[13px] text-muted-foreground">
                Verifying your invitation…
              </div>
            }
          >
            <SetPasswordForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
