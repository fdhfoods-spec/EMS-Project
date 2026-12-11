"use client";

import { useMemo, useState, useEffect } from "react";
import {
  ArrowUpRight,
  Check,
  MapPin,
  MessageCircle,
  Search,
  SearchX,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { Department, EmployeeStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
const departments: Array<Department | "All"> = [
  "All",
  "Engineering",
  "Design",
  "Product",
  "Marketing",
  "People",
];

const statusMeta: Record<
  EmployeeStatus,
  { label: string; variant: "success" | "warning" | "muted" | "info" }
> = {
  online: { label: "Online", variant: "success" },
  away: { label: "Away", variant: "warning" },
  offline: { label: "Offline", variant: "muted" },
  "on-leave": { label: "On leave", variant: "info" },
};

const departmentTone: Record<Department, string> = {
  Engineering: "bg-primary-soft text-primary border-primary/15",
  Design: "bg-warning-soft text-warning border-warning/15",
  Product: "bg-info-soft text-info border-info/15",
  Marketing: "bg-danger-soft text-danger border-danger/15",
  People: "bg-success-soft text-success border-success/15",
};

function EmployeeCard({ employee }: { employee: { id: string; firstName: string; lastName: string; designation: string; department: string; status: EmployeeStatus; location: string; workMode: string; skills: string[]; joinDate: string } }) {
  const [saidHi, setSaidHi] = useState(false);
  const status = statusMeta[employee.status];

  const sayHi = () => {
    setSaidHi(true);
    toast.success(`Wave sent to ${employee.firstName}`, {
      description: "A little hello goes a long way.",
    });
    window.setTimeout(() => setSaidHi(false), 2500);
  };

  return (
    <Card
      interactive
      className="group relative overflow-hidden p-4 sm:p-5"
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            employee.status === "online"
              ? "hsl(var(--success)/0.18)"
              : "hsl(var(--primary)/0.12)",
        }}
      />
      <div className="relative flex items-start justify-between gap-2">
        <EmployeeAvatar
          name={`${employee.firstName} ${employee.lastName}`}
          status={employee.status}
          size="lg"
          statusPulse={employee.status === "online"}
          ring
        />
        <Badge variant={status.variant} size="sm">
          {status.label}
        </Badge>
      </div>

      <div className="relative mt-3.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-bold tracking-tight">
            {employee.firstName} {employee.lastName}
          </h3>
          <p className="truncate text-[11.5px] text-muted-foreground">
            {employee.designation}
          </p>
        </div>
      </div>

      <div className="relative mt-2.5 flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
            departmentTone[employee.department as Department],
          )}
        >
          {employee.department}
        </span>
        <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
          <MapPin className="size-2.5" />
          {employee.location}
        </span>
      </div>

      <div className="relative mt-3 flex flex-wrap gap-1">
        {employee.skills.slice(0, 3).map((skill) => (
          <span
            key={skill}
            className="rounded-md bg-secondary/80 px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground"
          >
            {skill}
          </span>
        ))}
        {employee.skills.length > 3 ? (
          <span className="rounded-md bg-secondary/80 px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground">
            +{employee.skills.length - 3}
          </span>
        ) : null}
      </div>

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
          aria-label={`View ${employee.firstName}'s profile`}
          className="shrink-0"
          onClick={() =>
            toast(`${employee.firstName}'s full profile`, {
              description: "Deep profiles arrive with the people module.",
            })
          }
        >
          <ArrowUpRight className="size-3.5" />
        </Button>
      </div>
    </Card>
  );
}

async function fetchEmployees() {
  try {
    const res = await fetch("/api/team", {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const { employees } = await res.json();
    return employees || [];
  } catch (error) {
    console.error("Failed to fetch employees", error);
    return [];
  }
}

export function TeamDirectory() {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState<Department | "All">("All");
  const [onlineOnly, setOnlineOnly] = useState(false);
const [employees, setEmployees] = useState<Array<{
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  designation: string;
  department: string;
  status: EmployeeStatus;
  location: string;
  workMode: string;
  skills: string[];
  joinDate: string;
}>>([]);

  useEffect(() => {
    fetchEmployees().then(setEmployees);
  }, []);

const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return employees.filter((employee) => {
      const matchesDepartment =
        department === "All" || employee.department === department;
      const matchesOnline = !onlineOnly || employee.status === "online";
      const matchesQuery =
        !normalized ||
        `${employee.firstName} ${employee.lastName}`
          .toLowerCase()
          .includes(normalized) ||
        employee.designation.toLowerCase().includes(normalized) ||
        employee.skills.some((skill) => skill.toLowerCase().includes(normalized));

      return matchesDepartment && matchesOnline && matchesQuery;
    });
  }, [query, department, onlineOnly, employees]);

  return (
    <div className="space-y-4">
      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, role, skill…"
              className="h-10 w-full rounded-xl border border-input bg-card/60 pl-9 pr-3 text-[12.5px] shadow-sm outline-none transition-colors placeholder:text-muted-foreground/60 hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
            />
          </div>

          <div className="hide-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 lg:mx-0 lg:px-0">
            {departments.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setDepartment(item)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all",
                  department === item
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlineOnly((previous) => !previous)}
            className={cn(
              "ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-colors",
              onlineOnly
                ? "border-success/30 bg-success-soft text-success"
                : "border-border/70 text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Wifi className="size-3.5" />
            Online only
          </button>
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-[11.5px] font-medium text-muted-foreground">
          Showing{" "}
          <span className="font-semibold text-foreground">{filtered.length}</span>{" "}
          of {employees.length} teammates
        </p>
        <p className="hidden text-[11px] text-muted-foreground sm:block">
          Bengaluru · Mumbai · Remote
        </p>
      </div>

{filtered.length === 0 ? (
      <div>
        <EmptyState
          icon={SearchX}
          title="No teammates found"
          description="Try a different name, skill, or department filter."
        />
      </div>
    ) : (
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
        {filtered.map((employee) => (
          <EmployeeCard key={employee.id} employee={employee} />
        ))}
      </div>
    )}
  </div>
);
}
