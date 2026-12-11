import type { Metadata } from "next";

import { OnboardingDetail } from "@/components/onboarding/onboarding-detail";
import { requireAdminPageAccess } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Candidate onboarding",
  description:
    "Track every step of a new hire journey from offer to account activation.",
};

export default async function OnboardingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPageAccess();
  const { id } = await params;
  return <OnboardingDetail id={id} />;
}
