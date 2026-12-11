import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Clock3,
  Download,
  Lightbulb,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { OnboardingSpotlight } from "@/components/onboarding/onboarding-spotlight";
import { EmployeeManagementPanel } from "@/components/admin/employee-management-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn, formatDateShort, formatTime } from "@/lib/utils";
import { requireWorkspacePageAccess } from "@/lib/server/auth";
import {
  listAdminAttendance,
  type AdminAttendanceRegisterResponse,
} from "@/lib/server/attendance";
import {
  listAdminLeaveRequests,
  type AdminLeaveListResponse,
} from "@/lib/server/leave";
import { formatLeaveDaysLabel } from "@/lib/leave-utils";
import { listEmployees } from "@/lib/server/employees";
import { listDepartments } from "@/lib/server/org";
import { logServerError } from "@/lib/server/logging";
import { employees, getEmployeeById } from "@/lib/mock-data/employees";
import { ideas } from "@/lib/mock-data/ideas";

export const metadata: Metadata = {
  title: "Admin",
  description: "People analytics, attendance, and team health at a glance.",
};

export const dynamic = "force-dynamic";

const trend = [
  { day: "Mon", value: 94 },
  { day: "Tue", value: 97 },
  { day: "Wed", value: 91 },
  { day: "Thu", value: 88 },
  { day: "Fri", value: 96 },
];

const chart = (() => {
  const width = 560;
  const top = 18;
  const bottom = 168;
  const padding = 24;
  const step = (width - padding * 2) / (trend.length - 1);
  const points = trend.map((item, index) => {
    const x = padding + index * step;
    const y = bottom - ((item.value - 80) / 20) * (bottom - top);
    return { ...item, x, y };
  });
  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");
  const area = `${line} L${points[points.length - 1].x},${bottom} L${points[0].x},${bottom} Z`;
  return { points, line, area, width, top, bottom };
})();

const checkIns = [
  { employeeId: "emp-001", time: "09:02 AM", mode: "Office", late: false },
  { employeeId: "emp-002", time: "09:12 AM", mode: "Remote", late: false },
  { employeeId: "emp-003", time: "09:18 AM", mode: "Hybrid", late: false },
  { employeeId: "emp-005", time: "09:27 AM", mode: "Remote", late: false },
  { employeeId: "emp-007", time: "09:41 AM", mode: "Office", late: true },
  { employeeId: "emp-009", time: "09:55 AM", mode: "Hybrid", late: false },
];

const departments = [
  { name: "Engineering", count: 5, tone: "bg-primary" },
  { name: "Marketing", count: 2, tone: "bg-info" },
  { name: "Design", count: 1, tone: "bg-warning" },
  { name: "Product", count: 1, tone: "bg-success" },
  { name: "People", count: 1, tone: "bg-danger" },
];

const pulse = [
  { label: "Energized", value: 58, tone: "bg-success" },
  { label: "Steady", value: 26, tone: "bg-info" },
  { label: "Stretched", value: 11, tone: "bg-warning" },
  { label: "At risk", value: 5, tone: "bg-danger" },
];

const DEPARTMENT_BAR_TONES = [
  "bg-primary",
  "bg-info",
  "bg-warning",
  "bg-success",
  "bg-danger",
] as const;

export default async function AdminPage() {
  const auth = await requireWorkspacePageAccess();
  if (auth && auth.role !== "admin") redirect("/workspace?error=admin_required");
  const openIdeas = ideas.filter((idea) => idea.status !== "shipped").length;

  let realHeadcount: number | null = null;
  let realDepartmentMix: Array<{ name: string; count: number; tone: string }> = [];
  let departmentOptions: Array<{ id: string; name: string }> = [];
  let adminAttendance: AdminAttendanceRegisterResponse | null = null;
  let adminAttendanceUnavailable = false;
  let adminPendingLeave: AdminLeaveListResponse | null = null;
  let adminLeaveUnavailable = false;

  if (auth?.role === "admin") {
    try {
      const [employeeResult, deptRows] = await Promise.all([
        listEmployees({ limit: 100, offset: 0, includeArchived: false }),
        listDepartments({ activeOnly: false }),
      ]);

      realHeadcount = employeeResult.count;
      departmentOptions = deptRows.map((dept) => ({
        id: dept.id,
        name: dept.name,
      }));

      const deptCounts = new Map<string, number>();
      for (const emp of employeeResult.employees) {
        const name = emp.department?.trim() || "Unassigned";
        deptCounts.set(name, (deptCounts.get(name) ?? 0) + 1);
      }
      realDepartmentMix = Array.from(deptCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count], index) => ({
          name,
          count,
          tone: DEPARTMENT_BAR_TONES[index % DEPARTMENT_BAR_TONES.length],
        }));
    } catch (error) {
      logServerError("admin.page.loadHeadcount", error);
    }

    try {
      adminAttendance = await listAdminAttendance({ limit: 10, offset: 0 });
    } catch {
      adminAttendanceUnavailable = true;
    }

    try {
      adminPendingLeave = await listAdminLeaveRequests({
        status: "pending",
        limit: 5,
        offset: 0,
      });
    } catch {
      adminLeaveUnavailable = true;
    }
  }

  const displayedHeadcount = realHeadcount ?? employees.length;
  const displayedDepartments =
    realHeadcount !== null ? realDepartmentMix : departments;
  const displayedDepartmentCount = displayedDepartments.length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="People analytics"
        description="A live read on attendance, engagement, and the health of your team."
        actions={
          <>
            <ActionButton
              variant="outline"
              size="sm"
              message="Report exported"
              description="A CSV snapshot has been prepared for download."
            >
              <Download className="size-4" />
              Export report
            </ActionButton>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/leave">
                <CalendarClock className="size-4" />
                Leave
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/organization">
                <Building2 className="size-4" />
                Organization
              </Link>
            </Button>
            <Button asChild variant="gradient" size="sm">
              <Link href="/admin/employee/new">
                <UserPlus className="size-4" />
                Add employee
              </Link>
            </Button>
          </>
        }
      />

      {!auth ? (
        <Card className="relative overflow-hidden border-primary/15 bg-[linear-gradient(120deg,hsl(var(--primary)/0.08),hsl(var(--card))_55%,hsl(var(--info)/0.06))] p-0">
          <div className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-primary/10 blur-3xl" />
          <CardContent className="relative flex flex-wrap items-center gap-3 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <ShieldCheck className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold">Admin preview</p>
              <p className="text-[10.5px] text-muted-foreground">
                You&apos;re viewing Orbit with demo admin privileges. Every action here is simulated.
              </p>
            </div>
            <Badge variant="soft" size="sm">
              <Sparkles className="size-3" />
              Demo data
            </Badge>
          </CardContent>
        </Card>
      ) : null}

      <OnboardingSpotlight />

      {auth?.role === "admin" ? (
        <EmployeeManagementPanel
          currentAdminProfileId={auth.profile.id}
          departments={departmentOptions}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon={<Users className="size-4" />}
          label="Headcount"
          value={displayedHeadcount}
          description={`Across ${displayedDepartmentCount} ${displayedDepartmentCount === 1 ? "department" : "departments"}`}
          trailing={
            realHeadcount !== null ? (
              <Badge variant="soft" size="sm">
                Live
              </Badge>
            ) : (
              <Badge variant="success" size="sm">
                <ArrowUpRight className="size-2.5" />
                2 this quarter
              </Badge>
            )
          }
        />
        <StatCard
          icon={<Clock3 className="size-4" />}
          label="Present today"
          value={
            adminAttendance
              ? `${adminAttendance.presentCount} / ${adminAttendance.totalActiveEmployees}`
              : adminAttendanceUnavailable
                ? "Pending SQL"
                : "8 / 10"
          }
          description={
            adminAttendance
              ? `${adminAttendance.checkedInNowCount} currently checked in · ${adminAttendance.date}`
              : adminAttendanceUnavailable
                ? "Apply attendance migration to enable"
                : "1 on leave · 1 remote offline"
          }
          tone="success"
          trailing={
            adminAttendance ? (
              <Badge variant="soft" size="sm">
                {adminAttendance.totalActiveEmployees > 0
                  ? `${Math.round((adminAttendance.presentCount / adminAttendance.totalActiveEmployees) * 100)}%`
                  : "0%"}
              </Badge>
            ) : adminAttendanceUnavailable ? (
              <Badge variant="outline-muted" size="sm">
                Setup
              </Badge>
            ) : (
              <Badge variant="soft" size="sm">
                80%
              </Badge>
            )
          }
        />
        <StatCard
          icon={<CalendarClock className="size-4" />}
          label="Avg hours"
          value="8.4h"
          description="This week · +0.3h vs last"
          tone="info"
          trailing={
            <Badge variant="success" size="sm">
              <ArrowUpRight className="size-2.5" />
              4%
            </Badge>
          }
        />
        <StatCard
          icon={<Sparkles className="size-4" />}
          label="Engagement"
          value="92"
          description="Pulse score · healthy"
          tone="warning"
          trailing={
            <Badge variant="success" size="sm">
              <ArrowUpRight className="size-2.5" />
              6 pts
            </Badge>
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:gap-5">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-1">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                Attendance rhythm
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Check-in consistency across this week
              </p>
            </div>
            <Badge variant="soft" size="sm">
              This week
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <svg
                viewBox={`0 0 ${chart.width} 190`}
                className="w-full"
                role="img"
                aria-label="Attendance consistency trend for this week"
              >
                <defs>
                  <linearGradient id="attendance-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(244 75% 59%)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="hsl(244 75% 59%)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 1, 2, 3].map((line) => {
                  const y = chart.top + (line * (chart.bottom - chart.top)) / 3;
                  return (
                    <line
                      key={line}
                      x1="24"
                      x2={chart.width - 24}
                      y1={y}
                      y2={y}
                      stroke="hsl(var(--border))"
                      strokeDasharray="3 6"
                      strokeWidth="1"
                      opacity="0.7"
                    />
                  );
                })}
                <line
                  x1="24"
                  x2={chart.width - 24}
                  y1={chart.bottom - ((93 - 80) / 20) * (chart.bottom - chart.top)}
                  y2={chart.bottom - ((93 - 80) / 20) * (chart.bottom - chart.top)}
                  stroke="hsl(var(--success))"
                  strokeDasharray="4 5"
                  strokeWidth="1"
                  opacity="0.55"
                />
                <path d={chart.area} fill="url(#attendance-fill)" />
                <path
                  d={chart.line}
                  fill="none"
                  stroke="hsl(244 75% 59%)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {chart.points.map((point) => (
                  <g key={point.day}>
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r="5"
                      fill="hsl(var(--card))"
                      stroke="hsl(244 75% 59%)"
                      strokeWidth="2.5"
                    />
                    <title>{`${point.day}: ${point.value}% present`}</title>
                  </g>
                ))}
              </svg>
              <div className="mt-1 flex justify-between px-1 text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                {trend.map((point) => (
                  <span key={point.day}>{point.day}</span>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border/60 pt-3 text-[10.5px]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-primary" />
                Weekly average 93%
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-success/70" />
                Target 90%
              </span>
              <span className="ml-auto inline-flex items-center gap-1 font-semibold text-success">
                <ArrowUpRight className="size-3" />
                Best week in 6
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <h2 className="text-[15px] font-semibold tracking-tight">
              Department mix
            </h2>
            <p className="text-[12px] text-muted-foreground">
              Where the team spends its energy
            </p>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {displayedDepartments.length === 0 ? (
              <p className="py-4 text-center text-[12px] text-muted-foreground">
                No active employees assigned to departments yet.
              </p>
            ) : (
              displayedDepartments.map((department) => {
                const denominator = Math.max(1, displayedHeadcount);
                const percent = Math.round(
                  (department.count / denominator) * 100,
                );
                return (
                  <div key={department.name}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium">{department.name}</span>
                      <span className="text-muted-foreground">
                        {department.count} · {percent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn("h-full rounded-full", department.tone)}
                        style={{
                          width: `${(department.count / denominator) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
            <div className="flex items-center justify-between rounded-xl bg-secondary/40 px-3 py-2">
              <span className="text-[10.5px] font-medium text-muted-foreground">
                {displayedDepartmentCount}{" "}
                {displayedDepartmentCount === 1 ? "department" : "departments"}{" "}
                · {displayedHeadcount}{" "}
                {displayedHeadcount === 1 ? "person" : "people"}
              </span>
              <Badge variant="outline-muted" size="sm">
                {realHeadcount !== null ? "Live directory" : "1 open role"}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:gap-5">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                Today&apos;s check-ins
                {adminAttendance ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-success">
                    <span className="size-1.5 animate-pulse rounded-full bg-success" />
                    Live
                  </span>
                ) : null}
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                {adminAttendance
                  ? `Web attendance register for ${adminAttendance.date} (${adminAttendance.orgTimezone})`
                  : adminAttendanceUnavailable
                    ? "Apply migration 202611150006_attendance_management.sql to view live check-ins"
                    : "Verified attendance for Friday, Nov 13"}
              </p>
            </div>
            <Badge variant="outline-muted" size="sm">
              {adminAttendance
                ? `${adminAttendance.count} ${adminAttendance.count === 1 ? "log" : "logs"}`
                : adminAttendanceUnavailable
                  ? "Unavailable"
                  : "Demo"}
            </Badge>
          </CardHeader>
          <CardContent className="pt-0">
            {adminAttendanceUnavailable ? (
              <p className="rounded-xl border border-dashed border-border/70 bg-secondary/20 px-4 py-6 text-center text-[12px] text-muted-foreground">
                Attendance table is not initialized yet. Apply{" "}
                <code className="font-mono text-[11px]">
                  202611150006_attendance_management.sql
                </code>{" "}
                in Supabase SQL Editor.
              </p>
            ) : adminAttendance ? (
              adminAttendance.entries.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border/70 bg-secondary/20 px-4 py-6 text-center text-[12px] text-muted-foreground">
                  No web check-ins recorded yet for {adminAttendance.date}.
                </p>
              ) : (
                <>
                  <div className="hidden grid-cols-[1.6fr_0.8fr_0.7fr_0.7fr] gap-2 border-b border-border/60 px-2 pb-2 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground sm:grid">
                    <span>Employee</span>
                    <span>Check-in</span>
                    <span>Mode</span>
                    <span>Status</span>
                  </div>
                  <div className="divide-y divide-border/50">
                    {adminAttendance.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="grid grid-cols-[1fr_auto] items-center gap-2 px-2 py-2.5 sm:grid-cols-[1.6fr_0.8fr_0.7fr_0.7fr]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <EmployeeAvatar name={entry.employeeName} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-[11.5px] font-semibold">
                              {entry.employeeName}
                            </p>
                            <p className="truncate text-[9.5px] text-muted-foreground">
                              {entry.designation} · {entry.department}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:contents">
                          <span
                            className="hidden text-[10.5px] font-medium text-muted-foreground sm:block"
                            suppressHydrationWarning
                          >
                            {formatTime(entry.checkInAt)}
                          </span>
                          <span className="hidden text-[10px] capitalize text-muted-foreground sm:block">
                            {entry.workMode}
                          </span>
                          <div className="flex flex-col items-end gap-0.5 sm:items-start">
                            <Badge
                              variant={
                                entry.status === "checked_in"
                                  ? "success"
                                  : "secondary"
                              }
                              size="sm"
                            >
                              {entry.status === "checked_in"
                                ? "Checked in"
                                : "Checked out"}
                            </Badge>
                            <span
                              className="text-[9px] text-muted-foreground sm:hidden"
                              suppressHydrationWarning
                            >
                              {formatTime(entry.checkInAt)} · {entry.workMode}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )
            ) : (
              <>
                <div className="hidden grid-cols-[1.6fr_0.8fr_0.7fr_0.6fr] gap-2 border-b border-border/60 px-2 pb-2 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground sm:grid">
                  <span>Employee</span>
                  <span>Check-in</span>
                  <span>Mode</span>
                  <span>Status</span>
                </div>
                <div className="divide-y divide-border/50">
                  {checkIns.map((record) => {
                    const employee = getEmployeeById(record.employeeId);
                    if (!employee) return null;
                    return (
                      <div
                        key={record.employeeId}
                        className="grid grid-cols-[1fr_auto] items-center gap-2 px-2 py-2.5 sm:grid-cols-[1.6fr_0.8fr_0.7fr_0.6fr]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <EmployeeAvatar
                            name={`${employee.firstName} ${employee.lastName}`}
                            status={employee.status}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[11.5px] font-semibold">
                              {employee.firstName} {employee.lastName}
                            </p>
                            <p className="truncate text-[9.5px] text-muted-foreground">
                              {employee.designation}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:contents">
                          <span className="hidden text-[10.5px] font-medium text-muted-foreground sm:block">
                            {record.time}
                          </span>
                          <span className="hidden text-[10px] text-muted-foreground sm:block">
                            {record.mode}
                          </span>
                          <div className="flex flex-col items-end gap-0.5 sm:items-start">
                            <Badge
                              variant={record.late ? "warning" : "success"}
                              size="sm"
                            >
                              {record.late ? "Late" : "On time"}
                            </Badge>
                            <span className="text-[9px] text-muted-foreground sm:hidden">
                              {record.time} · {record.mode}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                Pending leave approvals
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Live employee leave requests awaiting review
              </p>
            </div>
            {adminPendingLeave ? (
              <Badge
                variant={
                  adminPendingLeave.pendingCount > 0 ? "warning" : "success"
                }
                size="sm"
              >
                {adminPendingLeave.pendingCount} waiting
              </Badge>
            ) : (
              <Badge variant="outline-muted" size="sm">
                Unavailable
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5 pt-0">
            {adminLeaveUnavailable || !adminPendingLeave ? (
              <p className="rounded-xl border border-dashed border-border/70 bg-secondary/20 px-4 py-6 text-center text-[12px] text-muted-foreground">
                {auth
                  ? "Unable to load pending leave requests right now."
                  : "Sign in as an administrator to review live leave requests."}
              </p>
            ) : adminPendingLeave.requests.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border/70 bg-secondary/20 px-4 py-6 text-center text-[12px] text-muted-foreground">
                All caught up — no pending leave requests right now.
              </p>
            ) : (
              adminPendingLeave.requests.map((req) => (
                <Link
                  key={req.id}
                  href="/admin/leave"
                  className="block rounded-2xl border border-border/50 bg-secondary/20 p-3 transition-colors hover:border-primary/25 hover:bg-secondary/40"
                >
                  <div className="flex items-center gap-2.5">
                    <EmployeeAvatar name={req.employeeName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-semibold">
                        {req.employeeName}
                      </p>
                      <p className="truncate text-[9.5px] text-muted-foreground">
                        {req.leaveTypeName} ·{" "}
                        {formatLeaveDaysLabel(req.totalDays)}
                      </p>
                    </div>
                    <Badge variant="warning" size="sm">
                      Pending
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[9.5px] font-medium text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="size-3" />
                      {formatDateShort(`${req.startDate}T00:00:00Z`)}
                      {req.endDate !== req.startDate
                        ? ` – ${formatDateShort(`${req.endDate}T00:00:00Z`)}`
                        : ""}
                    </span>
                    <span>{req.department}</span>
                  </div>
                </Link>
              ))
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full text-[11px]"
            >
              <Link href="/admin/leave">
                Manage leave requests
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="pb-3">
            <h2 className="text-[15px] font-semibold tracking-tight">
              People ops shortcuts
            </h2>
            <p className="text-[12px] text-muted-foreground">
              The moves admins make most
            </p>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            {[
              {
                icon: Megaphone,
                title: "Post announcement",
                description: "Reach everyone instantly",
                tone: "bg-primary-soft text-primary",
              },
              {
                icon: Trophy,
                title: "Create challenge",
                description: "Spark engagement",
                tone: "bg-warning-soft text-warning",
              },
              {
                icon: Lightbulb,
                title: "Review ideas",
                description: `${openIdeas} open in the hub`,
                tone: "bg-info-soft text-info",
              },
              {
                icon: Users,
                title: "Manage roles",
                description: "Access and permissions",
                tone: "bg-success-soft text-success",
              },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <ActionButton
                  key={action.title}
                  variant="outline"
                  className="h-auto justify-start gap-3 rounded-2xl px-3 py-3 text-left"
                  message={action.title}
                  description="Admin actions are simulated in this demo."
                >
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-xl",
                      action.tone,
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-semibold">
                      {action.title}
                    </span>
                    <span className="mt-0.5 block text-[9.5px] font-normal text-muted-foreground">
                      {action.description}
                    </span>
                  </span>
                </ActionButton>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                Team pulse
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                How the team is feeling this week
              </p>
            </div>
            <Badge variant="success" size="sm">
              Healthy
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-3">
              <p className="text-[38px] font-bold leading-none tracking-[-0.04em]">
                8.6
              </p>
              <div className="pb-1">
                <p className="text-[11px] font-semibold">out of 10</p>
                <p className="text-[10px] text-muted-foreground">
                  +0.4 from last week
                </p>
              </div>
              <span className="ml-auto pb-1 text-3xl">🙂</span>
            </div>
            <div className="mt-4 space-y-2.5">
              {pulse.map((item) => (
                <div key={item.label} className="flex items-center gap-2.5">
                  <span className="w-[62px] text-[10px] font-medium text-muted-foreground">
                    {item.label}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn("h-full rounded-full", item.tone)}
                      style={{ width: `${item.value}%` }}
                    />
                  </div>
                  <span className="w-7 text-right text-[10px] font-semibold">
                    {item.value}%
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-success-soft/50 p-2.5">
              <Sparkles className="size-3.5 shrink-0 text-success" />
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Momentum is up after the Orbit 2.0 launch week.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
