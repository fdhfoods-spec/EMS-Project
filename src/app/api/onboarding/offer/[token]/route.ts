import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { getPublicOfferByToken } from "@/lib/server/onboarding-service";
import { consumeRateLimit, getClientIp } from "@/lib/server/rate-limit";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const ip = getClientIp(request);
    const limit = await consumeRateLimit({
      key: `offer:get:${ip}`,
      limit: 30,
      windowSeconds: 300,
    });

    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        {
          status: 429,
          headers: limit.resetAt ? { "Retry-After": "300" } : undefined,
        },
      );
    }

    const onboarding = await getPublicOfferByToken(token);
    if (!onboarding) {
      return NextResponse.json(
        { error: "This offer link is not active." },
        { status: 404 },
      );
    }

    return NextResponse.json({ onboarding });
  } catch (error) {
    return handleRouteError(error);
  }
}
