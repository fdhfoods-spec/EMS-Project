import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  EmployeeDetailEditor,
  type AdminEmployeeDetail,
} from "@/components/admin/employee-detail-editor";
import type {
  EmployeeFormDepartmentOption,
  EmployeeFormDesignationOption,
  EmployeeFormManagerOption,
} from "@/components/admin/new-employee-form";
import { ApiError } from "@/lib/server/api";
import { requireWorkspacePageAccess } from "@/lib/server/auth";
import { getEmployeeById, listEmployees } from "@/lib/server/employees";
import { logServerError } from "@/lib/server/logging";
import { listDepartments, listDesignations } from "@/lib/server/org";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Employee details",
  description: "View and manage an employee record in Orbit.",
};

export const dynamic = "force-dynamic";

export default async function AdminEmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireWorkspacePageAccess();
  if (!isSupabaseConfigured()) {
    redirect("/admin");
  }
  if (!auth) {
    redirect("/login");
  }
  if (auth.role !== "admin") {
    redirect("/workspace?error=admin_required");
  }

  const { id } = await params;

  let employeeRow;
  try {
    employeeRow = await getEmployeeById(id);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
      notFound();
    }
    throw error;
  }

  let departments: EmployeeFormDepartmentOption[] = [];
  let designations: EmployeeFormDesignationOption[] = [];
  let managers: EmployeeFormManagerOption[] = [];

  try {
    const [deptRows, desigRows, employeeResult] = await Promise.all([
      listDepartments({ activeOnly: false }),
      listDesignations({ activeOnly: false }),
      listEmployees({ limit: 100, offset: 0 }),
    ]);

    departments = deptRows
      .filter(
        (department) =>
          department.isActive || department.id === employeeRow.departmentId,
      )
      .map((department) => ({
        id: department.id,
        name: department.isActive
          ? department.name
          : `${department.name} (Inactive)`,
      }));

    designations = desigRows
      .filter(
        (designation) =>
          designation.isActive || designation.id === employeeRow.designationId,
      )
      .map((designation) => ({
        id: designation.id,
        name: designation.isActive
          ? designation.name
          : `${designation.name} (Inactive)`,
        departmentId: designation.departmentId,
      }));

    managers = employeeResult.employees
      .filter(
        (item) =>
          item.id !== employeeRow.id &&
          item.employmentStatus !== "archived" &&
          (item.role === "admin" || item.role === "manager"),
      )
      .map((item) => ({
        id: item.id,
        name: `${item.firstName} ${item.lastName}`.trim() || item.email,
        designation: item.designation ?? item.role,
        department: item.department ?? "",
      }));
  } catch (error) {
    logServerError("admin.employeeDetailPage.loadOptions", error);
  }

  const isSelf =
    employeeRow.id === auth.profile.id ||
    (Boolean(employeeRow.authUserId) && employeeRow.authUserId === auth.user.id);

  const employmentType = (
    ["full-time", "part-time", "contract", "intern"].includes(
      employeeRow.employmentType,
    )
      ? employeeRow.employmentType
      : "full-time"
  ) as AdminEmployeeDetail["employmentType"];

  const employmentStatus = (
    ["active", "inactive", "on_leave", "archived"].includes(
      employeeRow.employmentStatus,
    )
      ? employeeRow.employmentStatus
      : "active"
  ) as AdminEmployeeDetail["employmentStatus"];

  const accountStatus = (
    ["pending", "invited", "active", "disabled"].includes(
      employeeRow.accountStatus,
    )
      ? employeeRow.accountStatus
      : "pending"
  ) as AdminEmployeeDetail["accountStatus"];

  const workMode = (
    employeeRow.workMode &&
    ["office", "remote", "hybrid"].includes(employeeRow.workMode)
      ? employeeRow.workMode
      : "office"
  ) as AdminEmployeeDetail["workMode"];

  const employee: AdminEmployeeDetail = {
    id: employeeRow.id,
    employeeId: employeeRow.employeeId,
    firstName: employeeRow.firstName,
    lastName: employeeRow.lastName,
    email: employeeRow.email,
    phone: employeeRow.phone ?? "",
    role: employeeRow.role,
    departmentId: employeeRow.departmentId,
    designationId: employeeRow.designationId,
    department: employeeRow.department,
    designation: employeeRow.designation,
    managerId: employeeRow.managerId,
    joiningDate: employeeRow.joiningDate ?? "",
    employmentType,
    employmentStatus,
    accountStatus,
    workMode,
    location: employeeRow.location ?? "",
    bio: employeeRow.bio ?? "",
    archivedAt: employeeRow.archivedAt,
    hasLinkedAuthAccount: Boolean(employeeRow.authUserId),
  };

  return (
    <EmployeeDetailEditor
      initialEmployee={employee}
      departments={departments}
      designations={designations}
      managers={managers}
      isSelf={isSelf}
    />
  );
}
