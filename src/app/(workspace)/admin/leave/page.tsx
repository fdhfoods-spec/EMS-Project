import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import {
  AdminLeaveManagement,
  type AdminLeaveDepartmentOption,
  type AdminLeaveEmployeeOption,
} from "@/components/admin/admin-leave-management";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { requireAdminPageAccess } from "@/lib/server/auth";
import { listEmployees } from "@/lib/server/employees";
import { logServerError } from "@/lib/server/logging";
import { listDepartments } from "@/lib/server/org";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Leave Management",
  description:
    "Review employee leave requests, manage leave balances, and configure leave types.",
};

export const dynamic = "force-dynamic";

export default async function AdminLeavePage() {
  const user = await requireAdminPageAccess();
  if (!isSupabaseConfigured() || !user) {
    redirect("/admin");
  }

  let employees: AdminLeaveEmployeeOption[] = [];
  let departments: AdminLeaveDepartmentOption[] = [];

  try {
    const [employeeResult, deptRows] = await Promise.all([
      listEmployees({ limit: 100, offset: 0, includeArchived: false }),
      listDepartments({ activeOnly: false }),
    ]);

    employees = employeeResult.employees
      .filter(
        (emp) =>
          emp.employmentStatus !== "archived" &&
          emp.accountStatus !== "disabled",
      )
      .map((emp) => ({
        id: emp.id,
        employeeId: emp.employeeId ?? null,
        name: `${emp.firstName} ${emp.lastName}`.trim() || emp.email,
        email: emp.email,
        department: emp.department?.trim() || "Unassigned",
      }));

    departments = deptRows.map((dept) => ({
      id: dept.id,
      name: dept.name,
    }));
  } catch (error) {
    logServerError("admin.leavePage.loadOptions", error);
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin · Time off"
        title="Leave management"
        description="Approve or reject employee leave requests, allocate annual balances, and configure leave types."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin">
              <ArrowLeft className="size-4" />
              Back to Admin
            </Link>
          </Button>
        }
      />

      <AdminLeaveManagement employees={employees} departments={departments} />
    </div>
  );
}
