"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Check,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import type {
  EmployeeFormDepartmentOption,
  EmployeeFormDesignationOption,
  EmployeeFormManagerOption,
} from "@/components/admin/new-employee-form";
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
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AdminEmployeeDetail {
  id: string;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: "admin" | "manager" | "employee";
  departmentId: string | null;
  designationId: string | null;
  department: string | null;
  designation: string | null;
  managerId: string | null;
  joiningDate: string;
  employmentType: "full-time" | "part-time" | "contract" | "intern";
  employmentStatus: "active" | "inactive" | "on_leave" | "archived";
  accountStatus: "pending" | "invited" | "active" | "disabled";
  workMode: "office" | "remote" | "hybrid";
  location: string;
  bio: string;
  archivedAt: string | null;
  hasLinkedAuthAccount: boolean;
}

interface ApiEmployeeResponse {
  employee?: {
    id: string;
    authUserId?: string | null;
    employeeId: string | null;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    role: "admin" | "manager" | "employee";
    departmentId: string | null;
    designationId: string | null;
    department: string | null;
    designation: string | null;
    managerId: string | null;
    joiningDate: string | null;
    employmentType: "full-time" | "part-time" | "contract" | "intern";
    employmentStatus: "active" | "inactive" | "on_leave" | "archived";
    accountStatus: "pending" | "invited" | "active" | "disabled";
    workMode: "office" | "remote" | "hybrid";
    location: string | null;
    bio: string | null;
    archivedAt: string | null;
  };
  error?: string;
}

function mapApiToDetail(
  apiEmp: NonNullable<ApiEmployeeResponse["employee"]>,
): AdminEmployeeDetail {
  return {
    id: apiEmp.id,
    employeeId: apiEmp.employeeId,
    firstName: apiEmp.firstName,
    lastName: apiEmp.lastName,
    email: apiEmp.email,
    phone: apiEmp.phone ?? "",
    role: apiEmp.role,
    departmentId: apiEmp.departmentId,
    designationId: apiEmp.designationId,
    department: apiEmp.department,
    designation: apiEmp.designation,
    managerId: apiEmp.managerId,
    joiningDate: apiEmp.joiningDate ?? "",
    employmentType: apiEmp.employmentType,
    employmentStatus: apiEmp.employmentStatus,
    accountStatus: apiEmp.accountStatus,
    workMode: apiEmp.workMode,
    location: apiEmp.location ?? "",
    bio: apiEmp.bio ?? "",
    archivedAt: apiEmp.archivedAt,
    hasLinkedAuthAccount: Boolean(apiEmp.authUserId),
  };
}

const SELECT_CLASS =
  "flex h-10 w-full rounded-xl border border-input bg-card/70 px-3 text-[13px] shadow-sm outline-none transition-colors hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60";

export function EmployeeDetailEditor({
  initialEmployee,
  departments,
  designations,
  managers,
  isSelf,
}: {
  initialEmployee: AdminEmployeeDetail;
  departments: EmployeeFormDepartmentOption[];
  designations: EmployeeFormDesignationOption[];
  managers: EmployeeFormManagerOption[];
  isSelf: boolean;
}) {
  const router = useRouter();
  const [employee, setEmployee] = useState<AdminEmployeeDetail>(initialEmployee);
  const [form, setForm] = useState({
    firstName: initialEmployee.firstName,
    lastName: initialEmployee.lastName,
    email: initialEmployee.email,
    phone: initialEmployee.phone,
    role: initialEmployee.role,
    departmentId: initialEmployee.departmentId ?? "",
    designationId: initialEmployee.designationId ?? "",
    managerId: initialEmployee.managerId ?? "",
    joiningDate: initialEmployee.joiningDate,
    employmentType: initialEmployee.employmentType,
    employmentStatus:
      initialEmployee.employmentStatus === "archived"
        ? "active"
        : initialEmployee.employmentStatus,
    workMode: initialEmployee.workMode,
    location: initialEmployee.location,
    bio: initialEmployee.bio,
  });

  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [lifecycleDialog, setLifecycleDialog] = useState<
    "archive" | "reactivate" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const isArchived = employee.employmentStatus === "archived";

  const availableDesignations = useMemo(() => {
    if (!form.departmentId) return designations;
    return designations.filter(
      (item) => !item.departmentId || item.departmentId === form.departmentId,
    );
  }, [designations, form.departmentId]);

  const syncFromDetail = (next: AdminEmployeeDetail) => {
    setEmployee(next);
    setForm({
      firstName: next.firstName,
      lastName: next.lastName,
      email: next.email,
      phone: next.phone,
      role: next.role,
      departmentId: next.departmentId ?? "",
      designationId: next.designationId ?? "",
      managerId: next.managerId ?? "",
      joiningDate: next.joiningDate,
      employmentType: next.employmentType,
      employmentStatus:
        next.employmentStatus === "archived" ? "active" : next.employmentStatus,
      workMode: next.workMode,
      location: next.location,
      bio: next.bio,
    });
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/employees/${employee.id}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as ApiEmployeeResponse;
      if (!response.ok || !payload.employee) {
        throw new Error(payload.error ?? "Could not reload employee record.");
      }
      syncFromDetail(mapApiToDetail(payload.employee));
    } catch (fetchError) {
      const message =
        fetchError instanceof Error
          ? fetchError.message
          : "Could not reload employee record.";
      setError(message);
      toast.error("Refresh failed", { description: message });
    } finally {
      setRefreshing(false);
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;

    setError(null);
    setSuccess(null);

    if (!form.firstName.trim()) {
      setError("First name is required.");
      return;
    }
    if (!form.lastName.trim()) {
      setError("Last name is required.");
      return;
    }

    submittingRef.current = true;
    setSaving(true);

    try {
      const body: Record<string, unknown> = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        role: isSelf ? employee.role : form.role,
        departmentId: form.departmentId || null,
        designationId: form.designationId || null,
        managerId: form.managerId || null,
        joiningDate: form.joiningDate.trim() || null,
        employmentType: form.employmentType,
        workMode: form.workMode,
        location: form.location.trim(),
        bio: form.bio.trim(),
      };

      if (!employee.hasLinkedAuthAccount) {
        body.email = form.email.trim().toLowerCase();
      }

      if (!isArchived) {
        body.employmentStatus = form.employmentStatus;
      }

      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => ({}))) as ApiEmployeeResponse;
      if (!response.ok || !payload.employee) {
        throw new Error(payload.error ?? "Could not save employee changes.");
      }

      syncFromDetail(mapApiToDetail(payload.employee));
      setSuccess("Employee record updated.");
      toast.success("Employee updated", {
        description: `${payload.employee.firstName} ${payload.employee.lastName}'s record has been saved.`,
      });
      router.refresh();
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Could not save employee changes.";
      setError(message);
      toast.error("Update failed", { description: message });
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const handleLifecycleConfirm = async () => {
    if (!lifecycleDialog || lifecycleBusy) return;
    setLifecycleBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const isArchiveAction = lifecycleDialog === "archive";
      const response = isArchiveAction
        ? await fetch(`/api/employees/${employee.id}/archive`, {
            method: "POST",
          })
        : await fetch(`/api/employees/${employee.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ employmentStatus: "active" }),
          });

      const payload = (await response.json().catch(() => ({}))) as ApiEmployeeResponse;
      if (!response.ok || !payload.employee) {
        throw new Error(
          payload.error ??
            (isArchiveAction
              ? "Could not archive employee."
              : "Could not reactivate employee."),
        );
      }

      syncFromDetail(mapApiToDetail(payload.employee));
      setLifecycleDialog(null);
      const statusMessage = isArchiveAction
        ? "Employee archived and account disabled."
        : "Employee reactivated and account status restored.";
      setSuccess(statusMessage);
      toast.success(
        isArchiveAction ? "Employee archived" : "Employee reactivated",
        { description: statusMessage },
      );
      router.refresh();
    } catch (actionError) {
      const message =
        actionError instanceof Error
          ? actionError.message
          : "Could not update employee status.";
      setError(message);
      toast.error("Action failed", { description: message });
    } finally {
      setLifecycleBusy(false);
    }
  };

  const fullName =
    `${employee.firstName} ${employee.lastName}`.trim() || employee.email;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin · Employee Management"
        title={fullName}
        description="Inspect and update HR-controlled employee details, role assignment, and account lifecycle."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/admin">
                <ArrowLeft className="size-4" />
                Back to admin
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleRefresh()}
              disabled={refreshing || saving}
            >
              <RefreshCw
                className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            {isArchived ? (
              <Button
                type="button"
                variant="gradient"
                size="sm"
                onClick={() => setLifecycleDialog("reactivate")}
                disabled={lifecycleBusy}
              >
                <RotateCcw className="size-3.5" />
                Reactivate employee
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-danger/30 text-danger hover:bg-danger-soft"
                onClick={() => setLifecycleDialog("archive")}
                disabled={isSelf || lifecycleBusy}
                title={
                  isSelf
                    ? "You cannot archive your own admin account."
                    : "Archive employee and disable login access"
                }
              >
                <Archive className="size-3.5" />
                Archive employee
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <EmployeeAvatar name={fullName} size="xl" ring />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[16px] font-bold tracking-tight">
                  {fullName}
                </h2>
                {employee.employeeId ? (
                  <Badge variant="secondary" size="sm">
                    {employee.employeeId}
                  </Badge>
                ) : null}
                {isSelf ? (
                  <Badge variant="soft" size="sm">
                    Your account
                  </Badge>
                ) : null}
              </div>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                {employee.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline-muted" size="sm" className="capitalize">
              Role: {employee.role}
            </Badge>
            <Badge
              variant={
                employee.employmentStatus === "active"
                  ? "success"
                  : employee.employmentStatus === "on_leave"
                    ? "warning"
                    : "muted"
              }
              size="sm"
            >
              Employment: {employee.employmentStatus.replace("_", " ")}
            </Badge>
            <Badge
              variant={
                employee.accountStatus === "active"
                  ? "success"
                  : employee.accountStatus === "invited"
                    ? "info"
                    : employee.accountStatus === "pending"
                      ? "warning"
                      : "muted"
              }
              size="sm"
            >
              Account: {employee.accountStatus}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          {isSelf ? (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-primary-soft/40 p-3.5 text-[12px] text-muted-foreground">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>
                Self-protection is active: you cannot demote your own admin
                role, disable your account, or archive yourself.
              </p>
            </div>
          ) : null}

          <form onSubmit={handleSave} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="firstName">First name</Label>
                <Input
                  id="firstName"
                  value={form.firstName}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, firstName: e.target.value });
                  }}
                  disabled={saving}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lastName">Last name</Label>
                <Input
                  id="lastName"
                  value={form.lastName}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, lastName: e.target.value });
                  }}
                  disabled={saving}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="flex items-center gap-1.5">
                  Work email
                  {employee.hasLinkedAuthAccount ? (
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-normal text-muted-foreground">
                      <Lock className="size-3" />
                      Linked to Supabase Auth
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, email: e.target.value });
                  }}
                  readOnly={employee.hasLinkedAuthAccount}
                  disabled={saving || employee.hasLinkedAuthAccount}
                  aria-readonly={employee.hasLinkedAuthAccount}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={form.phone}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, phone: e.target.value });
                  }}
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="departmentId">Department</Label>
                <select
                  id="departmentId"
                  className={SELECT_CLASS}
                  value={form.departmentId}
                  onChange={(e) => {
                    const nextDepartmentId = e.target.value;
                    const currentDesig = designations.find(
                      (item) => item.id === form.designationId,
                    );
                    const keepDesignation =
                      !currentDesig ||
                      !nextDepartmentId ||
                      !currentDesig.departmentId ||
                      currentDesig.departmentId === nextDepartmentId;
                    setError(null);
                    setSuccess(null);
                    setForm({
                      ...form,
                      departmentId: nextDepartmentId,
                      designationId: keepDesignation ? form.designationId : "",
                    });
                  }}
                  disabled={saving}
                >
                  <option value="">Unassigned</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="designationId">Designation</Label>
                <select
                  id="designationId"
                  className={SELECT_CLASS}
                  value={form.designationId}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, designationId: e.target.value });
                  }}
                  disabled={saving}
                >
                  <option value="">Not assigned</option>
                  {availableDesignations.map((desig) => (
                    <option key={desig.id} value={desig.id}>
                      {desig.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="role">Workspace role</Label>
                <select
                  id="role"
                  className={SELECT_CLASS}
                  value={form.role}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({
                      ...form,
                      role: e.target.value as "admin" | "manager" | "employee",
                    });
                  }}
                  disabled={saving || isSelf}
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="managerId">Reporting manager</Label>
                <select
                  id="managerId"
                  className={SELECT_CLASS}
                  value={form.managerId}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, managerId: e.target.value });
                  }}
                  disabled={saving}
                >
                  <option value="">No manager</option>
                  {managers.map((mgr) => (
                    <option key={mgr.id} value={mgr.id}>
                      {mgr.name} ({mgr.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="employmentType">Employment type</Label>
                <select
                  id="employmentType"
                  className={SELECT_CLASS}
                  value={form.employmentType}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({
                      ...form,
                      employmentType: e.target.value as
                        | "full-time"
                        | "part-time"
                        | "contract"
                        | "intern",
                    });
                  }}
                  disabled={saving}
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="intern">Intern</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="employmentStatus">Employment status</Label>
                <select
                  id="employmentStatus"
                  className={SELECT_CLASS}
                  value={isArchived ? "archived" : form.employmentStatus}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({
                      ...form,
                      employmentStatus: e.target.value as
                        | "active"
                        | "inactive"
                        | "on_leave",
                    });
                  }}
                  disabled={saving || isArchived}
                >
                  {isArchived ? (
                    <option value="archived">Archived (use Reactivate above)</option>
                  ) : null}
                  <option value="active">Active</option>
                  <option value="on_leave">On leave</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="workMode">Work mode</Label>
                <select
                  id="workMode"
                  className={SELECT_CLASS}
                  value={form.workMode}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({
                      ...form,
                      workMode: e.target.value as "office" | "remote" | "hybrid",
                    });
                  }}
                  disabled={saving}
                >
                  <option value="office">In office</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="remote">Remote</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="joiningDate">Joining date</Label>
                <Input
                  id="joiningDate"
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, joiningDate: e.target.value });
                  }}
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={form.location}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, location: e.target.value });
                  }}
                  placeholder="City, Office"
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  value={form.bio}
                  onChange={(e) => {
                    setError(null);
                    setSuccess(null);
                    setForm({ ...form, bio: e.target.value });
                  }}
                  disabled={saving}
                />
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-[12px] text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {success && !error ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-success/30 bg-success-soft/60 px-3.5 py-2.5 text-[12px] text-success"
              >
                <Check className="mt-0.5 size-4 shrink-0" />
                <span>{success}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
              <p className="text-[11px] text-muted-foreground">
                Changes are saved directly to Supabase and recorded in the admin
                audit log.
              </p>
              <Button type="submit" variant="gradient" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Dialog
        open={lifecycleDialog !== null}
        onOpenChange={(open) => {
          if (!open && !lifecycleBusy) setLifecycleDialog(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {lifecycleDialog === "archive"
                ? "Archive employee?"
                : "Reactivate employee?"}
            </DialogTitle>
            <DialogDescription>
              {lifecycleDialog === "archive"
                ? `${fullName} will be marked as archived and their account status will be set to disabled, blocking workspace access immediately.`
                : `${fullName} will be restored to active employment status. Their account status will be safely restored to ${employee.hasLinkedAuthAccount ? "active" : "pending"}.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lifecycleBusy}
              onClick={() => setLifecycleDialog(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={lifecycleDialog === "archive" ? "outline" : "gradient"}
              size="sm"
              className={
                lifecycleDialog === "archive"
                  ? "border-danger/30 text-danger hover:bg-danger-soft"
                  : undefined
              }
              disabled={lifecycleBusy}
              onClick={() => void handleLifecycleConfirm()}
            >
              {lifecycleBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : lifecycleDialog === "archive" ? (
                <Archive className="size-3.5" />
              ) : (
                <RotateCcw className="size-3.5" />
              )}
              {lifecycleBusy
                ? "Updating..."
                : lifecycleDialog === "archive"
                  ? "Confirm archive"
                  : "Confirm reactivation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
