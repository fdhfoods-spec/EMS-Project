"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  ChevronDown,
  RefreshCw,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface EmployeeFormDepartmentOption {
  id: string;
  name: string;
}

export interface EmployeeFormDesignationOption {
  id: string;
  name: string;
  departmentId: string | null;
}

export interface EmployeeFormManagerOption {
  id: string;
  name: string;
  designation: string;
  department: string;
}

interface NewEmployeeFormProps {
  initialDepartments: EmployeeFormDepartmentOption[];
  initialDesignations: EmployeeFormDesignationOption[];
  initialManagers: EmployeeFormManagerOption[];
  initialLoadError?: string | null;
}

interface EmployeeFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: string;
  designationId: string;
  managerId: string;
  role: "employee" | "manager" | "admin";
  joiningDate: string;
  employmentType: "full-time" | "part-time" | "contract" | "intern";
  employmentStatus: "active" | "inactive" | "on_leave";
  workMode: "office" | "remote" | "hybrid";
  location: string;
  bio: string;
}

type FormErrors = Partial<Record<keyof EmployeeFormState, string>>;

const initialFormState: EmployeeFormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  departmentId: "",
  designationId: "",
  managerId: "",
  role: "employee",
  joiningDate: "",
  employmentType: "full-time",
  employmentStatus: "active",
  workMode: "office",
  location: "",
  bio: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({
  label,
  htmlFor,
  required,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[12px] font-medium">
        {label}
        {required ? (
          <span className="ml-0.5 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function SelectField({
  id,
  name,
  value,
  onChange,
  disabled,
  invalid,
  children,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        name={name}
        value={value}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "flex h-11 w-full appearance-none rounded-xl border border-input bg-card/60 px-3.5 pr-9 text-sm text-foreground shadow-sm transition-colors hover:border-border focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-50",
          invalid && "border-danger/60 focus-visible:border-danger focus-visible:ring-danger/10",
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function NewEmployeeForm({
  initialDepartments,
  initialDesignations,
  initialManagers,
  initialLoadError = null,
}: NewEmployeeFormProps) {
  const router = useRouter();
  const [departments, setDepartments] = useState(initialDepartments);
  const [designations, setDesignations] = useState(initialDesignations);
  const [managers, setManagers] = useState(initialManagers);
  const [loadError, setLoadError] = useState<string | null>(initialLoadError);
  const [isReloadingOptions, setIsReloadingOptions] = useState(false);

  const [form, setForm] = useState<EmployeeFormState>(initialFormState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const submittingRef = useRef(false);

  const availableDesignations = useMemo(() => {
    if (!form.departmentId) return [];
    return designations.filter(
      (designation) =>
        designation.departmentId === form.departmentId ||
        designation.departmentId === null,
    );
  }, [designations, form.departmentId]);

  const selectedDepartment = useMemo(
    () => departments.find((department) => department.id === form.departmentId),
    [departments, form.departmentId],
  );

  const selectedDesignation = useMemo(
    () =>
      designations.find((designation) => designation.id === form.designationId),
    [designations, form.designationId],
  );

  const previewName = `${form.firstName} ${form.lastName}`.trim();

  const updateField = <K extends keyof EmployeeFormState>(
    key: K,
    value: EmployeeFormState[K],
  ) => {
    setForm((previous) => {
      const next = { ...previous, [key]: value };
      if (key === "departmentId" && previous.designationId) {
        const currentDesignation = designations.find(
          (item) => item.id === previous.designationId,
        );
        if (
          currentDesignation?.departmentId &&
          currentDesignation.departmentId !== value
        ) {
          next.designationId = "";
        }
      }
      return next;
    });
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const copy = { ...previous };
      delete copy[key];
      return copy;
    });
    if (submitError) setSubmitError(null);
  };

  const reloadOptions = async () => {
    setIsReloadingOptions(true);
    setLoadError(null);
    try {
      const [deptRes, desigRes, empRes] = await Promise.all([
        fetch("/api/departments?activeOnly=true", { cache: "no-store" }),
        fetch("/api/designations?activeOnly=true", { cache: "no-store" }),
        fetch("/api/employees?limit=100&offset=0", { cache: "no-store" }),
      ]);

      if (!deptRes.ok || !desigRes.ok || !empRes.ok) {
        const failed = [deptRes, desigRes, empRes].find((res) => !res.ok);
        const payload = (await failed?.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          payload.error || "Could not load departments and designations.",
        );
      }

      const [deptData, desigData, empData] = (await Promise.all([
        deptRes.json(),
        desigRes.json(),
        empRes.json(),
      ])) as [
        { departments?: EmployeeFormDepartmentOption[] },
        { designations?: EmployeeFormDesignationOption[] },
        {
          employees?: Array<{
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            designation: string | null;
            department: string | null;
            role: string;
            employmentStatus: string;
          }>;
        },
      ];

      setDepartments(deptData.departments ?? []);
      setDesignations(desigData.designations ?? []);
      setManagers(
        (empData.employees ?? [])
          .filter(
            (employee) =>
              employee.employmentStatus !== "archived" &&
              (employee.role === "admin" || employee.role === "manager"),
          )
          .map((employee) => ({
            id: employee.id,
            name:
              `${employee.firstName} ${employee.lastName}`.trim() ||
              employee.email,
            designation: employee.designation ?? employee.role,
            department: employee.department ?? "",
          })),
      );
      toast.success("Organization options refreshed");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not load organization options.";
      setLoadError(message);
      toast.error("Could not refresh options", { description: message });
    } finally {
      setIsReloadingOptions(false);
    }
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};

    if (!form.firstName.trim()) {
      next.firstName = "First name is required.";
    }
    if (!form.lastName.trim()) {
      next.lastName = "Last name is required.";
    }
    if (!form.email.trim()) {
      next.email = "Work email is required.";
    } else if (!EMAIL_PATTERN.test(form.email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (!form.departmentId) {
      next.departmentId = "Select a department.";
    }
    if (
      form.joiningDate &&
      !/^\d{4}-\d{2}-\d{2}$/.test(form.joiningDate.trim())
    ) {
      next.joiningDate = "Enter a valid joining date.";
    }

    return next;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || isSaving) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError("Please fix the highlighted fields before continuing.");
      toast.error("Some required fields need attention", {
        description: "Check the highlighted fields and try again.",
      });
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);
    setErrors({});
    setSubmitError(null);

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      departmentId: form.departmentId,
      designationId: form.designationId || null,
      managerId: form.managerId || null,
      role: form.role,
      joiningDate: form.joiningDate || null,
      employmentType: form.employmentType,
      employmentStatus: form.employmentStatus,
      workMode: form.workMode,
      location: form.location.trim(),
      bio: form.bio.trim(),
    };

    try {
      const response = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        issues?: Array<{ path?: string; message?: string }>;
        employee?: {
          id: string;
          employeeId: string | null;
          firstName: string;
          lastName: string;
        };
      };

      if (!response.ok) {
        if (Array.isArray(data.issues) && data.issues.length > 0) {
          const fieldErrors: FormErrors = {};
          for (const issue of data.issues) {
            const path = issue.path as keyof EmployeeFormState | undefined;
            if (path && issue.message && path in initialFormState) {
              fieldErrors[path] = issue.message;
            }
          }
          if (Object.keys(fieldErrors).length > 0) {
            setErrors(fieldErrors);
          }
        }
        const message = data.error || "Failed to create employee.";
        setSubmitError(message);
        toast.error("Could not create employee", { description: message });
        return;
      }

      const createdName = data.employee
        ? `${data.employee.firstName} ${data.employee.lastName}`.trim()
        : previewName;
      const allocatedId = data.employee?.employeeId;

      toast.success("Employee created", {
        description: allocatedId
          ? `${createdName} was added as ${allocatedId}.`
          : `${createdName} was added to the directory.`,
      });

      router.push("/team");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Network error. Please try again.";
      setSubmitError(message);
      toast.error("Could not create employee", { description: message });
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin · People"
        title="Add employee"
        description="Create a new employee profile in the directory. You can invite them to activate their Orbit login anytime after creation."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin">
              <ArrowLeft className="size-4" />
              Back to Admin
            </Link>
          </Button>
        }
      />

      {loadError ? (
        <Card className="border-warning/30 bg-warning-soft/30 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
              <div>
                <p className="text-[13px] font-semibold text-foreground">
                  Organization options unavailable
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
              loading={isReloadingOptions}
              onClick={() => void reloadOptions()}
              className="shrink-0"
            >
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="mx-auto max-w-4xl overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-border/60 bg-secondary/25 px-5 py-4 sm:px-6">
          <EmployeeAvatar name={previewName || "New Employee"} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-foreground">
              {previewName || "New employee profile"}
            </p>
            <p className="truncate text-[12px] text-muted-foreground">
              {selectedDesignation?.name || "Designation not selected"}
              {" · "}
              {selectedDepartment?.name || "Department not selected"}
            </p>
          </div>
          <Badge variant="soft" size="sm">
            Employee ID auto-assigned
          </Badge>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-8 p-5 sm:p-6">
            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-danger-soft/40 p-3.5 text-sm"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                <p className="text-[12.5px] font-medium text-foreground">
                  {submitError}
                </p>
              </div>
            ) : null}

            <FormSection
              icon={UserRound}
              title="Personal information"
              description="Identity and contact details for the employee profile."
            >
              <Field
                label="First name"
                htmlFor="firstName"
                required
                error={errors.firstName}
              >
                <Input
                  id="firstName"
                  name="firstName"
                  autoComplete="given-name"
                  value={form.firstName}
                  onChange={(event) =>
                    updateField("firstName", event.target.value)
                  }
                  placeholder="e.g. Aanya"
                  aria-invalid={Boolean(errors.firstName) || undefined}
                  aria-describedby={
                    errors.firstName ? "firstName-error" : undefined
                  }
                  className={cn(
                    errors.firstName &&
                      "border-danger/60 focus-visible:border-danger focus-visible:ring-danger/10",
                  )}
                  required
                />
              </Field>

              <Field
                label="Last name"
                htmlFor="lastName"
                required
                error={errors.lastName}
              >
                <Input
                  id="lastName"
                  name="lastName"
                  autoComplete="family-name"
                  value={form.lastName}
                  onChange={(event) =>
                    updateField("lastName", event.target.value)
                  }
                  placeholder="e.g. Verma"
                  aria-invalid={Boolean(errors.lastName) || undefined}
                  aria-describedby={
                    errors.lastName ? "lastName-error" : undefined
                  }
                  className={cn(
                    errors.lastName &&
                      "border-danger/60 focus-visible:border-danger focus-visible:ring-danger/10",
                  )}
                  required
                />
              </Field>

              <Field
                label="Work email"
                htmlFor="email"
                required
                error={errors.email}
                hint="Used for directory identification and future Orbit login invites."
              >
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="aanya.verma@company.com"
                  aria-invalid={Boolean(errors.email) || undefined}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={cn(
                    errors.email &&
                      "border-danger/60 focus-visible:border-danger focus-visible:ring-danger/10",
                  )}
                  required
                />
              </Field>

              <Field label="Phone number" htmlFor="phone" error={errors.phone}>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder="+91 98765 43210"
                />
              </Field>
            </FormSection>

            <div className="border-t border-border/60" />

            <FormSection
              icon={Building2}
              title="Role & organization"
              description="Assign department, designation, reporting line, and workspace access role."
            >
              <Field
                label="Department"
                htmlFor="departmentId"
                required
                error={errors.departmentId}
                hint={
                  departments.length === 0
                    ? "No active departments found in the database."
                    : undefined
                }
              >
                <SelectField
                  id="departmentId"
                  name="departmentId"
                  value={form.departmentId}
                  invalid={Boolean(errors.departmentId)}
                  disabled={departments.length === 0}
                  onChange={(value) => updateField("departmentId", value)}
                >
                  <option value="">Select department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </SelectField>
              </Field>

              <Field
                label="Designation"
                htmlFor="designationId"
                error={errors.designationId}
                hint={
                  !form.departmentId
                    ? "Select a department first to see matching designations."
                    : availableDesignations.length === 0
                      ? "No active designations are configured for this department yet."
                      : undefined
                }
              >
                <SelectField
                  id="designationId"
                  name="designationId"
                  value={form.designationId}
                  invalid={Boolean(errors.designationId)}
                  disabled={
                    !form.departmentId || availableDesignations.length === 0
                  }
                  onChange={(value) => updateField("designationId", value)}
                >
                  <option value="">
                    {form.departmentId
                      ? "Select designation (optional)"
                      : "Select a department first"}
                  </option>
                  {availableDesignations.map((designation) => (
                    <option key={designation.id} value={designation.id}>
                      {designation.name}
                    </option>
                  ))}
                </SelectField>
              </Field>

              <Field
                label="Reporting manager"
                htmlFor="managerId"
                error={errors.managerId}
                hint={
                  managers.length === 0
                    ? "No active managers or admins found yet."
                    : undefined
                }
              >
                <SelectField
                  id="managerId"
                  name="managerId"
                  value={form.managerId}
                  invalid={Boolean(errors.managerId)}
                  onChange={(value) => updateField("managerId", value)}
                >
                  <option value="">Unassigned</option>
                  {managers.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.name}
                      {manager.designation ? ` · ${manager.designation}` : ""}
                    </option>
                  ))}
                </SelectField>
              </Field>

              <Field
                label="System role"
                htmlFor="role"
                error={errors.role}
                hint="Controls workspace permissions once the account is invited."
              >
                <SelectField
                  id="role"
                  name="role"
                  value={form.role}
                  invalid={Boolean(errors.role)}
                  onChange={(value) =>
                    updateField("role", value as EmployeeFormState["role"])
                  }
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </SelectField>
              </Field>
            </FormSection>

            <div className="border-t border-border/60" />

            <FormSection
              icon={Briefcase}
              title="Employment & work setup"
              description="Joining timeline, employment terms, status, and work location."
            >
              <Field
                label="Joining date"
                htmlFor="joiningDate"
                error={errors.joiningDate}
              >
                <Input
                  id="joiningDate"
                  name="joiningDate"
                  type="date"
                  value={form.joiningDate}
                  onChange={(event) =>
                    updateField("joiningDate", event.target.value)
                  }
                  aria-invalid={Boolean(errors.joiningDate) || undefined}
                  aria-describedby={
                    errors.joiningDate ? "joiningDate-error" : undefined
                  }
                />
              </Field>

              <Field
                label="Employment type"
                htmlFor="employmentType"
                error={errors.employmentType}
              >
                <SelectField
                  id="employmentType"
                  name="employmentType"
                  value={form.employmentType}
                  invalid={Boolean(errors.employmentType)}
                  onChange={(value) =>
                    updateField(
                      "employmentType",
                      value as EmployeeFormState["employmentType"],
                    )
                  }
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="intern">Intern</option>
                </SelectField>
              </Field>

              <Field
                label="Employment status"
                htmlFor="employmentStatus"
                error={errors.employmentStatus}
              >
                <SelectField
                  id="employmentStatus"
                  name="employmentStatus"
                  value={form.employmentStatus}
                  invalid={Boolean(errors.employmentStatus)}
                  onChange={(value) =>
                    updateField(
                      "employmentStatus",
                      value as EmployeeFormState["employmentStatus"],
                    )
                  }
                >
                  <option value="active">Active</option>
                  <option value="on_leave">On leave</option>
                  <option value="inactive">Inactive</option>
                </SelectField>
              </Field>

              <Field
                label="Work mode"
                htmlFor="workMode"
                error={errors.workMode}
              >
                <SelectField
                  id="workMode"
                  name="workMode"
                  value={form.workMode}
                  invalid={Boolean(errors.workMode)}
                  onChange={(value) =>
                    updateField(
                      "workMode",
                      value as EmployeeFormState["workMode"],
                    )
                  }
                >
                  <option value="office">Office</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="remote">Remote</option>
                </SelectField>
              </Field>

              <Field
                label="Location"
                htmlFor="location"
                error={errors.location}
                className="sm:col-span-2"
              >
                <Input
                  id="location"
                  name="location"
                  value={form.location}
                  onChange={(event) =>
                    updateField("location", event.target.value)
                  }
                  placeholder="e.g. Bengaluru, IN / Mumbai, IN / Remote"
                />
              </Field>

              <Field
                label="Bio"
                htmlFor="bio"
                error={errors.bio}
                hint="Optional short introduction displayed on the employee profile."
                className="sm:col-span-2"
              >
                <Textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  value={form.bio}
                  onChange={(event) => updateField("bio", event.target.value)}
                  placeholder="A short bio or role summary…"
                />
              </Field>
            </FormSection>
          </CardContent>

          <div className="flex flex-col-reverse gap-2.5 border-t border-border/60 bg-secondary/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-[11.5px] text-muted-foreground">
              Fields marked with <span className="text-danger">*</span> are
              required.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button
                asChild
                variant="outline"
                size="default"
                disabled={isSaving}
              >
                <Link href="/admin">Cancel</Link>
              </Button>
              <Button
                type="submit"
                variant="gradient"
                size="default"
                loading={isSaving}
                disabled={isSaving}
              >
                <UserPlus className="size-4" />
                {isSaving ? "Creating employee…" : "Create employee"}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
