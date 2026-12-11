import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createSupabaseAdminClientMock,
  recordAuditLogMock,
  requireAdminMock,
} = vi.hoisted(() => ({
  createSupabaseAdminClientMock: vi.fn(),
  recordAuditLogMock: vi.fn().mockResolvedValue(undefined),
  requireAdminMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: createSupabaseAdminClientMock,
}));
vi.mock("@/lib/server/audit", () => ({
  recordAuditLog: recordAuditLogMock,
}));
vi.mock("@/lib/server/auth", () => ({
  requireAdmin: requireAdminMock,
}));

import { ApiError } from "@/lib/server/api";
import {
  archiveEmployee,
  reactivateEmployee,
  resolveRestoredAccountStatus,
  updateEmployee,
} from "@/lib/server/employees";
import { GET as listEmployeesRoute } from "@/app/api/employees/route";
import {
  GET as getEmployeeRoute,
  PATCH as patchEmployeeRoute,
} from "@/app/api/employees/[id]/route";
import { POST as archiveEmployeeRoute } from "@/app/api/employees/[id]/archive/route";

const ADMIN_PROFILE_ID = "11111111-1111-4111-8111-111111111111";
const ADMIN_AUTH_ID = "22222222-2222-4222-8222-222222222222";
const TARGET_PROFILE_ID = "33333333-3333-4333-8333-333333333333";
const TARGET_AUTH_ID = "44444444-4444-4444-8444-444444444444";
const DEPT_ID = "55555555-5555-4555-8555-555555555555";

function makeProfileRow(overrides: Record<string, unknown> = {}) {
  return {
    id: TARGET_PROFILE_ID,
    auth_user_id: TARGET_AUTH_ID,
    first_name: "dan",
    last_name: "dan",
    email: "dan@acme.com",
    employee_id: "EMP002",
    role: "employee",
    department: "Operations",
    department_id: DEPT_ID,
    designation: "Coordinator",
    designation_id: null,
    manager_id: null,
    phone: "+91 90000 00000",
    joining_date: "2026-01-10",
    employment_type: "full-time",
    employment_status: "active",
    account_status: "active",
    work_mode: "hybrid",
    location: "Mumbai",
    bio: "",
    avatar_url: "",
    onboarding_id: null,
    archived_at: null,
    created_at: "2026-01-10T00:00:00.000Z",
    updated_at: "2026-01-10T00:00:00.000Z",
    ...overrides,
  };
}

function mockProfileGetAndUpdate(
  existingRow: Record<string, unknown>,
  updatedRowOverride?: Record<string, unknown>,
) {
  const capturedUpdates: Array<Record<string, unknown>> = [];

  const fromMock = vi.fn().mockImplementation((table: string) => {
    if (table !== "profiles") {
      throw new Error(`Unexpected table: ${table}`);
    }
    return {
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi
            .fn()
            .mockResolvedValue({ data: existingRow, error: null }),
        }),
        ilike: vi.fn().mockReturnValue({
          neq: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({
              maybeSingle: vi
                .fn()
                .mockResolvedValue({ data: null, error: null }),
            }),
          }),
        }),
      }),
      update: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
        capturedUpdates.push(payload);
        const merged = {
          ...existingRow,
          ...payload,
          ...(updatedRowOverride ?? {}),
        };
        return {
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: merged, error: null }),
            }),
          }),
        };
      }),
    };
  });

  createSupabaseAdminClientMock.mockReturnValue({ from: fromMock });
  return { capturedUpdates, fromMock };
}

describe("Priority 4 — Admin Employee Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks admin self-demotion, self-disable, and self-archive in updateEmployee & archiveEmployee", async () => {
    const adminRow = makeProfileRow({
      id: ADMIN_PROFILE_ID,
      auth_user_id: ADMIN_AUTH_ID,
      role: "admin",
      email: "admin@acme.com",
    });
    const { capturedUpdates } = mockProfileGetAndUpdate(adminRow);

    await expect(
      updateEmployee(ADMIN_PROFILE_ID, { role: "employee" }, ADMIN_AUTH_ID),
    ).rejects.toMatchObject({ status: 409 });

    await expect(
      updateEmployee(
        ADMIN_PROFILE_ID,
        { accountStatus: "disabled" },
        ADMIN_AUTH_ID,
      ),
    ).rejects.toMatchObject({ status: 409 });

    await expect(
      updateEmployee(
        ADMIN_PROFILE_ID,
        { employmentStatus: "archived" },
        ADMIN_AUTH_ID,
      ),
    ).rejects.toMatchObject({ status: 409 });

    await expect(
      archiveEmployee(ADMIN_PROFILE_ID, ADMIN_AUTH_ID),
    ).rejects.toMatchObject({ status: 409 });

    expect(capturedUpdates).toHaveLength(0);
  });

  it("prevents email changes on profiles linked to Supabase Auth while allowing unlinked email edits", async () => {
    const linkedRow = makeProfileRow({
      auth_user_id: TARGET_AUTH_ID,
      email: "dan@acme.com",
    });
    const { capturedUpdates: linkedUpdates } = mockProfileGetAndUpdate(linkedRow);

    await expect(
      updateEmployee(
        TARGET_PROFILE_ID,
        { email: "new-dan@acme.com" },
        ADMIN_AUTH_ID,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(linkedUpdates).toHaveLength(0);

    // Unchanged email on linked account is allowed (no-op)
    const unchanged = await updateEmployee(
      TARGET_PROFILE_ID,
      { email: "dan@acme.com", location: "Chennai" },
      ADMIN_AUTH_ID,
    );
    expect(unchanged.location).toBe("Chennai");
    expect(linkedUpdates[0]).not.toHaveProperty("email");

    // Unlinked account email can be updated
    const unlinkedRow = makeProfileRow({
      auth_user_id: null,
      account_status: "pending",
      email: "draft@acme.com",
    });
    const { capturedUpdates: unlinkedUpdates } =
      mockProfileGetAndUpdate(unlinkedRow);

    const updated = await updateEmployee(
      TARGET_PROFILE_ID,
      { email: "corrected@acme.com" },
      ADMIN_AUTH_ID,
    );
    expect(updated.email).toBe("corrected@acme.com");
    expect(unlinkedUpdates[0]).toMatchObject({ email: "corrected@acme.com" });
  });

  it("safely archives and reactivates employees with correct account_status restoration", async () => {
    expect(resolveRestoredAccountStatus({ authUserId: TARGET_AUTH_ID })).toBe(
      "active",
    );
    expect(resolveRestoredAccountStatus({ authUserId: null })).toBe("pending");

    // Archive employee -> sets archived_at & disabled account
    const activeRow = makeProfileRow();
    const { capturedUpdates: archiveUpdates } =
      mockProfileGetAndUpdate(activeRow);

    const archived = await archiveEmployee(TARGET_PROFILE_ID, ADMIN_AUTH_ID);
    expect(archived.employmentStatus).toBe("archived");
    expect(archived.accountStatus).toBe("disabled");
    expect(archiveUpdates[0]).toMatchObject({
      employment_status: "archived",
      account_status: "disabled",
    });
    expect(typeof archiveUpdates[0].archived_at).toBe("string");

    // Reactivate linked archived employee -> restores active account & clears archived_at
    const archivedLinked = makeProfileRow({
      auth_user_id: TARGET_AUTH_ID,
      employment_status: "archived",
      account_status: "disabled",
      archived_at: "2026-06-01T00:00:00.000Z",
    });
    const { capturedUpdates: reactivateLinkedUpdates } =
      mockProfileGetAndUpdate(archivedLinked);

    const reactivatedLinked = await reactivateEmployee(
      TARGET_PROFILE_ID,
      ADMIN_AUTH_ID,
    );
    expect(reactivatedLinked.employmentStatus).toBe("active");
    expect(reactivatedLinked.accountStatus).toBe("active");
    expect(reactivateLinkedUpdates[0]).toMatchObject({
      employment_status: "active",
      account_status: "active",
      archived_at: null,
    });

    // Reactivate unlinked archived employee via PATCH -> restores pending (never active)
    const archivedUnlinked = makeProfileRow({
      auth_user_id: null,
      employment_status: "archived",
      account_status: "disabled",
      archived_at: "2026-06-01T00:00:00.000Z",
    });
    const { capturedUpdates: reactivateUnlinkedUpdates } =
      mockProfileGetAndUpdate(archivedUnlinked);

    const reactivatedUnlinked = await updateEmployee(
      TARGET_PROFILE_ID,
      { employmentStatus: "active" },
      ADMIN_AUTH_ID,
    );
    expect(reactivatedUnlinked.employmentStatus).toBe("active");
    expect(reactivatedUnlinked.accountStatus).toBe("pending");
    expect(reactivateUnlinkedUpdates[0]).toMatchObject({
      employment_status: "active",
      account_status: "pending",
      archived_at: null,
    });

    // Explicitly forcing accountStatus: "active" on unlinked profile is rejected
    await expect(
      updateEmployee(
        TARGET_PROFILE_ID,
        { accountStatus: "active" },
        ADMIN_AUTH_ID,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("enforces admin RBAC across GET/PATCH/archive employee API routes", async () => {
    requireAdminMock.mockRejectedValue(new ApiError(403, "Admin access required."));

    const listRes = await listEmployeesRoute(
      new Request("http://localhost:3000/api/employees"),
    );
    expect(listRes.status).toBe(403);

    const getRes = await getEmployeeRoute(
      new Request(`http://localhost:3000/api/employees/${TARGET_PROFILE_ID}`),
      { params: Promise.resolve({ id: TARGET_PROFILE_ID }) },
    );
    expect(getRes.status).toBe(403);

    const patchRes = await patchEmployeeRoute(
      new Request(`http://localhost:3000/api/employees/${TARGET_PROFILE_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: "Delhi" }),
      }),
      { params: Promise.resolve({ id: TARGET_PROFILE_ID }) },
    );
    expect(patchRes.status).toBe(403);

    const archiveRes = await archiveEmployeeRoute(
      new Request(
        `http://localhost:3000/api/employees/${TARGET_PROFILE_ID}/archive`,
        { method: "POST" },
      ),
      { params: Promise.resolve({ id: TARGET_PROFILE_ID }) },
    );
    expect(archiveRes.status).toBe(403);
  });

  it("passes server-side filters (q, departmentId, status, accountStatus, includeArchived, limit, offset) in GET /api/employees", async () => {
    requireAdminMock.mockResolvedValue({
      user: { id: ADMIN_AUTH_ID },
      role: "admin",
      profile: { id: ADMIN_PROFILE_ID, role: "admin" },
    });

    const eqCalls: Array<[string, unknown]> = [];
    const rangeCalls: Array<[number, number]> = [];
    const queryChain = {
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockImplementation((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return queryChain;
      }),
      neq: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      range: vi.fn().mockImplementation((from: number, to: number) => {
        rangeCalls.push([from, to]);
        return Promise.resolve({
          data: [makeProfileRow()],
          error: null,
          count: 1,
        });
      }),
    };

    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue(queryChain),
      }),
    });

    const res = await listEmployeesRoute(
      new Request(
        `http://localhost:3000/api/employees?q=dan&departmentId=${DEPT_ID}&status=active&accountStatus=active&includeArchived=true&limit=20&offset=20`,
      ),
    );

    expect(res.status).toBe(200);
    expect(eqCalls).toContainEqual(["employment_status", "active"]);
    expect(eqCalls).toContainEqual(["account_status", "active"]);
    expect(eqCalls).toContainEqual(["department_id", DEPT_ID]);
    expect(rangeCalls).toEqual([[20, 39]]);
  });
});
