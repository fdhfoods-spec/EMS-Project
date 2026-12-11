import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { departmentSchema } from "@/lib/validation/employee";
import { updateDepartment } from "@/lib/server/org";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const input = departmentSchema.parse(await request.json());
    const department = await updateDepartment(id, input, user.id);
    return NextResponse.json({ department });
  } catch (error) { return handleRouteError(error); }
}
