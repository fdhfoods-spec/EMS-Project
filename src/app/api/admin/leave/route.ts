import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { listAdminLeaveRequests } from "@/lib/server/leave";
import { adminLeaveQuerySchema } from "@/lib/validation/leave";

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const url = new URL(request.url);
    const query = adminLeaveQuerySchema.parse({
      status: url.searchParams.get("status") ?? undefined,
      year: url.searchParams.get("year") ?? undefined,
      profileId: url.searchParams.get("profileId") ?? undefined,
      leaveTypeId: url.searchParams.get("leaveTypeId") ?? undefined,
      department: url.searchParams.get("department") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    const data = await listAdminLeaveRequests(query);
    return NextResponse.json(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
