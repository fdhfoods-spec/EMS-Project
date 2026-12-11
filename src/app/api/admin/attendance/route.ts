import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { listAdminAttendance } from "@/lib/server/attendance";
import { requireAdmin } from "@/lib/server/auth";
import { adminAttendanceQuerySchema } from "@/lib/validation/attendance";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const params = adminAttendanceQuerySchema.parse({
      date: url.searchParams.get("date") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    const data = await listAdminAttendance(params);
    return NextResponse.json(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
