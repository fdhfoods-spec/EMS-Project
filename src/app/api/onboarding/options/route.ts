import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { listOnboardingOptions } from "@/lib/server/onboarding-service";

export async function GET() {
  try {
    await requireAdmin();
    const options = await listOnboardingOptions();
    return NextResponse.json(options);
  } catch (error) {
    return handleRouteError(error);
  }
}
