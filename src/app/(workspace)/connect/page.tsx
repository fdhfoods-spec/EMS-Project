import type { Metadata } from "next";
import { Heart, Megaphone, Sparkles } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { AnnouncementFeed } from "@/components/connect/announcement-feed";
import { TeamMomentCard } from "@/components/workspace/team-moment-card";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { appreciations } from "@/lib/mock-data/appreciations";
import { getEmployeeById } from "@/lib/mock-data/employees";
import { formatRelativeTime } from "@/lib/utils";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

export const metadata: Metadata = {
  title: "Connect",
  description: "Announcements, appreciation, and team culture in one place.",
};

export default function ConnectPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Culture & comms"
        title="Connect"
        description="Stay in the loop, celebrate people, and keep the culture moving."
        actions={
          <ActionButton
            variant="gradient"
            size="sm"
            message="Announcement composer is coming soon"
            description="Admin publishing with email and WhatsApp delivery lands next."
          >
            <Megaphone className="size-4" />
            New announcement
          </ActionButton>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:gap-5">
        <AnnouncementFeed />

        <aside className="space-y-4 xl:space-y-5">
          <TeamMomentCard />

          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                  <Heart className="size-4 text-danger" />
                  Wall of appreciation
                </h2>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Gratitude, out loud
                </p>
              </div>
              <Badge variant="secondary" size="sm">
                24 this week
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-2">
              {appreciations.map((appreciation) => {
                const from = getEmployeeById(appreciation.fromEmployeeId);
                const to = getEmployeeById(appreciation.toEmployeeId);
                return (
                  <div
                    key={appreciation.id}
                    className="rounded-2xl border border-border/60 bg-secondary/25 p-3 transition-colors hover:bg-secondary/45"
                  >
                    <div className="flex items-center gap-2">
                      {from ? (
                        <EmployeeAvatar
                          name={`${from.firstName} ${from.lastName}`}
                          size="xs"
                        />
                      ) : null}
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {from?.firstName ?? "Someone"} → {to?.firstName ?? "a teammate"}
                      </span>
                      <span className="ml-auto text-base leading-none">
                        {appreciation.emoji}
                      </span>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-foreground/80">
                      “{appreciation.message}”
                    </p>
                    <p className="mt-1.5 text-[9.5px] font-medium text-muted-foreground/60">
                      {formatRelativeTime(appreciation.createdAt)}
                    </p>
                  </div>
                );
              })}
              <ActionButton
                variant="outline"
                size="sm"
                className="w-full text-[11px]"
                message="Appreciation composer is coming soon"
                description="Send meaningful recognition with points and emoji in phase 2."
              >
                <Sparkles className="size-3.5 text-warning" />
                Send appreciation
              </ActionButton>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
