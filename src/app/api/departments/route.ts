import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { departmentSchema } from "@/lib/validation/employee";
import { createDepartment, listDepartments } from "@/lib/server/org";

export async function GET() {
  try { await requireAdmin(); return NextResponse.json({ departments: await listDepartments() }); }
  catch (error) { return handleRouteError(error); }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();
    const input = departmentSchema.parse(await request.json());
    const department = await createDepartment(input, user.id);
    return NextResponse.json({ department }, { status: 201 });
  } catch (error) { return handleRouteError(error); }
}
