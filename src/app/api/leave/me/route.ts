import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { getMyLeaveData } from "@/lib/server/leave";
import { leaveMeQuerySchema } from "@/lib/validation/leave";

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    const url = new URL(request.url);
    const query = leaveMeQuerySchema.parse({
      year: url.searchParams.get("year") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const data = await getMyLeaveData(auth.profile.id, query);
    return NextResponse.json(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
