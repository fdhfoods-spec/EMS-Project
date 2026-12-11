import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import {
  listAdminLeaveBalances,
  upsertAdminLeaveBalance,
} from "@/lib/server/leave";
import {
  adminLeaveBalancesQuerySchema,
  adminUpsertLeaveBalanceSchema,
} from "@/lib/validation/leave";

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const url = new URL(request.url);
    const query = adminLeaveBalancesQuerySchema.parse({
      year: url.searchParams.get("year") ?? undefined,
      profileId: url.searchParams.get("profileId") ?? undefined,
      leaveTypeId: url.searchParams.get("leaveTypeId") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    const data = await listAdminLeaveBalances(query);
    return NextResponse.json(data);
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

    const input = adminUpsertLeaveBalanceSchema.parse(rawBody);
    const balance = await upsertAdminLeaveBalance(input);
    return NextResponse.json({ balance });
  } catch (error) {
    return handleRouteError(error);
  }
}
