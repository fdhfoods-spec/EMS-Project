import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAuthenticatedProfileMock,
  requireAdminMock,
  createSupabaseServerClientMock,
} = vi.hoisted(() => ({
  requireAuthenticatedProfileMock: vi.fn(),
  requireAdminMock: vi.fn(),
  createSupabaseServerClientMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/auth", () => ({
  requireAuthenticatedProfile: requireAuthenticatedProfileMock,
  requireAdmin: requireAdminMock,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

import { ApiError } from "@/lib/server/api";
import { GET as getMyLeaveRoute } from "@/app/api/leave/me/route";
import { POST as createLeaveRequestRoute } from "@/app/api/leave/requests/route";
import { POST as cancelLeaveRequestRoute } from "@/app/api/leave/requests/[id]/cancel/route";
import { GET as listAdminLeaveRoute } from "@/app/api/admin/leave/route";
import { PATCH as updateAdminLeaveRoute } from "@/app/api/admin/leave/[id]/route";
import {
  GET as listAdminBalancesRoute,
  POST as upsertAdminBalanceRoute,
} from "@/app/api/admin/leave/balances/route";
import {
  GET as listAdminTypesRoute,
  POST as createAdminTypeRoute,
} from "@/app/api/admin/leave/types/route";
import { PATCH as updateAdminTypeRoute } from "@/app/api/admin/leave/types/[id]/route";

const EMP_PROFILE_ID = "11111111-1111-4111-8111-111111111111";
const ADMIN_PROFILE_ID = "22222222-2222-4222-8222-222222222222";
const CASUAL_TYPE_ID = "33333333-3333-4333-8333-333333333333";
const REQUEST_ID = "44444444-4444-4444-8444-444444444444";
const BALANCE_ID = "55555555-5555-4555-8555-555555555555";

const EMPLOYEE_AUTH = {
  user: { id: "auth-emp-1", email: "employee@acme.com" },
  role: "employee" as const,
  profile: {
    id: EMP_PROFILE_ID,
    email: "employee@acme.com",
    firstName: "Asha",
    lastName: "Rao",
    employeeId: "EMP002",
    department: "Engineering",
    designation: "Engineer",
    location: "Bengaluru",
    workMode: "hybrid",
    employmentStatus: "active",
    role: "employee" as const,
  },
};

const ADMIN_AUTH = {
  user: { id: "auth-admin-1", email: "admin@acme.com" },
  role: "admin" as const,
  profile: {
    id: ADMIN_PROFILE_ID,
    email: "admin@acme.com",
    firstName: "Priya",
    lastName: "Menon",
    employeeId: "EMP001",
    department: "People",
    designation: "HR Lead",
    location: "Bengaluru",
    workMode: "office",
    employmentStatus: "active",
    role: "admin" as const,
  },
};

const CASUAL_TYPE_ROW = {
  id: CASUAL_TYPE_ID,
  code: "casual",
  name: "Casual Leave",
  description: "Short-term personal leave",
  default_days_per_year: "0.0",
  is_paid: true,
  requires_balance: true,
  allow_half_day: true,
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

type QueryResult = { data?: unknown; error?: unknown };

/**
 * Chainable Supabase query mock that resolves cleanly on await, .single(), or .maybeSingle().
 */
function createChain(result: QueryResult, onCall?: (method: string, args: unknown[]) => void) {
  const promise = Promise.resolve({
    data: result.data ?? null,
    error: result.error ?? null,
  });

  const chain: Record<string, unknown> = {
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
    finally: promise.finally.bind(promise),
  };

  for (const method of [
    "select",
    "insert",
    "update",
    "upsert",
    "eq",
    "gte",
    "lte",
    "in",
    "order",
    "limit",
    "single",
    "maybeSingle",
  ]) {
    chain[method] = vi.fn((...args: unknown[]) => {
      onCall?.(method, args);
      if (method === "single" || method === "maybeSingle") {
        return promise;
      }
      return chain;
    });
  }

  return chain;
}

describe("Priority 7.2 — Leave Management API Routes & Server Services", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Authentication & admin authorization", () => {
    it("returns 401 for unauthenticated requests to employee leave endpoints", async () => {
      requireAuthenticatedProfileMock.mockRejectedValue(
        new ApiError(401, "Authentication required."),
      );

      const meRes = await getMyLeaveRoute(
        new Request("http://localhost/api/leave/me"),
      );
      expect(meRes.status).toBe(401);

      const createRes = await createLeaveRequestRoute(
        new Request("http://localhost/api/leave/requests", {
          method: "POST",
          body: JSON.stringify({}),
        }),
      );
      expect(createRes.status).toBe(401);

      const cancelRes = await cancelLeaveRequestRoute(
        new Request(`http://localhost/api/leave/requests/${REQUEST_ID}/cancel`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(cancelRes.status).toBe(401);
    });

    it("returns 403 for non-admin users calling any admin leave endpoint", async () => {
      requireAdminMock.mockRejectedValue(
        new ApiError(403, "Admin access required."),
      );

      const results = await Promise.all([
        listAdminLeaveRoute(new Request("http://localhost/api/admin/leave")),
        updateAdminLeaveRoute(
          new Request(`http://localhost/api/admin/leave/${REQUEST_ID}`, {
            method: "PATCH",
            body: JSON.stringify({ status: "approved" }),
          }),
          { params: Promise.resolve({ id: REQUEST_ID }) },
        ),
        listAdminBalancesRoute(
          new Request("http://localhost/api/admin/leave/balances"),
        ),
        upsertAdminBalanceRoute(
          new Request("http://localhost/api/admin/leave/balances", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        ),
        listAdminTypesRoute(
          new Request("http://localhost/api/admin/leave/types"),
        ),
        createAdminTypeRoute(
          new Request("http://localhost/api/admin/leave/types", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        ),
        updateAdminTypeRoute(
          new Request(`http://localhost/api/admin/leave/types/${CASUAL_TYPE_ID}`, {
            method: "PATCH",
            body: JSON.stringify({ isActive: false }),
          }),
          { params: Promise.resolve({ id: CASUAL_TYPE_ID }) },
        ),
      ]);

      for (const res of results) {
        expect(res.status).toBe(403);
      }
    });
  });

  describe("Employee leave self-service (/api/leave/*)", () => {
    it("GET /api/leave/me returns active leave types, balances with pending deductions, and own requests", async () => {
      requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

      let leaveRequestsCall = 0;
      const fromMock = vi.fn((table: string) => {
        if (table === "leave_types") {
          return createChain({
            data: [
              CASUAL_TYPE_ROW,
              {
                ...CASUAL_TYPE_ROW,
                id: "66666666-6666-4666-8666-666666666666",
                code: "legacy",
                name: "Legacy Leave",
                is_active: false,
              },
            ],
          });
        }
        if (table === "leave_balances") {
          return createChain({
            data: [
              {
                id: BALANCE_ID,
                profile_id: EMP_PROFILE_ID,
                leave_type_id: CASUAL_TYPE_ID,
                year: 2026,
                allocated_days: "10.0",
                carried_forward_days: "1.5",
                used_days: "2.0",
                created_at: "2026-01-01T00:00:00Z",
                updated_at: "2026-01-01T00:00:00Z",
              },
            ],
          });
        }
        if (table === "leave_requests") {
          leaveRequestsCall += 1;
          if (leaveRequestsCall === 1) {
            return createChain({
              data: [
                {
                  id: REQUEST_ID,
                  profile_id: EMP_PROFILE_ID,
                  leave_type_id: CASUAL_TYPE_ID,
                  start_date: "2026-12-14",
                  end_date: "2026-12-14",
                  duration_type: "half_day",
                  half_day_period: "first_half",
                  total_days: "0.5",
                  reason: "Doctor appointment",
                  status: "pending",
                  reviewed_by: null,
                  reviewed_at: null,
                  reviewer_comment: "",
                  created_at: "2026-12-11T08:00:00Z",
                  updated_at: "2026-12-11T08:00:00Z",
                },
              ],
            });
          }
          return createChain({
            data: [{ leave_type_id: CASUAL_TYPE_ID, total_days: "0.5" }],
          });
        }
        throw new Error(`Unexpected table ${table}`);
      });

      createSupabaseServerClientMock.mockResolvedValue({ from: fromMock });

      const res = await getMyLeaveRoute(
        new Request("http://localhost/api/leave/me?year=2026&limit=20"),
      );
      expect(res.status).toBe(200);
      const body = await res.json();

      expect(body.year).toBe(2026);
      expect(body.orgTimezone).toBe("Asia/Kolkata");
      // Only active leave types are exposed for employee submission
      expect(body.leaveTypes).toHaveLength(1);
      expect(body.leaveTypes[0].code).toBe("casual");

      // Balance reflects allocated + carried - used - pending = 11.5 - 2.0 - 0.5 = 9.0
      expect(body.balances).toHaveLength(1);
      expect(body.balances[0]).toMatchObject({
        allocatedDays: 10,
        carriedForwardDays: 1.5,
        totalEntitledDays: 11.5,
        usedDays: 2,
        pendingDays: 0.5,
        remainingDays: 9.5,
        availableDays: 9,
      });
      expect(body.requests).toHaveLength(1);
      expect(body.requests[0].totalDays).toBe(0.5);
    });

    it("POST /api/leave/requests computes Mon–Sat working days (excl. Sunday), forces pending & auth profile", async () => {
      requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

      let insertedPayload: Record<string, unknown> | null = null;
      const fromMock = vi.fn((table: string) => {
        if (table === "leave_types") {
          return createChain({ data: CASUAL_TYPE_ROW });
        }
        if (table === "leave_requests") {
          return createChain(
            {
              data: {
                id: REQUEST_ID,
                profile_id: EMP_PROFILE_ID,
                leave_type_id: CASUAL_TYPE_ID,
                start_date: "2026-12-11",
                end_date: "2026-12-14",
                duration_type: "full_day",
                half_day_period: null,
                total_days: "3.0",
                reason: "Family trip",
                status: "pending",
                reviewed_by: null,
                reviewed_at: null,
                reviewer_comment: "",
                created_at: "2026-12-11T09:00:00Z",
                updated_at: "2026-12-11T09:00:00Z",
              },
            },
            (method, args) => {
              if (method === "insert") {
                insertedPayload = args[0] as Record<string, unknown>;
              }
            },
          );
        }
        throw new Error(`Unexpected table ${table}`);
      });

      createSupabaseServerClientMock.mockResolvedValue({ from: fromMock });

      // Fri Dec 11 -> Mon Dec 14 (Fri, Sat, Sun[excluded], Mon) = 3 days
      const res = await createLeaveRequestRoute(
        new Request("http://localhost/api/leave/requests", {
          method: "POST",
          body: JSON.stringify({
            leaveTypeId: CASUAL_TYPE_ID,
            startDate: "2026-12-11",
            endDate: "2026-12-14",
            durationType: "full_day",
            reason: "Family trip",
          }),
        }),
      );

      expect(res.status).toBe(201);
      expect(insertedPayload).toMatchObject({
        profile_id: EMP_PROFILE_ID,
        leave_type_id: CASUAL_TYPE_ID,
        total_days: 3,
        status: "pending",
        half_day_period: null,
      });
    });

    it("POST /api/leave/requests rejects spoofed protected fields, cross-year spans, Sunday-only, and invalid half-day input", async () => {
      requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

      const badPayloads = [
        // Spoofed profileId
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-14",
          endDate: "2026-12-14",
          profileId: ADMIN_PROFILE_ID,
        },
        // Spoofed totalDays
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-14",
          endDate: "2026-12-15",
          totalDays: 0.5,
        },
        // Spoofed status
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-14",
          endDate: "2026-12-14",
          status: "approved",
        },
        // Cross-year span
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-30",
          endDate: "2027-01-02",
        },
        // Sunday-only
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-13",
          endDate: "2026-12-13",
        },
        // Half-day without period
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-14",
          endDate: "2026-12-14",
          durationType: "half_day",
        },
      ];

      for (const payload of badPayloads) {
        const res = await createLeaveRequestRoute(
          new Request("http://localhost/api/leave/requests", {
            method: "POST",
            body: JSON.stringify(payload),
          }),
        );
        expect(res.status).toBe(400);
      }
      expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
    });

    it("POST /api/leave/requests maps DB overlap and insufficient balance errors to 409 without leaking SQL", async () => {
      requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

      const testCases = [
        {
          pgError: { code: "23P01", message: "LEAVE_OVERLAP_CONFLICT in trigger" },
          expectedText: /overlaps/i,
        },
        {
          pgError: {
            code: "23514",
            message: "LEAVE_INSUFFICIENT_BALANCE detail",
          },
          expectedText: /insufficient leave balance/i,
        },
      ];

      for (const tc of testCases) {
        const fromMock = vi.fn((table: string) => {
          if (table === "leave_types") return createChain({ data: CASUAL_TYPE_ROW });
          if (table === "leave_requests") return createChain({ error: tc.pgError });
          throw new Error(`Unexpected table ${table}`);
        });
        createSupabaseServerClientMock.mockResolvedValue({ from: fromMock });

        const res = await createLeaveRequestRoute(
          new Request("http://localhost/api/leave/requests", {
            method: "POST",
            body: JSON.stringify({
              leaveTypeId: CASUAL_TYPE_ID,
              startDate: "2026-12-14",
              endDate: "2026-12-14",
              durationType: "half_day",
              halfDayPeriod: "second_half",
            }),
          }),
        );
        expect(res.status).toBe(409);
        const body = await res.json();
        expect(body.error).toMatch(tc.expectedText);
        expect(body.error).not.toMatch(/trigger|detail|LEAVE_/);
      }
    });

    it("POST /api/leave/requests/[id]/cancel enforces ownership, pending status, and strict empty body", async () => {
      requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

      // Spoofed body rejected
      const badBodyRes = await cancelLeaveRequestRoute(
        new Request(`http://localhost/api/leave/requests/${REQUEST_ID}/cancel`, {
          method: "POST",
          body: JSON.stringify({ status: "approved" }),
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(badBodyRes.status).toBe(400);

      // Invalid UUID rejected
      const badIdRes = await cancelLeaveRequestRoute(
        new Request("http://localhost/api/leave/requests/not-a-uuid/cancel", {
          method: "POST",
        }),
        { params: Promise.resolve({ id: "not-a-uuid" }) },
      );
      expect(badIdRes.status).toBe(400);

      // Another employee's request -> 404 (not found in self-scoped query)
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn(() => createChain({ data: null })),
      });
      const notFoundRes = await cancelLeaveRequestRoute(
        new Request(`http://localhost/api/leave/requests/${REQUEST_ID}/cancel`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(notFoundRes.status).toBe(404);

      // Already approved request -> 409
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn(() =>
          createChain({
            data: {
              id: REQUEST_ID,
              profile_id: EMP_PROFILE_ID,
              leave_type_id: CASUAL_TYPE_ID,
              status: "approved",
            },
          }),
        ),
      });
      const finalizedRes = await cancelLeaveRequestRoute(
        new Request(`http://localhost/api/leave/requests/${REQUEST_ID}/cancel`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(finalizedRes.status).toBe(409);
    });
  });

  describe("Admin leave review, balances, and leave types (/api/admin/leave/*)", () => {
    it("PATCH /api/admin/leave/[id] approves pending requests, blocks finalized edits, and maps self-approval to 403", async () => {
      requireAdminMock.mockResolvedValue(ADMIN_AUTH);

      // Happy path: pending -> approved
      let reqCall = 0;
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn((table: string) => {
          if (table === "leave_requests") {
            reqCall += 1;
            if (reqCall === 1) {
              return createChain({
                data: {
                  id: REQUEST_ID,
                  profile_id: EMP_PROFILE_ID,
                  leave_type_id: CASUAL_TYPE_ID,
                  start_date: "2026-12-14",
                  end_date: "2026-12-14",
                  duration_type: "full_day",
                  half_day_period: null,
                  total_days: "1.0",
                  reason: "Personal",
                  status: "pending",
                  reviewed_by: null,
                  reviewed_at: null,
                  reviewer_comment: "",
                  created_at: "2026-12-11T08:00:00Z",
                  updated_at: "2026-12-11T08:00:00Z",
                },
              });
            }
            return createChain({
              data: {
                id: REQUEST_ID,
                profile_id: EMP_PROFILE_ID,
                leave_type_id: CASUAL_TYPE_ID,
                start_date: "2026-12-14",
                end_date: "2026-12-14",
                duration_type: "full_day",
                half_day_period: null,
                total_days: "1.0",
                reason: "Personal",
                status: "approved",
                reviewed_by: ADMIN_PROFILE_ID,
                reviewed_at: "2026-12-11T10:00:00Z",
                reviewer_comment: "Approved",
                created_at: "2026-12-11T08:00:00Z",
                updated_at: "2026-12-11T10:00:00Z",
              },
            });
          }
          if (table === "leave_types") return createChain({ data: CASUAL_TYPE_ROW });
          if (table === "profiles") {
            return createChain({
              data: [
                {
                  id: EMP_PROFILE_ID,
                  employee_id: "EMP002",
                  first_name: "Asha",
                  last_name: "Rao",
                  email: "employee@acme.com",
                  department: "Engineering",
                  designation: "Engineer",
                  employment_status: "active",
                  account_status: "active",
                },
                {
                  id: ADMIN_PROFILE_ID,
                  employee_id: "EMP001",
                  first_name: "Priya",
                  last_name: "Menon",
                  email: "admin@acme.com",
                  department: "People",
                  designation: "HR Lead",
                  employment_status: "active",
                  account_status: "active",
                },
              ],
            });
          }
          throw new Error(`Unexpected table ${table}`);
        }),
      });

      const approveRes = await updateAdminLeaveRoute(
        new Request(`http://localhost/api/admin/leave/${REQUEST_ID}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "approved",
            reviewerComment: "Approved",
          }),
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(approveRes.status).toBe(200);
      const approveBody = await approveRes.json();
      expect(approveBody.request.status).toBe("approved");
      expect(approveBody.request.reviewerName).toBe("Priya Menon");

      // Self-approval blocked by DB trigger -> 403
      reqCall = 0;
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn((table: string) => {
          if (table === "leave_requests") {
            reqCall += 1;
            if (reqCall === 1) {
              return createChain({
                data: {
                  id: REQUEST_ID,
                  profile_id: ADMIN_PROFILE_ID,
                  leave_type_id: CASUAL_TYPE_ID,
                  status: "pending",
                },
              });
            }
            return createChain({
              error: {
                code: "42501",
                message: "LEAVE_SELF_APPROVAL_FORBIDDEN",
              },
            });
          }
          throw new Error(`Unexpected table ${table}`);
        }),
      });

      const selfApproveRes = await updateAdminLeaveRoute(
        new Request(`http://localhost/api/admin/leave/${REQUEST_ID}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "approved" }),
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(selfApproveRes.status).toBe(403);
      const selfBody = await selfApproveRes.json();
      expect(selfBody.error).toMatch(/another active admin/i);

      // Finalized rejected request cannot be modified -> 409
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn(() =>
          createChain({
            data: { id: REQUEST_ID, status: "rejected" },
          }),
        ),
      });
      const finalizedRes = await updateAdminLeaveRoute(
        new Request(`http://localhost/api/admin/leave/${REQUEST_ID}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "approved" }),
        }),
        { params: Promise.resolve({ id: REQUEST_ID }) },
      );
      expect(finalizedRes.status).toBe(409);
    });

    it("POST /api/admin/leave/balances upserts allocated/carried-forward days only and never accepts or writes used_days", async () => {
      requireAdminMock.mockResolvedValue(ADMIN_AUTH);

      // Reject spoofed usedDays at Zod boundary
      const spoofedRes = await upsertAdminBalanceRoute(
        new Request("http://localhost/api/admin/leave/balances", {
          method: "POST",
          body: JSON.stringify({
            profileId: EMP_PROFILE_ID,
            leaveTypeId: CASUAL_TYPE_ID,
            year: 2026,
            allocatedDays: 12,
            carriedForwardDays: 2,
            usedDays: 0,
          }),
        }),
      );
      expect(spoofedRes.status).toBe(400);

      let upsertPayload: Record<string, unknown> | null = null;
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn((table: string) => {
          if (table === "profiles") {
            return createChain({
              data: {
                id: EMP_PROFILE_ID,
                employee_id: "EMP002",
                first_name: "Asha",
                last_name: "Rao",
                email: "employee@acme.com",
                department: "Engineering",
                designation: "Engineer",
                employment_status: "active",
                account_status: "active",
              },
            });
          }
          if (table === "leave_types") return createChain({ data: CASUAL_TYPE_ROW });
          if (table === "leave_balances") {
            return createChain(
              {
                data: {
                  id: BALANCE_ID,
                  profile_id: EMP_PROFILE_ID,
                  leave_type_id: CASUAL_TYPE_ID,
                  year: 2026,
                  allocated_days: "12.0",
                  carried_forward_days: "1.5",
                  used_days: "3.0",
                  created_at: "2026-01-01T00:00:00Z",
                  updated_at: "2026-12-11T10:00:00Z",
                },
              },
              (method, args) => {
                if (method === "upsert") {
                  upsertPayload = args[0] as Record<string, unknown>;
                }
              },
            );
          }
          if (table === "leave_requests") {
            return createChain({ data: [{ total_days: "0.5" }] });
          }
          throw new Error(`Unexpected table ${table}`);
        }),
      });

      const okRes = await upsertAdminBalanceRoute(
        new Request("http://localhost/api/admin/leave/balances", {
          method: "POST",
          body: JSON.stringify({
            profileId: EMP_PROFILE_ID,
            leaveTypeId: CASUAL_TYPE_ID,
            year: 2026,
            allocatedDays: 12,
            carriedForwardDays: 1.5,
          }),
        }),
      );
      expect(okRes.status).toBe(200);
      expect(upsertPayload).toEqual({
        profile_id: EMP_PROFILE_ID,
        leave_type_id: CASUAL_TYPE_ID,
        year: 2026,
        allocated_days: 12,
        carried_forward_days: 1.5,
      });
      expect(upsertPayload).not.toHaveProperty("used_days");

      const body = await okRes.json();
      expect(body.balance).toMatchObject({
        allocatedDays: 12,
        carriedForwardDays: 1.5,
        usedDays: 3,
        pendingDays: 0.5,
        availableDays: 10,
      });
    });

    it("POST & PATCH /api/admin/leave/types validate inputs and map DB conflicts cleanly", async () => {
      requireAdminMock.mockResolvedValue(ADMIN_AUTH);

      // Duplicate leave type code -> 409
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn(() =>
          createChain({ error: { code: "23505", message: "duplicate key" } }),
        ),
      });
      const dupRes = await createAdminTypeRoute(
        new Request("http://localhost/api/admin/leave/types", {
          method: "POST",
          body: JSON.stringify({
            code: "casual",
            name: "Casual Leave",
          }),
        }),
      );
      expect(dupRes.status).toBe(409);

      // Empty PATCH -> 400
      const emptyPatchRes = await updateAdminTypeRoute(
        new Request(`http://localhost/api/admin/leave/types/${CASUAL_TYPE_ID}`, {
          method: "PATCH",
          body: JSON.stringify({}),
        }),
        { params: Promise.resolve({ id: CASUAL_TYPE_ID }) },
      );
      expect(emptyPatchRes.status).toBe(400);

      // Changing requiresBalance while in use -> 409
      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn(() =>
          createChain({
            error: {
              code: "42501",
              message: "LEAVE_TYPE_BALANCE_MODE_IN_USE",
            },
          }),
        ),
      });
      const inUseRes = await updateAdminTypeRoute(
        new Request(`http://localhost/api/admin/leave/types/${CASUAL_TYPE_ID}`, {
          method: "PATCH",
          body: JSON.stringify({ requiresBalance: false }),
        }),
        { params: Promise.resolve({ id: CASUAL_TYPE_ID }) },
      );
      expect(inUseRes.status).toBe(409);
    });

    it("GET /api/admin/leave validates filters and returns status bucket counts", async () => {
      requireAdminMock.mockResolvedValue(ADMIN_AUTH);

      // Invalid pagination rejected
      const badQueryRes = await listAdminLeaveRoute(
        new Request("http://localhost/api/admin/leave?limit=999"),
      );
      expect(badQueryRes.status).toBe(400);

      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn((table: string) => {
          if (table === "leave_requests") {
            return createChain({
              data: [
                {
                  id: REQUEST_ID,
                  profile_id: EMP_PROFILE_ID,
                  leave_type_id: CASUAL_TYPE_ID,
                  start_date: "2026-12-14",
                  end_date: "2026-12-14",
                  duration_type: "full_day",
                  half_day_period: null,
                  total_days: "1.0",
                  reason: "Dentist",
                  status: "pending",
                  reviewed_by: null,
                  reviewed_at: null,
                  reviewer_comment: "",
                  created_at: "2026-12-11T08:00:00Z",
                  updated_at: "2026-12-11T08:00:00Z",
                },
              ],
            });
          }
          if (table === "leave_types") return createChain({ data: [CASUAL_TYPE_ROW] });
          if (table === "profiles") {
            return createChain({
              data: [
                {
                  id: EMP_PROFILE_ID,
                  employee_id: "EMP002",
                  first_name: "Asha",
                  last_name: "Rao",
                  email: "employee@acme.com",
                  department: "Engineering",
                  designation: "Engineer",
                  employment_status: "active",
                  account_status: "active",
                },
              ],
            });
          }
          throw new Error(`Unexpected table ${table}`);
        }),
      });

      const res = await listAdminLeaveRoute(
        new Request(
          "http://localhost/api/admin/leave?status=pending&department=Engineering&limit=25&offset=0",
        ),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.pendingCount).toBe(1);
      expect(body.totalCount).toBe(1);
      expect(body.requests[0].employeeName).toBe("Asha Rao");
    });
  });
});
