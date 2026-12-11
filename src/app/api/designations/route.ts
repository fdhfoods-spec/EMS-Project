import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { designationSchema } from "@/lib/validation/employee";
import { createDesignation, listDesignations } from "@/lib/server/org";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const departmentId = url.searchParams.get("departmentId") ?? undefined;
    const activeOnly = url.searchParams.get("activeOnly") === "true";
    const designations = await listDesignations({ departmentId, activeOnly });
    return NextResponse.json({ designations });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();
    const input = designationSchema.parse(await request.json());
    const designation = await createDesignation(input, user.id);
    return NextResponse.json({ designation }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
