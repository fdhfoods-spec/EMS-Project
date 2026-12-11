import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { ChallengesBoard } from "@/components/challenges/challenges-board";

export const metadata: Metadata = {
  title: "Challenges",
  description: "Grow, play, and earn points with your team.",
};

export default function ChallengesPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Grow & play"
        title="Challenges"
        description="Build better habits, celebrate progress, and turn small wins into lasting momentum."
        actions={
          <ActionButton
            variant="gradient"
            size="sm"
            message="Challenge studio is coming soon"
            description="You'll be able to design team challenges in an upcoming phase."
          >
            <Plus className="size-4" />
            Suggest a challenge
          </ActionButton>
        }
      />
      <ChallengesBoard />
    </div>
  );
}
