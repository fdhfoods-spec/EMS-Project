import type { Metadata } from "next";

import {
  NewEmployeeForm,
  type EmployeeFormDepartmentOption,
  type EmployeeFormDesignationOption,
  type EmployeeFormManagerOption,
} from "@/components/admin/new-employee-form";
import { requireAdminPageAccess } from "@/lib/server/auth";
import { listEmployees } from "@/lib/server/employees";
import { logServerError } from "@/lib/server/logging";
import { listDepartments, listDesignations } from "@/lib/server/org";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Add employee",
  description: "Create a new employee record in Orbit.",
};

export const dynamic = "force-dynamic";

export default async function NewEmployeePage() {
  await requireAdminPageAccess();

  let departments: EmployeeFormDepartmentOption[] = [];
  let designations: EmployeeFormDesignationOption[] = [];
  let managers: EmployeeFormManagerOption[] = [];
  let loadError: string | null = null;

  if (isSupabaseConfigured()) {
    try {
      const [deptRows, desigRows, employeeResult] = await Promise.all([
        listDepartments({ activeOnly: true }),
        listDesignations({ activeOnly: true }),
        listEmployees({ limit: 100, offset: 0 }),
      ]);

      departments = deptRows.map((department) => ({
        id: department.id,
        name: department.name,
      }));

      designations = desigRows.map((designation) => ({
        id: designation.id,
        name: designation.name,
        departmentId: designation.departmentId,
      }));

      managers = employeeResult.employees
        .filter(
          (employee) =>
            employee.employmentStatus !== "archived" &&
            (employee.role === "admin" || employee.role === "manager"),
        )
        .map((employee) => ({
          id: employee.id,
          name: `${employee.firstName} ${employee.lastName}`.trim() || employee.email,
          designation: employee.designation ?? employee.role,
          department: employee.department ?? "",
        }));
    } catch (error) {
      logServerError("admin.newEmployeePage.loadOptions", error);
      loadError =
        "Could not load organization options from the database. You can retry loading them below.";
    }
  } else {
    loadError =
      "Supabase is not configured. Connect your Supabase environment to create real employee records.";
  }

  return (
    <NewEmployeeForm
      initialDepartments={departments}
      initialDesignations={designations}
      initialManagers={managers}
      initialLoadError={loadError}
    />
  );
}
