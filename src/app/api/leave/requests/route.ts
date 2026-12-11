import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { createMyLeaveRequest } from "@/lib/server/leave";
import { createLeaveRequestSchema } from "@/lib/validation/leave";

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ApiError(400, "Invalid JSON payload.");
    }

    const input = createLeaveRequestSchema.parse(rawBody);
    const created = await createMyLeaveRequest(auth.profile.id, input);

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
