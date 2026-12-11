import type { Metadata } from "next";

import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { requireAdminPageAccess } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Onboard a new teammate",
  description:
    "Create a branded offer letter, preview the candidate experience, and send an offer in minutes.",
};

export default async function NewOnboardingPage() {
  await requireAdminPageAccess();
  return <OnboardingForm />;
}
