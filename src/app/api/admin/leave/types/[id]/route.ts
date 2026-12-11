import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { updateAdminLeaveType } from "@/lib/server/leave";
import {
  adminUpdateLeaveTypeSchema,
  leaveUuidParamSchema,
} from "@/lib/validation/leave";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();

    const { id } = await params;
    const leaveTypeId = leaveUuidParamSchema.parse(id);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ApiError(400, "Invalid JSON payload.");
    }

    const input = adminUpdateLeaveTypeSchema.parse(rawBody);
    const leaveType = await updateAdminLeaveType(leaveTypeId, input);
    return NextResponse.json({ leaveType });
  } catch (error) {
    return handleRouteError(error);
  }
}
