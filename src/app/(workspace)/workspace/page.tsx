import type { Metadata } from "next";

import { requireWorkspacePageAccess } from "@/lib/server/auth";
import { resolveWorkspaceIdentity } from "@/lib/workspace-identity";
import { GreetingHeader } from "@/components/workspace/greeting-header";
import { AttendanceHero } from "@/components/workspace/attendance-hero";
import { ExperienceCards } from "@/components/workspace/experience-cards";
import { WeeklyChallengeCard } from "@/components/workspace/weekly-challenge-card";
import { AnnouncementsCard } from "@/components/workspace/announcements-card";
import { ActivityTimeline } from "@/components/workspace/activity-timeline";
import { TeamMomentCard } from "@/components/workspace/team-moment-card";

export const metadata: Metadata = {
  title: "My Workspace",
  description:
    "Your personalized home for attendance, achievements, team moments, and everything happening at work.",
};

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const auth = await requireWorkspacePageAccess();
  const identity = resolveWorkspaceIdentity(auth?.profile);

  return (
    <div className="space-y-5 sm:space-y-6">
      <GreetingHeader identity={identity} />
      <AttendanceHero identity={identity} />
      <ExperienceCards />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:gap-5">
        <div className="space-y-4 xl:space-y-5">
          <WeeklyChallengeCard />
          <AnnouncementsCard />
        </div>
        <div className="space-y-4 xl:space-y-5">
          <ActivityTimeline />
          <TeamMomentCard />
        </div>
      </div>
    </div>
  );
}
