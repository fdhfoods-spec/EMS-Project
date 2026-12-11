import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";

import { requireWorkspacePageAccess } from "@/lib/server/auth";
import { canInviteTeammate } from "@/lib/team-directory";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { TeamDirectory } from "@/components/team/team-directory";

export const metadata: Metadata = {
  title: "Team",
  description: "Meet the people behind Orbit.",
};

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const auth = await requireWorkspacePageAccess();
  const showInviteAction = canInviteTeammate(auth?.role);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="People"
        title="The team"
        description="Browse your organization's live directory, filter by department, and connect with teammates."
        actions={
          showInviteAction ? (
            <Button asChild variant="gradient" size="sm">
              <Link href="/admin/employee/new">
                <UserPlus className="size-4" />
                Invite teammate
              </Link>
            </Button>
          ) : undefined
        }
      />

      <TeamDirectory />
    </div>
  );
}
