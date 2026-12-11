import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { checkOutEmployee } from "@/lib/server/attendance";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { attendanceCheckOutSchema } from "@/lib/validation/attendance";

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

    const input = attendanceCheckOutSchema.parse(rawBody);
    const session = await checkOutEmployee(auth.profile.id, input);

    return NextResponse.json({ session });
  } catch (error) {
    return handleRouteError(error);
  }
}
