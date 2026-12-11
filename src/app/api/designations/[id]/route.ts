import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { designationUpdateSchema } from "@/lib/validation/employee";
import { getDesignationById, updateDesignation } from "@/lib/server/org";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const designation = await getDesignationById(id);
    return NextResponse.json({ designation });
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
    const input = designationUpdateSchema.parse(await request.json());
    const designation = await updateDesignation(id, input, user.id);
    return NextResponse.json({ designation });
  } catch (error) {
    return handleRouteError(error);
  }
}
