import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { sendWelcomeEmail } from "@/lib/server/onboarding-service";
import { getAppUrl } from "@/lib/server/request";
import { welcomeEmailSchema } from "@/lib/validation/onboarding";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { user } = await requireAdmin();
    const input = welcomeEmailSchema.parse(await request.json());
    const result = await sendWelcomeEmail(
      id,
      input,
      user.id,
      getAppUrl(request),
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
