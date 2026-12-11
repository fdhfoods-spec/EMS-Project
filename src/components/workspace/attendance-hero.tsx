"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  Globe2,
  Home,
  Laptop,
  Loader2,
  LogOut,
  MapPin,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusDot } from "@/components/ui/status-dot";
import { ProgressRing } from "@/components/shared/progress-ring";
import { useAttendance } from "@/hooks/use-attendance";
import type { AttendanceWorkMode } from "@/lib/validation/attendance";
import {
  formatAttendanceWrapUpHeadline,
  type WorkspaceIdentity,
} from "@/lib/workspace-identity";
import {
  cn,
  formatDurationFromSeconds,
  formatMinutesAsHours,
  formatTime,
} from "@/lib/utils";

const DAILY_GOAL_SECONDS = 8 * 60 * 60;

const WORK_MODE_OPTIONS: Array<{
  id: AttendanceWorkMode;
  label: string;
  description: string;
  icon: typeof Building2;
}> = [
  {
    id: "office",
    label: "In office",
    description: "Working on-site",
    icon: Building2,
  },
  {
    id: "hybrid",
    label: "Hybrid",
    description: "Split office & remote",
    icon: Laptop,
  },
  {
    id: "remote",
    label: "Remote",
    description: "Working remotely",
    icon: Home,
  },
];

function formatWorkModeLabel(mode: AttendanceWorkMode): string {
  switch (mode) {
    case "office":
      return "In office";
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
  }
}

export function AttendanceHero({
  identity,
}: {
  identity: WorkspaceIdentity;
}) {
  const router = useRouter();
  const {
    state,
    summary,
    defaultWorkMode,
    isReady,
    isLoading,
    isCheckingIn,
    isCheckingOut,
    error,
    elapsedSeconds,
    refresh,
    checkIn,
    checkOut,
  } = useAttendance();

  const [selectedWorkMode, setSelectedWorkMode] =
    useState<AttendanceWorkMode>(defaultWorkMode);

  useEffect(() => {
    setSelectedWorkMode(defaultWorkMode);
  }, [defaultWorkMode]);

  const isWorking = state.status === "working";
  const isCheckedOut = state.status === "checked-out";
  const goalPercent = Math.min(
    100,
    Math.round((elapsedSeconds / DAILY_GOAL_SECONDS) * 100),
  );

  const handleCheckIn = async () => {
    try {
      await checkIn(selectedWorkMode);
      toast.success("Web check-in recorded", {
        description: `Checked in (${formatWorkModeLabel(selectedWorkMode)}) · Timestamp saved to Supabase.`,
      });
      router.refresh();
    } catch (err) {
      toast.error("Check-in failed", {
        description:
          err instanceof Error ? err.message : "Could not record check-in.",
      });
    }
  };

  const handleCheckOut = async () => {
    try {
      await checkOut();
      toast.success("Web check-out recorded", {
        description: "Your shift duration has been saved to your attendance log.",
      });
      router.refresh();
    } catch (err) {
      toast.error("Check-out failed", {
        description:
          err instanceof Error ? err.message : "Could not record check-out.",
      });
    }
  };

  return (
    <Card className="relative overflow-hidden rounded-[28px] border-primary/10 bg-[linear-gradient(140deg,hsl(var(--card)),hsl(var(--primary)/0.055)_60%,hsl(var(--info)/0.035))] p-0 shadow-card">
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[linear-gradient(90deg,transparent,hsl(var(--primary)/0.55),transparent)]" />
      <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="dot-grid pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-[0.16] [mask-image:linear-gradient(to_left,black,transparent)]" />

      <div className="relative grid gap-7 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:p-7">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="soft" size="lg" className="backdrop-blur">
                <Globe2 className="size-3.5" />
                Web attendance
              </Badge>
              {!isReady && isLoading ? (
                <Badge variant="outline-muted" size="lg">
                  <Loader2 className="size-3 animate-spin" />
                  Syncing
                </Badge>
              ) : isWorking ? (
                <Badge variant="success" size="lg">
                  <StatusDot tone="success" pulse />
                  Checked in
                </Badge>
              ) : isCheckedOut ? (
                <Badge variant="info" size="lg">
                  <CheckCircle2 className="size-3.5" />
                  Checked out
                </Badge>
              ) : (
                <Badge variant="outline-muted" size="lg">
                  <StatusDot tone="muted" />
                  Not checked in
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="shrink-0 rounded-full"
                aria-label="Refresh attendance status"
                disabled={isLoading}
                onClick={() => void refresh()}
              >
                <RefreshCw
                  className={cn("size-3.5", isLoading && "animate-spin")}
                />
              </Button>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden h-8 rounded-full px-3 text-[11px] sm:inline-flex"
              >
                <Link href="/attendance">
                  <Clock3 className="size-3.5" />
                  History
                </Link>
              </Button>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-[12px] text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            {!isReady && isLoading ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-8 text-sm text-muted-foreground"
              >
                Checking your active attendance session…
              </motion.div>
            ) : isWorking ? (
              <motion.div
                key="working"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className="mt-4 flex items-center gap-2.5 text-[26px] font-bold tracking-[-0.03em] sm:text-[30px]">
                  You&apos;re checked in
                  <span className="relative flex size-2.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-success" />
                  </span>
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Started at{" "}
                  <span
                    className="font-semibold text-foreground"
                    suppressHydrationWarning
                  >
                    {state.checkInAt ? formatTime(state.checkInAt) : "—"}
                  </span>{" "}
                  · Web check-in ·{" "}
                  <span className="font-medium text-foreground">
                    {formatWorkModeLabel(state.workMode)}
                  </span>
                </p>

                <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      Current shift duration
                    </p>
                    <p className="number-tabular mt-1 text-[36px] font-bold leading-none tracking-[-0.04em] sm:text-[44px]">
                      {formatDurationFromSeconds(elapsedSeconds)}
                    </p>
                  </div>
                  <Badge
                    variant="success"
                    size="lg"
                    className="mb-1.5 bg-success-soft/80"
                  >
                    <TrendingUp className="size-3" />
                    {goalPercent}% of 8h benchmark
                  </Badge>
                </div>

                <div className="mt-5 h-2 overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${goalPercent}%` }}
                    transition={{ duration: 0.8 }}
                    className="h-full rounded-full bg-[linear-gradient(90deg,hsl(var(--primary)),hsl(258_88%_64%),hsl(var(--info)))]"
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] font-medium text-muted-foreground">
                  <span>
                    {formatMinutesAsHours(Math.floor(elapsedSeconds / 60))}{" "}
                    elapsed
                  </span>
                  <span>8h benchmark</span>
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    variant="gradient"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={() => void handleCheckOut()}
                    loading={isCheckingOut}
                    disabled={isCheckingOut}
                  >
                    Web check-out
                    <LogOut className="size-4" />
                  </Button>
                </div>
              </motion.div>
            ) : isCheckedOut ? (
              <motion.div
                key="checked-out"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className="mt-4 text-[26px] font-bold tracking-[-0.03em] sm:text-[30px]">
                  {formatAttendanceWrapUpHeadline(identity.firstName)}
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Your latest shift was recorded via web check-out.
                </p>

                <div className="mt-5 grid max-w-md grid-cols-3 gap-2">
                  {[
                    {
                      label: "Checked in",
                      value: state.checkInAt ? formatTime(state.checkInAt) : "—",
                    },
                    {
                      label: "Checked out",
                      value: state.checkOutAt
                        ? formatTime(state.checkOutAt)
                        : "—",
                    },
                    {
                      label: "Duration",
                      value: formatMinutesAsHours(
                        Math.floor(elapsedSeconds / 60),
                      ),
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-border/60 bg-card/60 px-3 py-2.5"
                    >
                      <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                        {item.label}
                      </p>
                      <p
                        className="mt-1 text-[13px] font-bold"
                        suppressHydrationWarning
                      >
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="gradient"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={() => void handleCheckIn()}
                    loading={isCheckingIn}
                    disabled={isCheckingIn}
                  >
                    Start new web check-in
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto"
                  >
                    <Link href="/attendance">View attendance history</Link>
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="before"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className="mt-4 text-[26px] font-bold tracking-[-0.03em] sm:text-[30px]">
                  Ready to start your shift?
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Choose your work mode and record your web check-in.
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 sm:max-w-lg">
                  {WORK_MODE_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const selected = selectedWorkMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSelectedWorkMode(option.id)}
                        className={cn(
                          "flex flex-col items-start gap-1.5 rounded-2xl border px-3 py-2.5 text-left transition-all duration-200 active:scale-[0.98]",
                          selected
                            ? "border-primary/35 bg-primary-soft/60 shadow-sm"
                            : "border-border/70 bg-card/50 hover:border-border hover:bg-card",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
                            selected
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground",
                          )}
                        >
                          <Icon className="size-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-semibold">
                            {option.label}
                          </span>
                          <span className="block truncate text-[10px] text-muted-foreground">
                            {option.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    variant="gradient"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={() => void handleCheckIn()}
                    loading={isCheckingIn}
                    disabled={isCheckingIn}
                  >
                    Web check-in
                    <ArrowRight className="size-4" />
                  </Button>
                  <p className="text-[11px] text-muted-foreground">
                    Server-timestamped ({summary?.orgTimezone ?? "Asia/Kolkata"})
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-3.5 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5 text-info" />
              {identity.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3.5 text-primary" />
              Profile mode: {identity.workMode}
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5">
              <Globe2 className="size-3.5 text-muted-foreground" />
              {summary?.orgTimezone ?? "Asia/Kolkata"}
            </span>
          </div>
        </div>

        <div className="relative hidden min-h-[250px] items-center justify-center sm:flex">
          <div className="pointer-events-none absolute size-[260px] rounded-full border border-primary/10" />
          <div className="pointer-events-none absolute size-[300px] rounded-full border border-dashed border-primary/10" />
          <div className="absolute inset-0 m-auto size-44 rounded-full bg-primary/10 blur-3xl" />

          <div className="relative">
            <ProgressRing
              value={isWorking ? Math.max(3, goalPercent) : isCheckedOut ? 100 : 0}
              size={228}
              strokeWidth={9}
            >
              <div className="flex flex-col items-center text-center">
                {isWorking ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-success">
                      <StatusDot tone="success" pulse />
                      Working
                    </span>
                    <span className="number-tabular mt-1.5 text-[25px] font-extrabold tracking-[-0.04em]">
                      {formatMinutesAsHours(Math.floor(elapsedSeconds / 60))}
                    </span>
                    <span className="mt-0.5 text-[10.5px] font-medium text-muted-foreground">
                      of 8h benchmark
                    </span>
                    <span className="mt-2.5 rounded-full bg-card/80 px-2.5 py-1 text-[9.5px] font-semibold text-muted-foreground shadow-sm">
                      {formatWorkModeLabel(state.workMode)}
                    </span>
                  </>
                ) : isCheckedOut ? (
                  <>
                    <CheckCircle2 className="size-8 text-success" />
                    <span className="mt-2 text-[15px] font-bold">
                      Shift complete
                    </span>
                    <span className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {formatMinutesAsHours(Math.floor(elapsedSeconds / 60))}{" "}
                      logged
                    </span>
                  </>
                ) : (
                  <>
                    <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                      <Clock3 className="size-7" />
                    </span>
                    <span className="mt-2.5 text-[13px] font-bold">
                      Web check-in
                    </span>
                    <span className="mt-0.5 text-[10.5px] text-muted-foreground">
                      No active shift yet
                    </span>
                  </>
                )}
              </div>
            </ProgressRing>
          </div>
        </div>
      </div>
    </Card>
  );
}
