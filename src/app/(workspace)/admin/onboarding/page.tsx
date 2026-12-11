import type { Metadata } from "next";

import { OnboardingDashboard } from "@/components/onboarding/onboarding-dashboard";
import { requireAdminPageAccess } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Onboarding center",
  description:
    "Manage every new hire journey from offer letter to Orbit account activation.",
};

export default async function OnboardingPage() {
  await requireAdminPageAccess();
  return <OnboardingDashboard />;
}
