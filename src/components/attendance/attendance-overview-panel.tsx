"use client";

import {
  AlertCircle,
  CalendarCheck2,
  CalendarX2,
  CheckCircle2,
  Clock3,
  Flame,
  Loader2,
  Minus,
  Timer,
} from "lucide-react";

import { useAttendance } from "@/hooks/use-attendance";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  cn,
  formatDateShort,
  formatMinutesAsHours,
  formatTime,
  percentage,
} from "@/lib/utils";

function formatWorkMode(mode: string): string {
  switch (mode) {
    case "office":
      return "In office";
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    default:
      return mode;
  }
}

export function AttendanceOverviewPanel() {
  const { summary, history, isLoading, isReady, error } = useAttendance();

  if (!isReady && isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2.5 py-12 text-[12.5px] text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Loading your attendance records…
        </CardContent>
      </Card>
    );
  }

  if (error && !summary) {
    return (
      <Card>
        <CardContent className="flex items-start gap-3 p-5 text-[12.5px]">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <AlertCircle className="size-4" />
          </span>
          <div>
            <p className="font-semibold">Attendance records unavailable</p>
            <p className="mt-0.5 text-muted-foreground">{error}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const weekDays = summary?.weekDays ?? [];
  const totalModeLogs = summary
    ? summary.workModeBreakdown.office +
      summary.workModeBreakdown.remote +
      summary.workModeBreakdown.hybrid
    : 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Flame className="size-4" />}
          label="Current streak"
          value={`${summary?.currentStreakDays ?? 0} ${
            (summary?.currentStreakDays ?? 0) === 1 ? "day" : "days"
          }`}
          description="Consecutive logged days"
          tone="warning"
        />
        <StatCard
          icon={<CalendarCheck2 className="size-4" />}
          label="Days logged (30d)"
          value={summary?.presentDaysLast30 ?? 0}
          description="Distinct working days"
          tone="success"
        />
        <StatCard
          icon={<Timer className="size-4" />}
          label="Avg. hours (30d)"
          value={
            summary && summary.averageHoursLast30 > 0
              ? `${summary.averageHoursLast30}h`
              : "—"
          }
          description="Across completed shifts"
          tone="info"
        />
        <StatCard
          icon={<Clock3 className="size-4" />}
          label="Completed today"
          value={
            summary && summary.todayMinutes > 0
              ? formatMinutesAsHours(summary.todayMinutes)
              : "0m"
          }
          description={summary?.orgTimezone ?? "Asia/Kolkata"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:gap-5">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
                This week
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Real logged hours across Monday to Friday
              </p>
            </div>
            {weekDays.length >= 5 ? (
              <Badge variant="outline-muted" size="sm">
                {formatDateShort(`${weekDays[0].workDate}T00:00:00Z`)} –{" "}
                {formatDateShort(`${weekDays[4].workDate}T00:00:00Z`)}
              </Badge>
            ) : null}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
              {weekDays.map((day) => {
                const isToday = day.workDate === summary?.todayWorkDate;
                const iconMeta =
                  day.status === "working"
                    ? {
                        label: "Working",
                        className: "bg-primary-soft text-primary",
                        Icon: Clock3,
                      }
                    : day.status === "present"
                      ? {
                          label: "Logged",
                          className: "bg-success-soft text-success",
                          Icon: CheckCircle2,
                        }
                      : day.status === "future"
                        ? {
                            label: "Upcoming",
                            className: "bg-secondary text-muted-foreground",
                            Icon: Minus,
                          }
                        : {
                            label: "No log",
                            className: "bg-secondary text-muted-foreground",
                            Icon: Minus,
                          };
                const Icon = iconMeta.Icon;

                return (
                  <div
                    key={day.workDate}
                    className={cn(
                      "relative rounded-2xl border p-2 text-center transition-colors sm:p-3",
                      isToday
                        ? "border-primary/30 bg-primary-soft/40 shadow-sm"
                        : "border-border/60 bg-card/40",
                    )}
                  >
                    {isToday ? (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-primary px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-wider text-primary-foreground">
                        Today
                      </span>
                    ) : null}
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                      {day.label}
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-muted-foreground/70">
                      {formatDateShort(`${day.workDate}T00:00:00Z`)}
                    </p>
                    <span
                      className={cn(
                        "mx-auto mt-2 grid size-7 place-items-center rounded-lg sm:mt-3 sm:size-8",
                        iconMeta.className,
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <p className="mt-1.5 truncate text-[9.5px] font-semibold sm:text-[10.5px]">
                      {iconMeta.label}
                    </p>
                    <p className="text-[9px] text-muted-foreground sm:text-[9.5px]">
                      {day.hours > 0 ? `${day.hours}h` : "—"}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
              Work mode &amp; leave
            </h2>
            <p className="text-[12px] text-muted-foreground">
              Logged work modes over the last 30 days
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            {totalModeLogs === 0 ? (
              <p className="rounded-xl border border-dashed border-border/70 bg-secondary/20 px-3 py-4 text-center text-[11.5px] text-muted-foreground">
                No check-ins recorded in the last 30 days yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {(
                  [
                    { key: "office", label: "In office", tone: "bg-primary" },
                    { key: "hybrid", label: "Hybrid", tone: "bg-success" },
                    { key: "remote", label: "Remote", tone: "bg-info" },
                  ] as const
                ).map((mode) => {
                  const count = summary?.workModeBreakdown[mode.key] ?? 0;
                  const percent = percentage(count, totalModeLogs);
                  return (
                    <div key={mode.key}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-muted-foreground">
                          {mode.label}
                        </span>
                        <span className="font-semibold">
                          {count} ({percent}%)
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn("h-full rounded-full", mode.tone)}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-start justify-between gap-3 rounded-2xl border border-border/60 bg-secondary/30 p-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Leave management
                </p>
                <p className="mt-1 text-[12.5px] font-semibold">Unavailable</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Leave balances and time-off requests are not enabled yet.
                </p>
              </div>
              <Badge variant="outline-muted" size="sm">
                Coming soon
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
              Recent attendance logs
            </h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Your real check-in and check-out history (last 30 days)
            </p>
          </div>
          <Badge variant="outline-muted" size="sm">
            {history.length} {history.length === 1 ? "entry" : "entries"}
          </Badge>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title="No attendance records yet"
              description="Use Web check-in above to record your first shift. Your history will appear here automatically."
            />
          ) : (
            <>
              <div className="hidden grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] gap-3 border-b border-border/60 pb-2 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground sm:grid">
                <span>Date</span>
                <span>Check in</span>
                <span>Check out</span>
                <span>Total</span>
                <span>Source</span>
                <span className="text-right">Status</span>
              </div>
              <div className="divide-y divide-border/50">
                {history.map((record) => (
                  <div
                    key={record.id}
                    className="grid grid-cols-2 gap-x-3 gap-y-1.5 py-3 text-[12px] sm:grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] sm:items-center sm:gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-secondary text-[10px] font-bold text-muted-foreground">
                        {new Intl.DateTimeFormat("en-US", {
                          weekday: "short",
                          timeZone: "UTC",
                        })
                          .format(new Date(`${record.workDate}T00:00:00Z`))
                          .slice(0, 2)}
                      </span>
                      <div>
                        <p className="font-semibold">
                          {formatDateShort(`${record.workDate}T00:00:00Z`)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatWorkMode(record.workMode)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-[10px] text-muted-foreground sm:hidden">
                        In
                      </span>
                      <span suppressHydrationWarning>
                        {formatTime(record.checkInAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-[10px] text-muted-foreground sm:hidden">
                        Out
                      </span>
                      <span suppressHydrationWarning>
                        {record.checkOutAt ? formatTime(record.checkOutAt) : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-[10px] text-muted-foreground sm:hidden">
                        Total
                      </span>
                      <span className="font-semibold">
                        {typeof record.totalMinutes === "number"
                          ? formatMinutesAsHours(record.totalMinutes)
                          : "In progress"}
                      </span>
                    </div>
                    <div className="hidden sm:block">
                      <Badge variant="outline-muted" size="sm">
                        {record.source === "admin" ? "Admin" : "Web"}
                      </Badge>
                    </div>
                    <div className="col-span-2 flex justify-end sm:col-span-1">
                      <Badge
                        variant={
                          record.status === "checked_in" ? "info" : "success"
                        }
                        size="sm"
                      >
                        {record.status === "checked_in"
                          ? "Checked in"
                          : "Checked out"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
