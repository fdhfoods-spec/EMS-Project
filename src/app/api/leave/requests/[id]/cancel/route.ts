import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { cancelMyLeaveRequest } from "@/lib/server/leave";
import {
  cancelLeaveRequestSchema,
  leaveUuidParamSchema,
} from "@/lib/validation/leave";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    const { id } = await params;
    const requestId = leaveUuidParamSchema.parse(id);

    const text = await request.text();
    if (text.trim()) {
      let rawBody: unknown;
      try {
        rawBody = JSON.parse(text);
      } catch {
        throw new ApiError(400, "Invalid JSON payload.");
      }
      cancelLeaveRequestSchema.parse(rawBody);
    }

    const updated = await cancelMyLeaveRequest(auth.profile.id, requestId);
    return NextResponse.json({ request: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
