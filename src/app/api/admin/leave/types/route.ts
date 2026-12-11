import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import {
  createAdminLeaveType,
  listAdminLeaveTypes,
} from "@/lib/server/leave";
import {
  adminCreateLeaveTypeSchema,
  adminLeaveTypesQuerySchema,
} from "@/lib/validation/leave";

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const url = new URL(request.url);
    const query = adminLeaveTypesQuerySchema.parse({
      activeOnly: url.searchParams.get("activeOnly") ?? undefined,
    });

    const leaveTypes = await listAdminLeaveTypes(query);
    return NextResponse.json({ leaveTypes });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ApiError(400, "Invalid JSON payload.");
    }

    const input = adminCreateLeaveTypeSchema.parse(rawBody);
    const leaveType = await createAdminLeaveType(input);
    return NextResponse.json({ leaveType }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
