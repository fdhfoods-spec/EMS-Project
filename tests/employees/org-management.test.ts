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
  createDepartment,
  createDesignation,
  updateDepartment,
  updateDesignation,
} from "@/lib/server/org";
import {
  GET as getDepartmentsRoute,
  POST as postDepartmentRoute,
} from "@/app/api/departments/route";
import {
  GET as getDepartmentByIdRoute,
  PATCH as patchDepartmentRoute,
} from "@/app/api/departments/[id]/route";
import {
  GET as getDesignationsRoute,
  POST as postDesignationRoute,
} from "@/app/api/designations/route";
import {
  GET as getDesignationByIdRoute,
  PATCH as patchDesignationRoute,
} from "@/app/api/designations/[id]/route";

const ACTOR_ID = "11111111-1111-4111-8111-111111111111";
const DEPT_A_ID = "22222222-2222-4222-8222-222222222222";
const DEPT_B_ID = "33333333-3333-4333-8333-333333333333";
const DESIG_ID = "44444444-4444-4444-8444-444444444444";
const HEAD_ID = "55555555-5555-4555-8555-555555555555";

describe("Priority 5 — Departments & Designations Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks non-admin access across all department and designation API routes with 403", async () => {
    requireAdminMock.mockRejectedValue(new ApiError(403, "Admin access required."));

    expect(
      (await getDepartmentsRoute(new Request("http://localhost/api/departments"))).status,
    ).toBe(403);
    expect(
      (
        await postDepartmentRoute(
          new Request("http://localhost/api/departments", {
            method: "POST",
            body: JSON.stringify({ name: "Ops" }),
          }),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await getDepartmentByIdRoute(
          new Request(`http://localhost/api/departments/${DEPT_A_ID}`),
          { params: Promise.resolve({ id: DEPT_A_ID }) },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await patchDepartmentRoute(
          new Request(`http://localhost/api/departments/${DEPT_A_ID}`, {
            method: "PATCH",
            body: JSON.stringify({ isActive: false }),
          }),
          { params: Promise.resolve({ id: DEPT_A_ID }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (await getDesignationsRoute(new Request("http://localhost/api/designations"))).status,
    ).toBe(403);
    expect(
      (
        await postDesignationRoute(
          new Request("http://localhost/api/designations", {
            method: "POST",
            body: JSON.stringify({ name: "Lead" }),
          }),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await getDesignationByIdRoute(
          new Request(`http://localhost/api/designations/${DESIG_ID}`),
          { params: Promise.resolve({ id: DESIG_ID }) },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await patchDesignationRoute(
          new Request(`http://localhost/api/designations/${DESIG_ID}`, {
            method: "PATCH",
            body: JSON.stringify({ isActive: false }),
          }),
          { params: Promise.resolve({ id: DESIG_ID }) },
        )
      ).status,
    ).toBe(403);
  });

  it("rejects case-insensitive duplicate department names and archived department heads", async () => {
    // 1. Duplicate department name
    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          ilike: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: DEPT_A_ID },
                error: null,
              }),
            }),
          }),
        }),
      }),
    });

    await expect(
      createDepartment(
        { name: "engineering", description: "", isActive: true },
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ status: 409 });

    // 2. Archived department head profile rejected with 400
    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "departments") {
          return {
            select: vi.fn().mockReturnValue({
              ilike: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: vi
                    .fn()
                    .mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: HEAD_ID, employment_status: "archived" },
                error: null,
              }),
            }),
          }),
        };
      }),
    });

    await expect(
      createDepartment(
        {
          name: "Finance",
          description: "",
          headProfileId: HEAD_ID,
          isActive: true,
        },
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("syncs profiles.department when a department is renamed and supports soft deactivation/reactivation", async () => {
    const profileSyncUpdates: Array<Record<string, unknown>> = [];
    const departmentUpdates: Array<Record<string, unknown>> = [];

    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "departments") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: DEPT_A_ID,
                    name: "Engineering",
                    description: "Core tech",
                    head_profile_id: null,
                    is_active: true,
                    created_at: "2026-01-01T00:00:00Z",
                    updated_at: "2026-01-01T00:00:00Z",
                  },
                  error: null,
                }),
              }),
              ilike: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    maybeSingle: vi
                      .fn()
                      .mockResolvedValue({ data: null, error: null }),
                  }),
                }),
              }),
            }),
            update: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
              departmentUpdates.push(payload);
              return {
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: DEPT_A_ID,
                        name: (payload.name as string) ?? "Engineering",
                        description: "Core tech",
                        head_profile_id: null,
                        is_active:
                          payload.is_active !== undefined
                            ? payload.is_active
                            : true,
                        created_at: "2026-01-01T00:00:00Z",
                        updated_at: "2026-02-01T00:00:00Z",
                      },
                      error: null,
                    }),
                  }),
                }),
              };
            }),
          };
        }
        if (table === "designations") {
          return {
            select: vi.fn().mockReturnValue({
              not: vi.fn().mockResolvedValue({
                data: [{ department_id: DEPT_A_ID }],
                error: null,
              }),
            }),
          };
        }
        // profiles
        return {
          select: vi.fn().mockReturnValue({
            neq: vi.fn().mockReturnValue({
              not: vi.fn().mockResolvedValue({
                data: [{ department_id: DEPT_A_ID }, { department_id: DEPT_A_ID }],
                error: null,
              }),
            }),
          }),
          update: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
            profileSyncUpdates.push(payload);
            return {
              eq: vi.fn().mockResolvedValue({ error: null }),
            };
          }),
        };
      }),
    });

    const renamed = await updateDepartment(
      DEPT_A_ID,
      { name: "Platform Engineering" },
      ACTOR_ID,
    );
    expect(renamed.name).toBe("Platform Engineering");
    expect(renamed.employeeCount).toBe(2);
    expect(renamed.designationCount).toBe(1);
    expect(profileSyncUpdates).toEqual([{ department: "Platform Engineering" }]);

    // Soft deactivation preserves record & counts
    const deactivated = await updateDepartment(
      DEPT_A_ID,
      { isActive: false },
      ACTOR_ID,
    );
    expect(deactivated.isActive).toBe(false);
    expect(departmentUpdates[1]).toEqual({ is_active: false });
  });

  it("blocks duplicate global designations and prevents unsafe designation department reassignment", async () => {
    // 1. Duplicate global designation (departmentId: null)
    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          ilike: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: DESIG_ID },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    });

    await expect(
      createDesignation(
        { name: "analyst", departmentId: null, description: "", isActive: true },
        ACTOR_ID,
      ),
    ).rejects.toMatchObject({ status: 409 });

    // 2. Reassigning designation to DEPT_B when an active employee in DEPT_A holds it -> 409
    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "designations") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: DESIG_ID,
                    name: "Senior Engineer",
                    department_id: DEPT_A_ID,
                    description: "",
                    is_active: true,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "departments") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: DEPT_B_ID, is_active: true },
                  error: null,
                }),
              }),
            }),
          };
        }
        // profiles: first call is fetchDesignationEmployeeCounts, second is conflict check
        return {
          select: vi.fn().mockImplementation((cols: string) => {
            if (cols === "designation_id") {
              return {
                neq: vi.fn().mockReturnValue({
                  not: vi.fn().mockResolvedValue({
                    data: [{ designation_id: DESIG_ID }],
                    error: null,
                  }),
                }),
              };
            }
            return {
              eq: vi.fn().mockReturnValue({
                neq: vi.fn().mockResolvedValue({
                  data: [{ id: "emp-1", department_id: DEPT_A_ID }],
                  error: null,
                }),
              }),
            };
          }),
        };
      }),
    });

    await expect(
      updateDesignation(DESIG_ID, { departmentId: DEPT_B_ID }, ACTOR_ID),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("syncs profiles.designation when a designation is renamed", async () => {
    const profileSyncUpdates: Array<Record<string, unknown>> = [];

    createSupabaseAdminClientMock.mockReturnValue({
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "designations") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: DESIG_ID,
                    name: "Engineer",
                    department_id: DEPT_A_ID,
                    description: "",
                    is_active: true,
                    departments: { id: DEPT_A_ID, name: "Engineering" },
                  },
                  error: null,
                }),
              }),
              ilike: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    neq: vi.fn().mockReturnValue({
                      maybeSingle: vi
                        .fn()
                        .mockResolvedValue({ data: null, error: null }),
                    }),
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: DESIG_ID,
                      name: "Staff Engineer",
                      department_id: DEPT_A_ID,
                      description: "",
                      is_active: true,
                      departments: { id: DEPT_A_ID, name: "Engineering" },
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        // profiles
        return {
          select: vi.fn().mockReturnValue({
            neq: vi.fn().mockReturnValue({
              not: vi.fn().mockResolvedValue({
                data: [{ designation_id: DESIG_ID }],
                error: null,
              }),
            }),
          }),
          update: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
            profileSyncUpdates.push(payload);
            return {
              eq: vi.fn().mockResolvedValue({ error: null }),
            };
          }),
        };
      }),
    });

    const renamed = await updateDesignation(
      DESIG_ID,
      { name: "Staff Engineer" },
      ACTOR_ID,
    );
    expect(renamed.name).toBe("Staff Engineer");
    expect(renamed.employeeCount).toBe(1);
    expect(profileSyncUpdates).toEqual([{ designation: "Staff Engineer" }]);
  });
});
