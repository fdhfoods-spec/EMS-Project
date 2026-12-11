import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import {
  getMyOnboardingState,
  updateMyOnboardingDetails,
} from "@/lib/server/onboarding-service";
import { consumeRateLimit, getClientIp } from "@/lib/server/rate-limit";
import { employeeOnboardingSelfUpdateSchema } from "@/lib/validation/onboarding";

export async function GET() {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(401, "Sign in to continue.");
    }
    const state = await getMyOnboardingState(auth.profile.id, auth.user.id);
    return NextResponse.json(state);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(401, "Sign in to continue.");
    }
    await consumeRateLimit({
      key: `onboarding-self:${auth.user.id}:${getClientIp(request)}`,
      limit: 20,
      windowSeconds: 60,
    });
    const input = employeeOnboardingSelfUpdateSchema.parse(
      await request.json(),
    );
    const state = await updateMyOnboardingDetails(
      auth.profile.id,
      auth.user.id,
      auth.profile.role,
      input,
    );
    return NextResponse.json(state);
  } catch (error) {
    return handleRouteError(error);
  }
}
