import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { updateAdminLeaveRequest } from "@/lib/server/leave";
import {
  adminUpdateLeaveRequestSchema,
  leaveUuidParamSchema,
} from "@/lib/validation/leave";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();

    const { id } = await params;
    const requestId = leaveUuidParamSchema.parse(id);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ApiError(400, "Invalid JSON payload.");
    }

    const input = adminUpdateLeaveRequestSchema.parse(rawBody);
    const updated = await updateAdminLeaveRequest(requestId, input);
    return NextResponse.json({ request: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
