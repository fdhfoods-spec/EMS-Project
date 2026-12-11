import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { employeeUpdateSchema } from "@/lib/validation/employee";
import { getEmployeeById, updateEmployee } from "@/lib/server/employees";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const employee = await getEmployeeById(id);
    return NextResponse.json({ employee });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const input = employeeUpdateSchema.parse(await request.json());
    const employee = await updateEmployee(id, input, user.id);
    return NextResponse.json({ employee });
  } catch (error) {
    return handleRouteError(error);
  }
}
