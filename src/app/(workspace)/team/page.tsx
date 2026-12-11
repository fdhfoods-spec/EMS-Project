import type { Metadata } from "next";
import { Cake, Layers, UserPlus, Users, Wifi } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ActionButton } from "@/components/shared/action-button";
import { TeamDirectory } from "@/components/team/team-directory";
import { employees } from "@/lib/mock-data/employees";
import { teamMoments } from "@/lib/mock-data/team-moments";

export const metadata: Metadata = {
  title: "Team",
  description: "Meet the people behind Orbit.",
};

export default function TeamPage() {
  const online = employees.filter((employee) => employee.status === "online").length;
  const departments = new Set(employees.map((employee) => employee.department)).size;
  const celebrations = teamMoments.filter(
    (moment) => moment.type === "birthday" || moment.type === "anniversary",
  ).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="People"
        title="The team"
        description="Ten brilliant humans, five departments, one shared orbit. Find a teammate and say hello."
        actions={
          <ActionButton
            variant="gradient"
            size="sm"
            message="Invites are coming soon"
            description="Supabase Auth will power teammate invitations in phase 2."
          >
            <UserPlus className="size-4" />
            Invite teammate
          </ActionButton>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Users className="size-4" />}
          label="Team size"
          value={employees.length}
          description="Across 5 departments"
        />
        <StatCard
          icon={<Wifi className="size-4" />}
          label="Online now"
          value={`${online} of ${employees.length}`}
          description="People around right now"
          tone="success"
        />
        <StatCard
          icon={<Layers className="size-4" />}
          label="Departments"
          value={departments}
          description="Engineering to People Ops"
          tone="info"
        />
        <StatCard
          icon={<Cake className="size-4" />}
          label="Celebrations"
          value={celebrations}
          description="Moments coming this week"
          tone="warning"
        />
      </div>

      <TeamDirectory />
    </div>
  );
}
