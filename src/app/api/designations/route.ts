import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { designationSchema } from "@/lib/validation/employee";
import { createDesignation, listDesignations } from "@/lib/server/org";

export async function GET() {
  try { await requireAdmin(); return NextResponse.json({ designations: await listDesignations() }); }
  catch (error) { return handleRouteError(error); }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();
    const input = designationSchema.parse(await request.json());
    const designation = await createDesignation(input, user.id);
    return NextResponse.json({ designation }, { status: 201 });
  } catch (error) { return handleRouteError(error); }
}
