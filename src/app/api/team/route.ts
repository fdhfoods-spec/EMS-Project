import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import { listTeamDirectory } from "@/lib/server/employees";

export async function GET() {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    const employees = await listTeamDirectory();
    return NextResponse.json({ employees, count: employees.length });
  } catch (error) {
    return handleRouteError(error);
  }
}
