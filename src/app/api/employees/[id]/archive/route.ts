import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { archiveEmployee } from "@/lib/server/employees";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const employee = await archiveEmployee(id, user.id);
    return NextResponse.json({ employee });
  } catch (error) { return handleRouteError(error); }
}
