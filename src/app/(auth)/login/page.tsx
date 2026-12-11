import type { Metadata } from "next";
import { CheckCircle2, Heart, Trophy } from "lucide-react";

import { LoginForm } from "@/components/auth/login-form";
import { LogoMark } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Orbit workspace.",
};

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-[#0a0a16] p-8 text-white lg:flex lg:flex-col xl:p-12">
        <div className="pointer-events-none absolute -left-24 top-[-10%] size-[420px] rounded-full bg-primary/40 blur-[120px]" />
        <div className="pointer-events-none absolute -right-20 bottom-[-10%] size-[360px] rounded-full bg-info/25 blur-[110px]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute right-[-18%] top-[14%] size-[520px] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-[-8%] top-[24%] size-[380px] rounded-full border border-dashed border-white/10" />

        <div className="relative flex items-center gap-2.5">
          <LogoMark className="size-9" />
          <div className="leading-none">
            <p className="text-[17px] font-bold tracking-tight">Orbit</p>
            <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.22em] text-white/40">
              Experience OS
            </p>
          </div>
        </div>

        <div className="relative mt-auto max-w-md animate-fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white/60">
            <span className="size-1.5 rounded-full bg-success" />
            Built for people-first teams
          </span>
          <h2 className="mt-4 text-[38px] font-bold leading-[1.05] tracking-[-0.04em] xl:text-[44px]">
            Where great teams
            <br />
            feel at{" "}
            <span className="bg-[linear-gradient(100deg,#a5b4fc,#818cf8,#67e8f9)] bg-clip-text text-transparent">
              home.
            </span>
          </h2>
          <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-white/50">
            Attendance, appreciation, challenges, and identity — one calm place
            for the people who make work feel human.
          </p>
        </div>

        <div className="relative mt-8 h-[186px] max-w-md">
          <div className="absolute left-0 top-0 w-[230px] -rotate-[3deg] rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/40">
                Attendance
              </span>
              <span className="inline-flex items-center gap-1 text-[8.5px] font-semibold text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                Live
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-primary/25 text-primary-foreground">
                <CheckCircle2 className="size-4 text-indigo-300" />
              </span>
              <div>
                <p className="text-[11.5px] font-semibold">Checked in · 09:12 AM</p>
                <p className="text-[9px] text-white/40">Face ID · Bengaluru HQ</p>
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[68%] rounded-full bg-[linear-gradient(90deg,#818cf8,#67e8f9)]" />
            </div>
            <p className="mt-1.5 text-[8.5px] text-white/40">4h 32m focused today</p>
          </div>

          <div className="absolute right-0 top-12 w-[200px] rotate-[4deg] rounded-2xl border border-white/10 bg-[#12122a]/90 p-3.5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Heart className="size-3.5 text-rose-400" />
              <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/40">
                Appreciation
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-white/80">
              “The attendance timer feels ridiculously smooth.”
            </p>
            <div className="mt-2.5 flex items-center gap-1.5">
              <EmployeeAvatar name="Aarav Mehta" size="xs" />
              <span className="text-[8.5px] text-white/40">from Aarav · just now</span>
            </div>
          </div>

          <div className="absolute bottom-0 left-10 flex w-[210px] rotate-[1deg] items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] p-3 shadow-xl backdrop-blur-md">
            <span className="grid size-8 place-items-center rounded-xl bg-amber-400/15">
              <Trophy className="size-4 text-amber-300" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-semibold">Deep Work Sprint</p>
              <p className="text-[8.5px] text-white/40">4 of 6 sessions · +250 pts</p>
            </div>
            <span className="text-[10px] font-bold text-amber-300">67%</span>
          </div>
        </div>

        <div className="relative mt-auto flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-[10px] text-white/40">
          <span>
            <span className="font-bold text-white/80">92%</span> engagement
          </span>
          <span>
            <span className="font-bold text-white/80">2×</span> faster onboarding
          </span>
          <span className="ml-auto">10 teammates, one home</span>
        </div>
      </div>

      <div className="relative flex min-h-dvh flex-col bg-background lg:min-h-0">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_80%_0%,hsl(var(--primary)/0.08),transparent_60%)]" />
        <div className="relative flex items-center justify-between px-5 py-4 lg:justify-end">
          <div className="flex items-center gap-2 lg:hidden">
            <LogoMark className="size-8" />
            <span className="text-[15px] font-bold tracking-tight">Orbit</span>
          </div>
          <ThemeToggle />
        </div>

        <div className="relative flex flex-1 items-center justify-center px-5 pb-10 pt-2 sm:px-8">
          <div className="animate-fade-up">
            <LoginForm />
            <p className="mt-8 text-center text-[9.5px] text-muted-foreground/60">
              By signing in you agree to Orbit&apos;s Terms and Privacy Policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
