import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { departmentUpdateSchema } from "@/lib/validation/employee";
import { getDepartmentById, updateDepartment } from "@/lib/server/org";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const department = await getDepartmentById(id);
    return NextResponse.json({ department });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const input = departmentUpdateSchema.parse(await request.json());
    const department = await updateDepartment(id, input, user.id);
    return NextResponse.json({ department });
  } catch (error) {
    return handleRouteError(error);
  }
}
