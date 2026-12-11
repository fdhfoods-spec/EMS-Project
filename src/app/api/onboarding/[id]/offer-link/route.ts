import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { generateOfferLink } from "@/lib/server/onboarding-service";
import { getAppUrl } from "@/lib/server/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { user } = await requireAdmin();
    const result = await generateOfferLink(id, user.id, getAppUrl(request));
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
