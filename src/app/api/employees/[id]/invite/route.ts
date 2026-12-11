import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { getEmployeeById } from "@/lib/server/employees";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/lib/server/audit";
import { logServerError } from "@/lib/server/logging";
import { resolveInviteRedirect } from "@/lib/server/request";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const redirectTo = resolveInviteRedirect(request, typeof body.redirectTo === "string" ? body.redirectTo : undefined);
    const employee = await getEmployeeById(id);
    if (employee.employmentStatus === "archived") throw new Error("Archived employee cannot be invited.");

    const admin = createSupabaseAdminClient();
    const redirect = redirectTo.toString();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(employee.email, {
      redirectTo: redirect,
      data: { first_name: employee.firstName, last_name: employee.lastName, employee_profile_id: employee.id },
    });
    if (error || !data.user?.id) {
      logServerError("employee.invite", error);
      return NextResponse.json({ error: "Could not send invitation." }, { status: 502 });
    }

    // Link invited auth user to existing profile when profile has no auth user id yet.
    // profiles.id is the auth user id in this schema; if this profile row is not auth-linked,
    // keep existing row and store linkage through onboarding/auth metadata for now.
    await recordAuditLog({ actorId: user.id, actorRole: "admin", action: "employee.invited", targetType: "profile", targetId: id, metadata: { status: "sent" } });
    return NextResponse.json({ ok: true });
  } catch (error) { return handleRouteError(error); }
}
