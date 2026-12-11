import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  OrganizationManagement,
  type HeadCandidateOption,
} from "@/components/admin/organization-management";
import { requireAdminPageAccess } from "@/lib/server/auth";
import { listEmployees } from "@/lib/server/employees";
import { logServerError } from "@/lib/server/logging";
import {
  listDepartments,
  listDesignations,
  type DepartmentRecord,
  type DesignationRecord,
} from "@/lib/server/org";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Organization",
  description: "Manage departments, department heads, and designations.",
};

export const dynamic = "force-dynamic";

export default async function AdminOrganizationPage() {
  const user = await requireAdminPageAccess();
  if (!isSupabaseConfigured() || !user) {
    redirect("/admin");
  }

  let departments: DepartmentRecord[] = [];
  let designations: DesignationRecord[] = [];
  let headCandidates: HeadCandidateOption[] = [];
  let loadError: string | null = null;

  try {
    const [deptRows, desigRows, employeeResult] = await Promise.all([
      listDepartments({ activeOnly: false }),
      listDesignations({ activeOnly: false }),
      listEmployees({ limit: 100, offset: 0, includeArchived: false }),
    ]);

    departments = deptRows;
    designations = desigRows;
    headCandidates = employeeResult.employees
      .filter((emp) => emp.employmentStatus !== "archived")
      .map((emp) => ({
        id: emp.id,
        name: `${emp.firstName} ${emp.lastName}`.trim() || emp.email,
        email: emp.email,
        designation: emp.designation ?? "",
      }));
  } catch (error) {
    logServerError("admin.organizationPage.load", error);
    loadError =
      "Could not load departments and designations from the database.";
  }

  return (
    <OrganizationManagement
      initialDepartments={departments}
      initialDesignations={designations}
      headCandidates={headCandidates}
      initialLoadError={loadError}
    />
  );
}
