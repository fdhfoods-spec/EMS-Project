import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { getMyAttendance } from "@/lib/server/attendance";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { attendanceMeQuerySchema } from "@/lib/validation/attendance";

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    const url = new URL(request.url);
    const params = attendanceMeQuerySchema.parse({
      days: url.searchParams.get("days") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const data = await getMyAttendance(
      auth.profile.id,
      auth.profile.workMode,
      params,
    );
    return NextResponse.json(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
