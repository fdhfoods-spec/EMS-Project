import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { inviteEmployeeAccount } from "@/lib/server/employees";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { resolveInviteRedirect } from "@/lib/server/request";
import { employeeInviteSchema } from "@/lib/validation/employee";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const input = employeeInviteSchema.parse(body);
    const redirectTo = resolveInviteRedirect(request, input.redirectTo);

    const rate = await consumeRateLimit({
      key: `employee-invite:${id}`,
      limit: 3,
      windowSeconds: 900,
    });
    if (!rate.allowed) {
      throw new ApiError(
        429,
        "Too many invitation requests for this employee. Please wait a few minutes before trying again.",
      );
    }

    const result = await inviteEmployeeAccount(id, user.id, redirectTo, {
      resend: input.resend,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
