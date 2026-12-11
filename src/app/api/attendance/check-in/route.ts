import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { checkInEmployee } from "@/lib/server/attendance";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { attendanceCheckInSchema } from "@/lib/validation/attendance";

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim()) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        throw new ApiError(400, "Invalid JSON payload.");
      }
    }

    const input = attendanceCheckInSchema.parse(rawBody);
    const session = await checkInEmployee(
      auth.profile.id,
      input,
      auth.profile.workMode,
    );

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
