import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { EmployeeLeaveExperience } from "@/components/leave/employee-leave-experience";
import { requireWorkspacePageAccess } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Leave",
  description: "View your leave balances, submit requests, and track approvals.",
};

export const dynamic = "force-dynamic";

export default async function LeavePage() {
  await requireWorkspacePageAccess();

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Time off"
        title="Leave"
        description="Review your leave balances, submit full-day or half-day requests, and track approval status."
      />

      <EmployeeLeaveExperience />
    </div>
  );
}
