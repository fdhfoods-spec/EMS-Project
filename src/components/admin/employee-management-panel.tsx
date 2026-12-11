"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

export interface ManagedEmployee {
  id: string;
  authUserId: string | null;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  departmentId: string | null;
  department: string | null;
  designation: string | null;
  role: "admin" | "manager" | "employee";
  employmentStatus: "active" | "inactive" | "on_leave" | "archived" | string;
  accountStatus: "pending" | "invited" | "active" | "disabled" | string;
  workMode: "office" | "remote" | "hybrid" | string;
  location: string | null;
}

export interface DepartmentFilterOption {
  id: string;
  name: string;
}

type AccountStatusFilter = "all" | "pending" | "invited" | "active" | "disabled";
type EmploymentStatusFilter = "all" | "active" | "on_leave" | "inactive" | "archived";

const PAGE_SIZE = 20;

const accountStatusMeta: Record<
  string,
  { label: string; variant: "warning" | "info" | "success" | "muted" }
> = {
  pending: { label: "Pending", variant: "warning" },
  invited: { label: "Invited", variant: "info" },
  active: { label: "Active", variant: "success" },
  disabled: { label: "Disabled", variant: "muted" },
};

const employmentStatusMeta: Record<
  string,
  { label: string; variant: "success" | "warning" | "muted" | "danger" }
> = {
  active: { label: "Active", variant: "success" },
  on_leave: { label: "On leave", variant: "warning" },
  inactive: { label: "Inactive", variant: "muted" },
  archived: { label: "Archived", variant: "danger" },
};

function formatWorkMode(workMode?: string | null): string {
  switch ((workMode ?? "").toLowerCase()) {
    case "hybrid":
      return "Hybrid";
    case "remote":
      return "Remote";
    case "office":
      return "In office";
    default:
      return "Not set";
  }
}

const FILTER_SELECT_CLASS =
  "h-9 rounded-xl border border-input bg-card/60 px-2.5 text-[11.5px] font-medium text-foreground shadow-sm outline-none transition-colors hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

export function EmployeeManagementPanel({
  currentAdminProfileId,
  departments = [],
}: {
  currentAdminProfileId?: string | null;
  departments?: DepartmentFilterOption[];
}) {
  const router = useRouter();
  const [employees, setEmployees] = useState<ManagedEmployee[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("all");
  const [employmentStatus, setEmploymentStatus] =
    useState<EmploymentStatusFilter>("all");
  const [accountStatus, setAccountStatus] =
    useState<AccountStatusFilter>("all");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(0);

  const [confirmInvite, setConfirmInvite] = useState<{
    employee: ManagedEmployee;
    resend: boolean;
  } | null>(null);
  const [confirmLifecycle, setConfirmLifecycle] = useState<{
    employee: ManagedEmployee;
    action: "archive" | "reactivate";
  } | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadEmployees = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set("limit", String(PAGE_SIZE));
        params.set("offset", String(page * PAGE_SIZE));
        if (debouncedQuery) params.set("q", debouncedQuery);
        if (departmentId !== "all") params.set("departmentId", departmentId);
        if (employmentStatus !== "all") params.set("status", employmentStatus);
        if (accountStatus !== "all") {
          params.set("accountStatus", accountStatus);
        }
        if (includeArchived || employmentStatus === "archived") {
          params.set("includeArchived", "true");
        }

        const response = await fetch(`/api/employees?${params.toString()}`, {
          cache: "no-store",
        });
        const payload = (await response.json().catch(() => ({}))) as {
          employees?: ManagedEmployee[];
          count?: number;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error ?? "Could not load employee directory records.",
          );
        }

        setEmployees(Array.isArray(payload.employees) ? payload.employees : []);
        setTotalCount(typeof payload.count === "number" ? payload.count : 0);
      } catch (fetchError) {
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Could not load employees.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      page,
      debouncedQuery,
      departmentId,
      employmentStatus,
      accountStatus,
      includeArchived,
    ],
  );

  useEffect(() => {
    void loadEmployees(false);
  }, [loadEmployees]);

  const handleConfirmInvite = async () => {
    if (!confirmInvite) return;
    const { employee, resend } = confirmInvite;
    if (inFlightRef.current.has(employee.id)) return;

    inFlightRef.current.add(employee.id);
    setSubmittingId(employee.id);

    try {
      const response = await fetch(`/api/employees/${employee.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resend ? { resend: true } : {}),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: { message?: string };
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.error ??
            (resend
              ? "Could not resend invitation."
              : "Could not send invitation."),
        );
      }

      toast.success(resend ? "Invitation resent" : "Invitation sent", {
        description:
          payload.email?.message ??
          `Account setup link sent to ${employee.email}.`,
      });
      setConfirmInvite(null);
      await loadEmployees(true);
      router.refresh();
    } catch (inviteError) {
      toast.error(
        resend ? "Could not resend invitation" : "Could not send invitation",
        {
          description:
            inviteError instanceof Error
              ? inviteError.message
              : "Please try again.",
        },
      );
    } finally {
      inFlightRef.current.delete(employee.id);
      setSubmittingId(null);
    }
  };

  const handleConfirmLifecycle = async () => {
    if (!confirmLifecycle) return;
    const { employee, action } = confirmLifecycle;
    if (inFlightRef.current.has(employee.id)) return;

    inFlightRef.current.add(employee.id);
    setSubmittingId(employee.id);

    try {
      const response =
        action === "archive"
          ? await fetch(`/api/employees/${employee.id}/archive`, {
              method: "POST",
            })
          : await fetch(`/api/employees/${employee.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ employmentStatus: "active" }),
            });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.error ??
            (action === "archive"
              ? "Could not archive employee."
              : "Could not reactivate employee."),
        );
      }

      const fullName =
        `${employee.firstName} ${employee.lastName}`.trim() || employee.email;
      toast.success(
        action === "archive" ? "Employee archived" : "Employee reactivated",
        {
          description:
            action === "archive"
              ? `${fullName} has been archived and login access disabled.`
              : `${fullName} has been restored to active employment.`,
        },
      );
      setConfirmLifecycle(null);
      await loadEmployees(true);
      router.refresh();
    } catch (lifecycleError) {
      toast.error(
        action === "archive" ? "Archive failed" : "Reactivation failed",
        {
          description:
            lifecycleError instanceof Error
              ? lifecycleError.message
              : "Please try again.",
        },
      );
    } finally {
      inFlightRef.current.delete(employee.id);
      setSubmittingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const rangeStart = totalCount === 0 ? 0 : page * PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalCount, (page + 1) * PAGE_SIZE);

  const renderActions = (employee: ManagedEmployee) => {
    const isBusy = submittingId === employee.id;
    const isSelf =
      Boolean(currentAdminProfileId) && employee.id === currentAdminProfileId;
    const isArchived = employee.employmentStatus === "archived";

    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 px-2.5 text-[11px]"
        >
          <Link href={`/admin/employee/${employee.id}`}>
            <Pencil className="size-3" />
            Edit
          </Link>
        </Button>

        {!isArchived && employee.accountStatus === "pending" ? (
          <Button
            type="button"
            variant="gradient"
            size="sm"
            className="h-8 px-2.5 text-[11px]"
            disabled={isBusy || submittingId !== null}
            onClick={() => setConfirmInvite({ employee, resend: false })}
          >
            {isBusy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Send className="size-3" />
            )}
            Invite
          </Button>
        ) : null}

        {!isArchived && employee.accountStatus === "invited" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-[11px]"
            disabled={isBusy || submittingId !== null}
            onClick={() => setConfirmInvite({ employee, resend: true })}
          >
            {isBusy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RotateCw className="size-3" />
            )}
            Resend
          </Button>
        ) : null}

        {isArchived ? (
          <Button
            type="button"
            variant="soft"
            size="sm"
            className="h-8 px-2.5 text-[11px]"
            disabled={isBusy || submittingId !== null}
            onClick={() =>
              setConfirmLifecycle({ employee, action: "reactivate" })
            }
          >
            <RotateCcw className="size-3" />
            Reactivate
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-[11px] text-danger hover:bg-danger-soft hover:text-danger"
            disabled={isSelf || isBusy || submittingId !== null}
            title={
              isSelf
                ? "You cannot archive your own account."
                : "Archive employee"
            }
            onClick={() => setConfirmLifecycle({ employee, action: "archive" })}
          >
            <Archive className="size-3" />
            Archive
          </Button>
        )}
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <Users className="size-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              Employee directory &amp; management
            </h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Search, filter, edit employee profiles, send invitations, and
              manage account lifecycles.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadEmployees(true)}
          disabled={loading || refreshing}
          className="self-start sm:self-auto"
        >
          <RefreshCw
            className={cn("size-3.5", refreshing && "animate-spin")}
          />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative w-full xl:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search ID, name, or email…"
              className="h-9 w-full rounded-xl border border-input bg-card/60 pl-9 pr-3 text-[12px] shadow-sm outline-none transition-colors placeholder:text-muted-foreground/60 hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by department"
              className={FILTER_SELECT_CLASS}
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(0);
              }}
            >
              <option value="all">All departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by employment status"
              className={FILTER_SELECT_CLASS}
              value={employmentStatus}
              onChange={(e) => {
                const next = e.target.value as EmploymentStatusFilter;
                setEmploymentStatus(next);
                if (next === "archived") setIncludeArchived(true);
                setPage(0);
              }}
            >
              <option value="all">All employment statuses</option>
              <option value="active">Active</option>
              <option value="on_leave">On leave</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </select>

            <select
              aria-label="Filter by account status"
              className={FILTER_SELECT_CLASS}
              value={accountStatus}
              onChange={(e) => {
                setAccountStatus(e.target.value as AccountStatusFilter);
                setPage(0);
              }}
            >
              <option value="all">All account statuses</option>
              <option value="pending">Pending</option>
              <option value="invited">Invited</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border/70 bg-secondary/30 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              <input
                type="checkbox"
                checked={includeArchived || employmentStatus === "archived"}
                disabled={employmentStatus === "archived"}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPage(0);
                }}
                className="size-3.5 rounded accent-primary"
              />
              Include archived
            </label>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-2xl border border-danger/30 bg-danger-soft/40 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
              <div>
                <p className="text-[12.5px] font-semibold text-foreground">
                  Could not load employees
                </p>
                <p className="text-[11.5px] text-muted-foreground">{error}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadEmployees(true)}
            >
              Try again
            </Button>
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : employees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/20 px-4 py-8 text-center">
            <p className="text-[13px] font-semibold">No employees match</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Try clearing your search or adjusting the department/status
              filters.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop & tablet table */}
            <div className="hidden overflow-x-auto rounded-2xl border border-border/60 lg:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border/60 bg-secondary/30 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="px-4 py-2.5">Employee</th>
                    <th className="px-4 py-2.5">Dept &amp; Designation</th>
                    <th className="px-4 py-2.5">Role &amp; Work</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {employees.map((emp) => {
                    const accMeta =
                      accountStatusMeta[emp.accountStatus] ??
                      accountStatusMeta.pending;
                    const empMeta =
                      employmentStatusMeta[emp.employmentStatus] ??
                      employmentStatusMeta.active;
                    const fullName =
                      `${emp.firstName} ${emp.lastName}`.trim() || emp.email;
                    return (
                      <tr
                        key={emp.id}
                        className="transition-colors hover:bg-secondary/20"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <EmployeeAvatar name={fullName} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/admin/employee/${emp.id}`}
                                  className="truncate text-[12.5px] font-semibold text-foreground hover:text-primary hover:underline"
                                >
                                  {fullName}
                                </Link>
                                <span className="font-mono text-[10.5px] text-muted-foreground">
                                  {emp.employeeId || "—"}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {emp.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[12px] font-medium text-foreground">
                            {emp.department || "Unassigned"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {emp.designation || "No designation"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[11.5px] font-medium capitalize text-foreground">
                            {emp.role} · {formatWorkMode(emp.workMode)}
                          </p>
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <MapPin className="size-3 shrink-0" />
                            <span className="truncate">
                              {emp.location?.trim() || "Location not set"}
                            </span>
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={empMeta.variant} size="sm">
                              {empMeta.label}
                            </Badge>
                            <Badge variant={accMeta.variant} size="sm">
                              Account: {accMeta.label}
                            </Badge>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          {renderActions(emp)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & tablet card list */}
            <div className="space-y-3 lg:hidden">
              {employees.map((emp) => {
                const accMeta =
                  accountStatusMeta[emp.accountStatus] ??
                  accountStatusMeta.pending;
                const empMeta =
                  employmentStatusMeta[emp.employmentStatus] ??
                  employmentStatusMeta.active;
                const fullName =
                  `${emp.firstName} ${emp.lastName}`.trim() || emp.email;
                return (
                  <div
                    key={emp.id}
                    className="rounded-2xl border border-border/60 bg-secondary/15 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <EmployeeAvatar name={fullName} size="sm" />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/employee/${emp.id}`}
                            className="block truncate text-[13px] font-semibold hover:text-primary"
                          >
                            {fullName}
                          </Link>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {emp.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge variant={empMeta.variant} size="sm">
                          {empMeta.label}
                        </Badge>
                        <Badge variant={accMeta.variant} size="sm">
                          {accMeta.label}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="font-mono font-semibold text-foreground">
                        {emp.employeeId || "—"}
                      </span>
                      <span className="capitalize">{emp.role}</span>
                      <span>{emp.department || "Unassigned"}</span>
                      <span>{formatWorkMode(emp.workMode)}</span>
                      <span>{emp.location?.trim() || "Location not set"}</span>
                    </div>
                    <div className="mt-3 flex justify-end border-t border-border/50 pt-2.5">
                      {renderActions(emp)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3 text-[11.5px] text-muted-foreground">
              <span>
                Showing{" "}
                <span className="font-semibold text-foreground">
                  {rangeStart}–{rangeEnd}
                </span>{" "}
                of {totalCount} employees
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-[11px]"
                  disabled={page === 0 || loading || refreshing}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="size-3.5" />
                  Previous
                </Button>
                <span className="px-2 text-[11px] font-medium">
                  Page {page + 1} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-[11px]"
                  disabled={page + 1 >= totalPages || loading || refreshing}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>

      {/* Invite / Resend Confirmation Dialog */}
      <Dialog
        open={confirmInvite !== null}
        onOpenChange={(open) => {
          if (!open && submittingId === null) setConfirmInvite(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="size-4 text-primary" />
              {confirmInvite?.resend
                ? "Resend account invitation?"
                : "Send employee invitation?"}
            </DialogTitle>
            <DialogDescription>
              {confirmInvite ? (
                <>
                  {confirmInvite.resend
                    ? "A fresh password setup link will be emailed to "
                    : "An Orbit account invitation will be emailed to "}
                  <span className="font-semibold text-foreground">
                    {`${confirmInvite.employee.firstName} ${confirmInvite.employee.lastName}`.trim()}
                  </span>{" "}
                  (
                  <span className="font-mono text-[12px]">
                    {confirmInvite.employee.email}
                  </span>
                  ). Their existing employee profile (
                  <span className="font-mono text-[12px]">
                    {confirmInvite.employee.employeeId ?? "profile"}
                  </span>
                  ) will be linked automatically without creating duplicates.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submittingId !== null}
              onClick={() => setConfirmInvite(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="gradient"
              size="sm"
              disabled={submittingId !== null}
              onClick={() => void handleConfirmInvite()}
            >
              {submittingId !== null ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Sending…
                </>
              ) : confirmInvite?.resend ? (
                <>
                  <RotateCw className="size-3.5" />
                  Resend invitation
                </>
              ) : (
                <>
                  <Send className="size-3.5" />
                  Send invitation
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Archive / Reactivate Confirmation Dialog */}
      <Dialog
        open={confirmLifecycle !== null}
        onOpenChange={(open) => {
          if (!open && submittingId === null) setConfirmLifecycle(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmLifecycle?.action === "archive"
                ? "Archive employee?"
                : "Reactivate employee?"}
            </DialogTitle>
            <DialogDescription>
              {confirmLifecycle ? (
                confirmLifecycle.action === "archive" ? (
                  <>
                    <span className="font-semibold text-foreground">
                      {`${confirmLifecycle.employee.firstName} ${confirmLifecycle.employee.lastName}`.trim() ||
                        confirmLifecycle.employee.email}
                    </span>{" "}
                    will be marked as archived and their account status set to
                    disabled, immediately revoking workspace access.
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-foreground">
                      {`${confirmLifecycle.employee.firstName} ${confirmLifecycle.employee.lastName}`.trim() ||
                        confirmLifecycle.employee.email}
                    </span>{" "}
                    will be restored to active employment and their account
                    status safely restored based on their authentication link.
                  </>
                )
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submittingId !== null}
              onClick={() => setConfirmLifecycle(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={
                confirmLifecycle?.action === "archive" ? "outline" : "gradient"
              }
              size="sm"
              className={
                confirmLifecycle?.action === "archive"
                  ? "border-danger/30 text-danger hover:bg-danger-soft"
                  : undefined
              }
              disabled={submittingId !== null}
              onClick={() => void handleConfirmLifecycle()}
            >
              {submittingId !== null ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : confirmLifecycle?.action === "archive" ? (
                <Archive className="size-3.5" />
              ) : (
                <RotateCcw className="size-3.5" />
              )}
              {submittingId !== null
                ? "Updating..."
                : confirmLifecycle?.action === "archive"
                  ? "Confirm archive"
                  : "Confirm reactivation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
