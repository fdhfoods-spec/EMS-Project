import type { Metadata } from "next";
import { Compass } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { IdeasBoard } from "@/components/ideas/ideas-board";

export const metadata: Metadata = {
  title: "Innovation Hub",
  description: "Share ideas, gather momentum, and build what is next.",
};

export default function InnovationHubPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Build what's next"
        title="Innovation Hub"
        description="Every great product starts as a small idea. Share yours, rally the team, and turn it into something real."
        actions={
          <ActionButton
            variant="outline"
            size="sm"
            message="Innovation playbook"
            description="Guidelines for experiments and idea-to-ship flow are coming soon."
          >
            <Compass className="size-4" />
            How it works
          </ActionButton>
        }
      />
      <IdeasBoard />
    </div>
  );
}
