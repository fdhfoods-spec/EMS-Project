import type { Metadata } from "next";
import {
  CalendarCheck2,
  CalendarMinus,
  CheckCircle2,
  Clock3,
  Download,
  Flame,
  Minus,
  Sparkles,
  Timer,
  XCircle,
} from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ActionButton } from "@/components/shared/action-button";
import { AttendanceHero } from "@/components/workspace/attendance-hero";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  attendanceHistory,
  attendanceOverview,
} from "@/lib/mock-data/attendance";
import {
  cn,
  formatDateShort,
  formatMinutesAsHours,
  formatTime,
  percentage,
} from "@/lib/utils";
import type { AttendanceDayStatus } from "@/types";

export const metadata: Metadata = {
  title: "Attendance",
  description: "Your check-ins, hours, and attendance insights.",
};

const dayStatusMeta: Record<
  AttendanceDayStatus,
  { label: string; icon: typeof CheckCircle2; className: string }
> = {
  present: {
    label: "Present",
    icon: CheckCircle2,
    className: "bg-success-soft text-success",
  },
  late: { label: "Late", icon: Clock3, className: "bg-warning-soft text-warning" },
  absent: { label: "Absent", icon: XCircle, className: "bg-danger-soft text-danger" },
  leave: { label: "Leave", icon: CalendarMinus, className: "bg-info-soft text-info" },
  holiday: {
    label: "Holiday",
    icon: Sparkles,
    className: "bg-primary-soft text-primary",
  },
  weekend: { label: "Off", icon: Minus, className: "bg-secondary text-muted-foreground" },
};

const workModeCounts = attendanceHistory.reduce(
  (acc, record) => {
    acc[record.workMode] += 1;
    return acc;
  },
  { office: 0, remote: 0, hybrid: 0 } as Record<"office" | "remote" | "hybrid", number>,
);

const totalRecords = attendanceHistory.length;

export default function AttendancePage() {
  const today = new Date().toDateString();

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Time & presence"
        title="Attendance"
        description="A calm, clear view of your check-ins, hours, and attendance rhythm."
        actions={
          <ActionButton
            variant="outline"
            size="sm"
            message="Report export queued"
            description="CSV exports arrive with the attendance backend."
          >
            <Download className="size-4" />
            Export report
          </ActionButton>
        }
      />

      <AttendanceHero />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Flame className="size-4" />}
          label="Current streak"
          value={`${attendanceOverview.streak} days`}
          description="Personal best · 18 days"
          tone="warning"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4" />}
          label="On-time rate"
          value={`${attendanceOverview.onTimeRate}%`}
          description="Last 30 days"
          tone="success"
        />
        <StatCard
          icon={<Timer className="size-4" />}
          label="Avg. hours"
          value={`${attendanceOverview.averageHours}h`}
          description="Per working day"
          tone="info"
        />
        <StatCard
          icon={<CalendarCheck2 className="size-4" />}
          label="Present days"
          value={attendanceOverview.presentDays}
          description={`${attendanceOverview.leaveDays} leave · ${attendanceOverview.lateDays} late`}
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
                Your check-in rhythm, day by day
              </p>
            </div>
            <Badge variant="outline-muted" size="sm">
              Nov 10 – 14
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
              {attendanceOverview.days.map((day) => {
                const meta = dayStatusMeta[day.status];
                const Icon = meta.icon;
                const isToday =
                  new Date(day.date).toDateString() === today;
                return (
                  <div
                    key={day.label}
                    className={cn(
                      "relative rounded-2xl border p-2 text-center transition-colors sm:p-3",
                      isToday
                        ? "border-primary/30 bg-primary-soft/40 shadow-sm"
                        : "border-border/60 bg-card/40 hover:bg-secondary/40",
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
                      {formatDateShort(day.date)}
                    </p>
                    <span
                      className={cn(
                        "mx-auto mt-2 grid size-7 place-items-center rounded-lg sm:mt-3 sm:size-8",
                        meta.className,
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <p className="mt-1.5 truncate text-[9.5px] font-semibold sm:text-[10.5px]">
                      {meta.label}
                    </p>
                    <p className="text-[9px] text-muted-foreground sm:text-[9.5px]">
                      {day.hours ? `${day.hours}h` : "—"}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-3 text-[10px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-success" /> Present
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-warning" /> Late
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-info" /> Leave
              </span>
              <span className="ml-auto inline-flex items-center gap-1">
                <Clock3 className="size-3" />
                Shift 9:00 AM – 6:00 PM
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
              Your rhythm
            </h2>
            <p className="text-[12px] text-muted-foreground">
              Consistency is your superpower
            </p>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <ProgressRing value={attendanceOverview.onTimeRate} size={96} strokeWidth={8}>
                <span className="number-tabular text-[20px] font-bold">
                  {attendanceOverview.onTimeRate}%
                </span>
                <span className="text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
                  on time
                </span>
              </ProgressRing>
              <div className="min-w-0 flex-1 space-y-2">
                {[
                  { label: "Present", value: attendanceOverview.presentDays, tone: "bg-success" },
                  { label: "Late", value: attendanceOverview.lateDays, tone: "bg-warning" },
                  { label: "Leave", value: attendanceOverview.leaveDays, tone: "bg-info" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-2 text-[11px]">
                    <span className={cn("size-1.5 rounded-full", row.tone)} />
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="ml-auto font-semibold">{row.value} days</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Work mode · last 8 days
              </p>
              {(
                [
                  { key: "office", label: "Office", tone: "bg-primary" },
                  { key: "remote", label: "Remote", tone: "bg-info" },
                  { key: "hybrid", label: "Hybrid", tone: "bg-success" },
                ] as const
              ).map((mode) => {
                const percent = percentage(workModeCounts[mode.key], totalRecords);
                return (
                  <div key={mode.key}>
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-medium text-muted-foreground">{mode.label}</span>
                      <span className="font-semibold">{percent}%</span>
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

            <div className="mt-5 flex items-center justify-between rounded-2xl border border-border/60 bg-secondary/30 p-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Leave balance
                </p>
                <p className="mt-0.5 text-[15px] font-bold">12 days available</p>
              </div>
              <ActionButton
                variant="outline"
                size="sm"
                className="h-8 bg-card/60 text-[11px]"
                message="Leave requests are coming soon"
                description="Time-off workflows arrive with the attendance module."
              >
                Request
              </ActionButton>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
              Recent check-ins
            </h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Your last eight working days
            </p>
          </div>
          <ActionButton
            variant="ghost"
            size="sm"
            className="h-8 text-[11px]"
            message="History export queued"
            description="This will sync with Supabase attendance records."
          >
            View all
          </ActionButton>
        </CardHeader>
        <CardContent>
          <div className="hidden grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] gap-3 border-b border-border/60 pb-2 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground sm:grid">
            <span>Date</span>
            <span>Check in</span>
            <span>Check out</span>
            <span>Total</span>
            <span>Method</span>
            <span className="text-right">Status</span>
          </div>
          <div className="divide-y divide-border/50">
            {attendanceHistory.slice(0, 5).map((record) => {
              const isLeave = record.status === "on-leave";
              return (
                <div
                  key={record.id}
                  className="grid grid-cols-2 gap-x-3 gap-y-1.5 py-3 text-[12px] sm:grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] sm:items-center sm:gap-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-secondary text-[10px] font-bold text-muted-foreground">
                      {new Intl.DateTimeFormat("en-US", { weekday: "short" })
                        .format(new Date(record.date))
                        .slice(0, 2)}
                    </span>
                    <div>
                      <p className="font-semibold">{formatDateShort(record.date)}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {record.workMode} · {record.breakMinutes}m break
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:block">
                    <span className="text-[10px] text-muted-foreground sm:hidden">In</span>
                    <span suppressHydrationWarning>
                      {record.checkInAt ? formatTime(record.checkInAt) : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between sm:block">
                    <span className="text-[10px] text-muted-foreground sm:hidden">Out</span>
                    <span suppressHydrationWarning>
                      {record.checkOutAt ? formatTime(record.checkOutAt) : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between sm:block">
                    <span className="text-[10px] text-muted-foreground sm:hidden">Total</span>
                    <span className="font-semibold">
                      {record.totalMinutes
                        ? formatMinutesAsHours(record.totalMinutes)
                        : "—"}
                    </span>
                  </div>
                  <div className="hidden sm:block">
                    <Badge variant="outline-muted" size="sm">
                      {record.method === "face"
                        ? "Face ID"
                        : record.method === "geo"
                          ? "Location"
                          : record.method ?? "—"}
                    </Badge>
                  </div>
                  <div className="col-span-2 flex justify-end sm:col-span-1">
                    <Badge
                      variant={isLeave ? "info" : "success"}
                      size="sm"
                    >
                      {isLeave ? "On leave" : "Present"}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
