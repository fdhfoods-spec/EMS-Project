import type { Metadata } from "next";

import { requireWorkspacePageAccess } from "@/lib/server/auth";
import { EmployeeOnboardingExperience } from "@/components/onboarding/employee-onboarding-experience";

export const metadata: Metadata = {
  title: "My Onboarding · Orbit",
  description:
    "View your onboarding checklist, complete your personal details, and track remaining steps.",
};

export const dynamic = "force-dynamic";

export default async function EmployeeOnboardingPage() {
  await requireWorkspacePageAccess();
  return <EmployeeOnboardingExperience />;
}
