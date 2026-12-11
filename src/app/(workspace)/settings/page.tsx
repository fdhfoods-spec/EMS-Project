import type { Metadata } from "next";
import { LifeBuoy } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { SettingsExperience } from "@/components/settings/settings-experience";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your profile, appearance, notifications, and security.",
};

export default function SettingsPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Make Orbit feel like yours — profile, appearance, alerts, and security."
        actions={
          <ActionButton
            variant="outline"
            size="sm"
            message="Help center"
            description="Guides and FAQs arrive in the next release."
          >
            <LifeBuoy className="size-4" />
            Help center
          </ActionButton>
        }
      />
      <SettingsExperience />
    </div>
  );
}
