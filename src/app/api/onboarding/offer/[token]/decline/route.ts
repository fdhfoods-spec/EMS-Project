import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { declinePublicOffer } from "@/lib/server/onboarding-service";
import { consumeRateLimit, getClientIp } from "@/lib/server/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const ip = getClientIp(request);
    const limit = await consumeRateLimit({
      key: `offer:decline:${ip}`,
      limit: 10,
      windowSeconds: 600,
    });

    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": "600" } },
      );
    }

    const onboarding = await declinePublicOffer(token);
    return NextResponse.json({ onboarding });
  } catch (error) {
    return handleRouteError(error);
  }
}
