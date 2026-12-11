import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { inviteOnboardingAccount } from "@/lib/server/onboarding-service";
import { getAppUrl, resolveInviteRedirect } from "@/lib/server/request";
import { inviteSchema } from "@/lib/validation/onboarding";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { user } = await requireAdmin();
    const body = await request.json().catch(() => ({}));
    const input = inviteSchema.parse(body);
    const redirectTo = resolveInviteRedirect(request, input.redirectTo);
    const result = await inviteOnboardingAccount(
      id,
      user.id,
      getAppUrl(request),
      redirectTo,
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
