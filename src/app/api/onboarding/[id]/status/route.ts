import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { updateOnboardingStatus } from "@/lib/server/onboarding-service";
import { onboardingStatusUpdateSchema } from "@/lib/validation/onboarding";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { user } = await requireAdmin();
    const input = onboardingStatusUpdateSchema.parse(await request.json());
    const onboarding = await updateOnboardingStatus(id, input.status, user.id);
    return NextResponse.json({ onboarding });
  } catch (error) {
    return handleRouteError(error);
  }
}
