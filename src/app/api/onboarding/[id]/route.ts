import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { updateOnboardingRecord } from "@/lib/server/onboarding-service";
import { onboardingDraftSaveSchema } from "@/lib/validation/onboarding";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { user } = await requireAdmin();
    const input = onboardingDraftSaveSchema.parse(await request.json());
    const onboarding = await updateOnboardingRecord(id, input, user.id);
    return NextResponse.json({ onboarding });
  } catch (error) {
    return handleRouteError(error);
  }
}
