import { OnboardingPreviewClient } from "@/components/onboarding/onboarding-preview-client";
import { requireAdminPageAccess } from "@/lib/server/auth";

export default async function OnboardingPreviewPage() {
  await requireAdminPageAccess();
  return <OnboardingPreviewClient />;
}
