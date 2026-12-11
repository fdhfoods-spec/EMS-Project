"use client";

import Link from "next/link";
import { ArrowRight, Mail, Send, Sparkles, UserPlus } from "lucide-react";

import { useOnboarding } from "@/hooks/use-onboarding";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function OnboardingSpotlight() {
  const { onboardings, ready } = useOnboarding();

  const total = onboardings.length;
  const awaitingResponse = onboardings.filter(
    (employee) => employee.status === "OFFER_SENT",
  ).length;
  const welcomePending = onboardings.filter(
    (employee) => employee.status === "OFFER_ACCEPTED",
  ).length;

  return (
    <Card className="relative overflow-hidden border-transparent bg-[linear-gradient(120deg,#1e1b4b,#312e81_52%,#0e7490)] text-white shadow-[0_24px_60px_-32px_rgba(30,27,75,0.7)]">
      <div className="pointer-events-none absolute -right-14 -top-20 size-56 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 size-52 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(255,255,255,0.08),transparent_45%)]" />

      <CardContent className="relative flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <UserPlus className="size-5" />
          </span>
          <div className="min-w-0">
            <Badge
              variant="outline"
              size="sm"
              className="border-white/20 bg-white/10 text-white"
            >
              <Sparkles className="size-3" />
              New in Orbit
            </Badge>
            <h2 className="mt-1.5 text-[16px] font-semibold tracking-tight sm:text-[17px]">
              Employee Onboarding &amp; Welcome Journey
            </h2>
            <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-white/60">
              Craft a branded offer letter, invite your candidate to accept, send
              a warm welcome email, and activate their Orbit account — all in one
              guided flow.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] font-medium text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <UserPlus className="size-3 text-white/50" />
                {ready ? total : "—"} in onboarding
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Send className="size-3 text-white/50" />
                {ready ? awaitingResponse : "—"} awaiting response
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-3 text-white/50" />
                {ready ? welcomePending : "—"} welcome emails due
              </span>
            </div>
          </div>
        </div>

        <Button
          asChild
          variant="secondary"
          size="sm"
          className="shrink-0 bg-white text-slate-900 hover:bg-white/90"
        >
          <Link href="/admin/onboarding">
            Open onboarding center
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
