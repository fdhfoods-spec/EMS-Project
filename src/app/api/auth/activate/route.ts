import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedUser } from "@/lib/server/auth";
import { activateAuthenticatedEmployeeAccount } from "@/lib/server/employees";

export async function POST() {
  try {
    const user = await requireAuthenticatedUser();
    const result = await activateAuthenticatedEmployeeAccount(user.id);
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
