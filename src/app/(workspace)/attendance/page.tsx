import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { AttendanceHero } from "@/components/workspace/attendance-hero";
import { AttendanceOverviewPanel } from "@/components/attendance/attendance-overview-panel";
import { requireWorkspacePageAccess } from "@/lib/server/auth";
import { resolveWorkspaceIdentity } from "@/lib/workspace-identity";

export const metadata: Metadata = {
  title: "Attendance",
  description: "Your real check-ins, hours, and attendance history.",
};

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const auth = await requireWorkspacePageAccess();
  const identity = resolveWorkspaceIdentity(auth?.profile);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Time & presence"
        title="Attendance"
        description="Record web check-ins and review your real shift history."
      />

      <AttendanceHero identity={identity} />
      <AttendanceOverviewPanel />
    </div>
  );
}
