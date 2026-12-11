import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import {
  employeeCreateSchema,
  employeeListQuerySchema,
} from "@/lib/validation/employee";
import { createEmployee, listEmployees } from "@/lib/server/employees";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const params = employeeListQuerySchema.parse({
      q: url.searchParams.get("q") ?? undefined,
      departmentId: url.searchParams.get("departmentId") ?? undefined,
      designationId: url.searchParams.get("designationId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      accountStatus: url.searchParams.get("accountStatus") ?? undefined,
      includeArchived: url.searchParams.get("includeArchived") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });
    const result = await listEmployees(params);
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
