import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import {
  createOnboardingRecord,
  listOnboardingRecords,
} from "@/lib/server/onboarding-service";
import { onboardingDraftSaveSchema } from "@/lib/validation/onboarding";

export async function GET() {
  try {
    await requireAdmin();
    const onboardings = await listOnboardingRecords();
    return NextResponse.json({ onboardings });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();
    const input = onboardingDraftSaveSchema.parse(await request.json());
    const onboarding = await createOnboardingRecord(input, user.id);
    return NextResponse.json({ onboarding }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
