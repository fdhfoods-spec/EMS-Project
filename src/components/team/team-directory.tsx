"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  Check,
  IdCard,
  Layers,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  Search,
  SearchX,
  UserCheck,
  Users,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import {
  buildDepartmentFilterOptions,
  computeTeamStats,
  filterTeamMembers,
  formatDepartment,
  formatDesignation,
  formatEmployeeId,
  formatJoinDate,
  formatLocation,
  formatTeamEmploymentStatus,
  formatTeamMemberFirstName,
  formatTeamMemberName,
  formatTeamWorkMode,
  type TeamDirectoryRecord,
} from "@/lib/team-directory";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { StatCard } from "@/components/shared/stat-card";

const DEPARTMENT_TONE_PALETTE = [
  "bg-primary-soft text-primary border-primary/15",
  "bg-info-soft text-info border-info/15",
  "bg-success-soft text-success border-success/15",
  "bg-warning-soft text-warning border-warning/15",
  "bg-secondary text-foreground border-border",
] as const;

function getDepartmentTone(department: string): string {
  if (!department || department === "Unassigned") {
    return "bg-secondary text-muted-foreground border-border";
  }
  let hash = 0;
  for (let i = 0; i < department.length; i += 1) {
    hash = (hash * 31 + department.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % DEPARTMENT_TONE_PALETTE.length;
  return DEPARTMENT_TONE_PALETTE[index];
}

function getEmploymentBadgeVariant(
  employmentStatus?: string | null,
): "success" | "warning" | "muted" {
  const normalized = employmentStatus?.trim().toLowerCase() ?? "active";
  if (normalized === "active") return "success";
  if (normalized === "on_leave" || normalized === "on-leave") return "warning";
  return "muted";
}

function EmployeeCard({
  employee,
  onSelect,
}: {
  employee: TeamDirectoryRecord;
  onSelect: (employee: TeamDirectoryRecord) => void;
}) {
  const [saidHi, setSaidHi] = useState(false);
  const fullName = formatTeamMemberName(employee);
  const firstName = formatTeamMemberFirstName(employee);
  const employeeId = formatEmployeeId(employee.employeeId);
  const designation = formatDesignation(employee.designation);
  const department = formatDepartment(employee.department);
  const location = formatLocation(employee.location);
  const employmentLabel = formatTeamEmploymentStatus(employee.employmentStatus);
  const skills = Array.isArray(employee.skills) ? employee.skills : [];
  const deptTone = getDepartmentTone(department);

  const sayHi = () => {
    setSaidHi(true);
    toast.success(`Wave sent to ${firstName}`, {
      description: "A little hello goes a long way.",
    });
    window.setTimeout(() => setSaidHi(false), 2500);
  };

  return (
    <Card interactive className="group relative overflow-hidden p-4 sm:p-5">
      <div
        className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: "hsl(var(--primary)/0.12)" }}
      />
      <div className="relative flex items-start justify-between gap-2">
        <EmployeeAvatar name={fullName} size="lg" ring />
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Badge variant="secondary" size="sm">
            {employeeId}
          </Badge>
          <Badge
            variant={getEmploymentBadgeVariant(employee.employmentStatus)}
            size="sm"
          >
            {employmentLabel}
          </Badge>
        </div>
      </div>

      <div className="relative mt-3.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-bold tracking-tight">
            {fullName}
          </h3>
          <p className="truncate text-[11.5px] text-muted-foreground">
            {designation}
          </p>
        </div>
      </div>

      <div className="relative mt-2.5 flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
            deptTone,
          )}
        >
          {department}
        </span>
        <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
          <MapPin className="size-2.5" />
          {location}
        </span>
      </div>

      {skills.length > 0 ? (
        <div className="relative mt-3 flex flex-wrap gap-1">
          {skills.slice(0, 3).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-secondary/80 px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground"
            >
              {skill}
            </span>
          ))}
          {skills.length > 3 ? (
            <span className="rounded-md bg-secondary/80 px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground">
              +{skills.length - 3}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="relative mt-4 flex items-center gap-2 border-t border-border/50 pt-3">
        <Button
          variant={saidHi ? "soft" : "outline"}
          size="sm"
          className="h-8 flex-1 text-[11px]"
          onClick={sayHi}
        >
          {saidHi ? (
            <>
              <Check className="size-3.5 text-success" />
              Wave sent
            </>
          ) : (
            <>
              <MessageCircle className="size-3.5" />
              Say hi
            </>
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`View ${fullName}'s profile`}
          className="shrink-0"
          onClick={() => onSelect(employee)}
        >
          <ArrowUpRight className="size-3.5" />
        </Button>
      </div>
    </Card>
  );
}

function EmployeeProfileDrawer({
  employee,
  open,
  onOpenChange,
}: {
  employee: TeamDirectoryRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!employee) return null;

  const fullName = formatTeamMemberName(employee);
  const employeeId = formatEmployeeId(employee.employeeId);
  const designation = formatDesignation(employee.designation);
  const department = formatDepartment(employee.department);
  const location = formatLocation(employee.location);
  const workMode = formatTeamWorkMode(employee.workMode);
  const employmentStatus = formatTeamEmploymentStatus(
    employee.employmentStatus,
  );
  const joinDate = formatJoinDate(employee.joinDate);
  const skills = Array.isArray(employee.skills) ? employee.skills : [];

  const details = [
    { icon: IdCard, label: "Employee ID", value: employeeId },
    { icon: Building2, label: "Department", value: department },
    { icon: Briefcase, label: "Designation", value: designation },
    { icon: MapPin, label: "Location", value: location },
    { icon: UserCheck, label: "Work mode", value: workMode },
    { icon: Calendar, label: "Joined", value: joinDate },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader className="pb-4">
          <div className="flex items-center gap-3.5 pr-6">
            <EmployeeAvatar name={fullName} size="xl" ring />
            <div className="min-w-0">
              <SheetTitle className="truncate text-left">{fullName}</SheetTitle>
              <SheetDescription className="truncate text-left">
                {designation}
              </SheetDescription>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" size="sm">
                  {employeeId}
                </Badge>
                <Badge
                  variant={getEmploymentBadgeVariant(employee.employmentStatus)}
                  size="sm"
                >
                  {employmentStatus}
                </Badge>
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="space-y-4 px-5 pb-6 sm:px-6">
          <div className="grid gap-2.5">
            {details.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-2xl border border-border/60 bg-secondary/20 px-3.5 py-2.5"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {item.label}
                    </p>
                    <p className="truncate text-[13px] font-semibold">
                      {item.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {skills.length > 0 ? (
            <div className="rounded-2xl border border-border/60 bg-secondary/20 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Skills
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <Badge key={skill} variant="secondary" size="sm">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          <p className="text-[11px] text-muted-foreground">
            Directory view displays public workplace details only.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function TeamDirectory() {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState<string>("All");
  const [employees, setEmployees] = useState<TeamDirectoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedEmployee, setSelectedEmployee] =
    useState<TeamDirectoryRecord | null>(null);

  const loadDirectory = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/team", {
        cache: "no-store",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        employees?: TeamDirectoryRecord[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(
          payload.error || "Could not load the team directory right now.",
        );
        setEmployees([]);
        return;
      }
      setEmployees(Array.isArray(payload.employees) ? payload.employees : []);
    } catch {
      setLoadError("Could not load the team directory right now.");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDirectory();
  }, []);

  const stats = useMemo(() => computeTeamStats(employees), [employees]);
  const departmentOptions = useMemo(
    () => buildDepartmentFilterOptions(employees),
    [employees],
  );

  // If the selected department no longer exists after reload, reset to "All".
  const activeDepartment = departmentOptions.includes(department)
    ? department
    : "All";

  const filtered = useMemo(
    () =>
      filterTeamMembers(employees, {
        query,
        department: activeDepartment,
      }),
    [employees, query, activeDepartment],
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Users className="size-4" />}
          label="Team size"
          value={loading ? "—" : stats.totalCount}
          description={
            loading
              ? "Loading directory..."
              : stats.departmentCount > 0
                ? `Across ${stats.departmentCount} ${stats.departmentCount === 1 ? "department" : "departments"}`
                : "Active workspace directory"
          }
        />
        <StatCard
          icon={<Layers className="size-4" />}
          label="Departments"
          value={loading ? "—" : stats.departmentCount}
          description={
            loading
              ? "Loading departments..."
              : stats.departments.length > 0
                ? stats.departments.slice(0, 2).join(" · ")
                : "No departments assigned yet"
          }
          tone="info"
        />
        <StatCard
          icon={<UserCheck className="size-4" />}
          label="Active members"
          value={loading ? "—" : stats.activeCount}
          description={
            loading
              ? "Checking employment status..."
              : `Of ${stats.totalCount} ${stats.totalCount === 1 ? "employee" : "employees"}`
          }
          tone="success"
        />
        <StatCard
          icon={<WifiOff className="size-4" />}
          label="Online now"
          value="Unavailable"
          description="Live presence is not enabled yet"
          tone="warning"
        />
      </div>

      <div className="space-y-4">
        <Card className="p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, ID, role, location…"
                className="h-10 w-full rounded-xl border border-input bg-card/60 pl-9 pr-3 text-[12.5px] shadow-sm outline-none transition-colors placeholder:text-muted-foreground/60 hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
              />
            </div>

            <div className="hide-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 lg:mx-0 lg:px-0">
              {departmentOptions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setDepartment(item)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all",
                    activeDepartment === item
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <div className="flex items-center justify-between gap-3">
          <p className="text-[11.5px] font-medium text-muted-foreground">
            {loading ? (
              "Loading teammates..."
            ) : (
              <>
                Showing{" "}
                <span className="font-semibold text-foreground">
                  {filtered.length}
                </span>{" "}
                of {employees.length}{" "}
                {employees.length === 1 ? "teammate" : "teammates"}
              </>
            )}
          </p>
          {!loading && stats.uniqueLocations.length > 0 ? (
            <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
              {stats.uniqueLocations.slice(0, 3).join(" · ")}
              {stats.uniqueLocations.length > 3
                ? ` · +${stats.uniqueLocations.length - 3} more`
                : ""}
            </p>
          ) : null}
        </div>

        {loading ? (
          <Card className="flex items-center justify-center gap-2.5 py-14 text-[12.5px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Loading team directory...
          </Card>
        ) : loadError ? (
          <Card className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
                <AlertCircle className="size-4" />
              </span>
              <div>
                <p className="text-[13.5px] font-semibold">
                  Could not load team directory
                </p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {loadError}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDirectory()}
            >
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          </Card>
        ) : filtered.length === 0 ? (
          <div>
            <EmptyState
              icon={SearchX}
              title="No teammates found"
              description="Try a different name, employee ID, location, or department filter."
            />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((employee) => (
              <EmployeeCard
                key={employee.id}
                employee={employee}
                onSelect={setSelectedEmployee}
              />
            ))}
          </div>
        )}
      </div>

      <EmployeeProfileDrawer
        employee={selectedEmployee}
        open={selectedEmployee !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEmployee(null);
        }}
      />
    </div>
  );
}
