import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { employeeCreateSchema } from "@/lib/validation/employee";
import { createEmployee, listEmployees } from "@/lib/server/employees";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const result = await listEmployees({
      q: url.searchParams.get("q") ?? undefined,
      departmentId: url.searchParams.get("departmentId") ?? undefined,
      designationId: url.searchParams.get("designationId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      limit: Number(url.searchParams.get("limit") ?? 25),
      offset: Number(url.searchParams.get("offset") ?? 0),
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();
    const input = employeeCreateSchema.parse(await request.json());
    const employee = await createEmployee(input, user.id);
    return NextResponse.json({ employee }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
