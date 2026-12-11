"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Coffee,
  LogOut,
  MapPin,
  MoreHorizontal,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusDot } from "@/components/ui/status-dot";
import { ProgressRing } from "@/components/shared/progress-ring";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  verificationMethods,
} from "@/lib/constants";
import { useAttendance } from "@/hooks/use-attendance";
import {
  cn,
  formatDurationFromSeconds,
  formatMinutesAsHours,
  formatTime,
} from "@/lib/utils";
import type { VerificationMethod } from "@/types";

const DAILY_GOAL_SECONDS = 8 * 60 * 60;

function Burst() {
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {Array.from({ length: 12 }).map((_, index) => {
        const angle = (Math.PI * 2 * index) / 12;
        return (
          <motion.span
            key={index}
            initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            animate={{
              opacity: 0,
              scale: 0.2,
              x: Math.cos(angle) * (80 + (index % 3) * 18),
              y: Math.sin(angle) * (80 + (index % 3) * 18),
            }}
            transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "absolute left-1/2 top-1/2 size-1.5 rounded-full",
              index % 3 === 0
                ? "bg-primary"
                : index % 3 === 1
                  ? "bg-success"
                  : "bg-info",
            )}
          />
        );
      })}
    </div>
  );
}

export function AttendanceHero() {
  const {
    state,
    isReady,
    isCheckingIn,
    elapsedSeconds,
    checkIn,
    checkOut,
    reset,
  } = useAttendance();
  const [method, setMethod] = useState<VerificationMethod>("face");
  const [justCheckedIn, setJustCheckedIn] = useState(false);

  const isWorking = state.status === "working";
  const isCheckedOut = state.status === "checked-out";
  const goalPercent = Math.min(
    100,
    Math.round((elapsedSeconds / DAILY_GOAL_SECONDS) * 100),
  );
  const activeMethod =
    verificationMethods.find((item) => item.id === state.method) ??
    verificationMethods[0];

  const handleCheckIn = async () => {
    await checkIn(method);
    setJustCheckedIn(true);
    window.setTimeout(() => setJustCheckedIn(false), 1500);
    toast.success("You're checked in", {
      description: "Face ID verified · Your day is officially in motion.",
    });
  };

  const handleCheckOut = () => {
    checkOut();
    toast.success("Checked out", {
      description: `You worked ${formatMinutesAsHours(
        Math.max(1, Math.floor(elapsedSeconds / 60)),
      )} today. Go recharge.`,
    });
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
                <ShieldCheck className="size-3.5" />
                Smart attendance
              </Badge>
              {isWorking ? (
                <Badge variant="success" size="lg">
                  <StatusDot tone="success" pulse />
                  Live
                </Badge>
              ) : isCheckedOut ? (
                <Badge variant="info" size="lg">
                  <CheckCircle2 className="size-3.5" />
                  Day complete
                </Badge>
              ) : (
                <Badge variant="outline-muted" size="lg">
                  <StatusDot tone="muted" />
                  Not checked in
                </Badge>
              )}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0 rounded-full"
                  aria-label="Attendance options"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => reset()}>
                  <RotateCcw />
                  Preview check-in screen
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/attendance">
                    <Clock3 />
                    Open attendance center
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {isWorking ? (
              <motion.div
                key="working"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                <h2 className="mt-4 flex items-center gap-2.5 text-[26px] font-bold tracking-[-0.03em] sm:text-[30px]">
                  You&apos;re working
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
                  · {activeMethod.shortLabel} verified ·{" "}
                  <span className="font-medium text-foreground">On time</span>
                </p>

                <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      Live working time
                    </p>
                    <p className="number-tabular mt-1 text-[36px] font-bold leading-none tracking-[-0.04em] sm:text-[44px]">
                      {isReady
                        ? formatDurationFromSeconds(elapsedSeconds)
                        : "--:--:--"}
                    </p>
                  </div>
                  <Badge
                    variant="success"
                    size="lg"
                    className="mb-1.5 bg-success-soft/80"
                  >
                    <TrendingUp className="size-3" />
                    {goalPercent}% of daily goal
                  </Badge>
                </div>

                <div className="mt-5 h-2 overflow-hidden rounded-full bg-secondary">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${goalPercent}%` }}
                    transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-[linear-gradient(90deg,hsl(var(--primary)),hsl(258_88%_64%),hsl(var(--info)))]"
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] font-medium text-muted-foreground">
                  <span>{formatMinutesAsHours(Math.floor(elapsedSeconds / 60))} today</span>
                  <span>8h goal</span>
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    variant="gradient"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={handleCheckOut}
                  >
                    Check out
                    <LogOut className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={() =>
                      toast("Break tracking is coming soon", {
                        description: "For now, your time keeps running. Stretch anyway!",
                        icon: <Coffee className="size-4" />,
                      })
                    }
                  >
                    <Coffee className="size-4" />
                    Take a break
                  </Button>
                </div>
              </motion.div>
            ) : isCheckedOut ? (
              <motion.div
                key="checked-out"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                <h2 className="mt-4 text-[26px] font-bold tracking-[-0.03em] sm:text-[30px]">
                  That&apos;s a wrap, Dhanush.
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  You put in{" "}
                  <span className="font-semibold text-foreground">
                    {formatMinutesAsHours(Math.max(1, Math.floor(elapsedSeconds / 60)))}
                  </span>{" "}
                  of focused work today. Nicely done.
                </p>

                <div className="mt-5 grid max-w-md grid-cols-3 gap-2">
                  {[
                    {
                      label: "Checked in",
                      value: state.checkInAt
                        ? formatTime(state.checkInAt)
                        : "—",
                    },
                    {
                      label: "Checked out",
                      value: state.checkOutAt
                        ? formatTime(state.checkOutAt)
                        : "—",
                    },
                    {
                      label: "Total",
                      value: formatMinutesAsHours(
                        Math.max(1, Math.floor(elapsedSeconds / 60)),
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
                      <p className="mt-1 text-[13px] font-bold" suppressHydrationWarning>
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
                    onClick={handleCheckIn}
                    loading={isCheckingIn}
                  >
                    Check in again
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto"
                  >
                    <Link href="/attendance">View timesheet</Link>
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="before"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                <h2 className="mt-4 text-[26px] font-bold tracking-[-0.03em] sm:text-[30px]">
                  Ready to start your day?
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Pick a verification method and jump straight in.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:max-w-lg">
                  {verificationMethods.map((item) => {
                    const Icon = item.icon;
                    const selected = method === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setMethod(item.id)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all duration-200 active:scale-[0.98]",
                          selected
                            ? "border-primary/30 bg-primary-soft/60 shadow-sm"
                            : "border-border/70 bg-card/50 hover:border-border hover:bg-card",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-xl transition-colors",
                            selected
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground",
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-semibold">
                            {item.shortLabel}
                          </span>
                          <span className="block truncate text-[10.5px] text-muted-foreground">
                            {item.description}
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
                    onClick={handleCheckIn}
                    loading={isCheckingIn}
                  >
                    Check in
                    <ArrowRight className="size-4" />
                  </Button>
                  <p className="text-[11px] text-muted-foreground">
                    {verificationMethods.find((item) => item.id === method)?.label}{" "}
                    · takes about 2 seconds
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-3.5 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5 text-info" />
              Bengaluru HQ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3.5 text-primary" />
              Hybrid · 9:00 AM – 6:00 PM
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              Geofence active
            </span>
          </div>
        </div>

        <div className="relative hidden min-h-[250px] items-center justify-center sm:flex">
          <div className="pointer-events-none absolute size-[260px] rounded-full border border-primary/10" />
          <div className="pointer-events-none absolute size-[300px] rounded-full border border-dashed border-primary/10" />
          <div className="absolute inset-0 m-auto size-44 rounded-full bg-primary/10 blur-3xl" />

          {justCheckedIn ? <Burst /> : null}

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
                      {isReady
                        ? formatMinutesAsHours(Math.floor(elapsedSeconds / 60))
                        : "—"}
                    </span>
                    <span className="mt-0.5 text-[10.5px] font-medium text-muted-foreground">
                      of 8h daily goal
                    </span>
                    <span className="mt-2.5 rounded-full bg-card/80 px-2.5 py-1 text-[9.5px] font-semibold text-muted-foreground shadow-sm">
                      {goalPercent}% complete
                    </span>
                  </>
                ) : isCheckedOut ? (
                  <>
                    <CheckCircle2 className="size-8 text-success" />
                    <span className="mt-2 text-[15px] font-bold">Day complete</span>
                    <span className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {formatMinutesAsHours(Math.floor(elapsedSeconds / 60))} logged
                    </span>
                  </>
                ) : (
                  <>
                    <motion.span
                      animate={{ scale: [1, 1.04, 1] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                      className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary"
                    >
                      <ScanFace className="size-7" />
                    </motion.span>
                    <span className="mt-2.5 text-[13px] font-bold">
                      Face ID ready
                    </span>
                    <span className="mt-0.5 text-[10.5px] text-muted-foreground">
                      Position your face to begin
                    </span>
                  </>
                )}
              </div>
            </ProgressRing>

            {isWorking ? (
              <>
                <motion.div
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="absolute -right-8 top-6 rounded-xl border border-border/70 bg-card/90 px-3 py-2 shadow-soft backdrop-blur"
                >
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <ShieldCheck className="size-3 text-success" />
                    Verified
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold">Face ID · On time</p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.45 }}
                  className="absolute -left-7 bottom-8 rounded-xl border border-border/70 bg-card/90 px-3 py-2 shadow-soft backdrop-blur"
                >
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <MapPin className="size-3 text-info" />
                    Location
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold">Bengaluru HQ</p>
                </motion.div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}
