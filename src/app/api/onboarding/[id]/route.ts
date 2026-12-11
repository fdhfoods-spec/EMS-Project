import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import {
  getOnboardingDetailWithHistory,
  updateOnboardingRecord,
} from "@/lib/server/onboarding-service";
import {
  onboardingDraftSaveSchema,
  onboardingUuidParamSchema,
} from "@/lib/validation/onboarding";

function parseId(raw: string) {
  const parsed = onboardingUuidParamSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, "Invalid onboarding ID.");
  }
  return parsed.data;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    await requireAdmin();
    const detail = await getOnboardingDetailWithHistory(parseId(id));
    return NextResponse.json(detail);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { user } = await requireAdmin();
    const input = onboardingDraftSaveSchema.parse(await request.json());
    const onboarding = await updateOnboardingRecord(
      parseId(id),
      input,
      user.id,
    );
    return NextResponse.json({ onboarding });
  } catch (error) {
    return handleRouteError(error);
  }
}
