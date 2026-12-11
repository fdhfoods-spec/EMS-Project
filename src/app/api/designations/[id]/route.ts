import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { designationSchema } from "@/lib/validation/employee";
import { updateDesignation } from "@/lib/server/org";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const input = designationSchema.parse(await request.json());
    const designation = await updateDesignation(id, input, user.id);
    return NextResponse.json({ designation });
  } catch (error) { return handleRouteError(error); }
}
