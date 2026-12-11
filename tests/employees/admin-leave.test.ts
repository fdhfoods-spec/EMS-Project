import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminMock, createSupabaseServerClientMock } = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  createSupabaseServerClientMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/auth", () => ({
  requireAdmin: requireAdminMock,
  requireAuthenticatedProfile: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

import { secondaryNav } from "@/lib/constants";
import {
  fetchAdminLeaveBalances,
  fetchAdminLeaveRequests,
  fetchAdminLeaveTypes,
  patchAdminLeaveRequest,
  patchAdminLeaveType,
  postAdminLeaveBalance,
  postAdminLeaveType,
  validateAdminLeaveTransition,
  validateBalanceAllocationInput,
  validateLeaveTypeFormInput,
} from "@/lib/admin-leave-client";
import { PATCH as updateAdminLeaveRoute } from "@/app/api/admin/leave/[id]/route";

const EMP_ID = "11111111-1111-4111-8111-111111111111";
const TYPE_ID = "33333333-3333-4333-8333-333333333333";
const REQ_ID = "44444444-4444-4444-8444-444444444444";

describe("Priority 7.4 — Admin Leave Management UI, Client API & Dashboard Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Admin-only page access & navigation visibility", () => {
    it("guards /admin/leave with requireAdminPageAccess and restricts /admin/leave nav to admins", () => {
      const adminLeavePageSrc = readFileSync(
        resolve(process.cwd(), "src/app/(workspace)/admin/leave/page.tsx"),
        "utf8",
      );
      expect(adminLeavePageSrc).toContain("requireAdminPageAccess");

      const middlewareSrc = readFileSync(
        resolve(process.cwd(), "src/middleware.ts"),
        "utf8",
      );
      expect(middlewareSrc).toContain('pathname.startsWith("/admin/")');

      expect(secondaryNav.some((item) => item.href === "/admin/leave")).toBe(
        true,
      );

      const sidebarSrc = readFileSync(
        resolve(process.cwd(), "src/components/layout/sidebar.tsx"),
        "utf8",
      );
      expect(sidebarSrc).toContain('!item.href.startsWith("/admin")');

      const paletteSrc = readFileSync(
        resolve(process.cwd(), "src/components/layout/command-palette.tsx"),
        "utf8",
      );
      expect(paletteSrc).toContain('item.href.startsWith("/admin")');
    });

    it("keeps AdminLeaveManagement UI free of direct Supabase writes or mock data", () => {
      const uiSrc = readFileSync(
        resolve(
          process.cwd(),
          "src/components/admin/admin-leave-management.tsx",
        ),
        "utf8",
      );
      expect(uiSrc).not.toContain("supabase");
      expect(uiSrc).not.toContain("mock-data");
    });
  });

  describe("Request list, filtering, transitions, comments, and self-approval handling", () => {
    it("builds live filter query parameters for GET /api/admin/leave", async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            year: 2026,
            orgTimezone: "Asia/Kolkata",
            requests: [],
            count: 0,
            totalCount: 0,
            pendingCount: 2,
            approvedCount: 5,
            rejectedCount: 1,
            cancelledCount: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const data = await fetchAdminLeaveRequests(
        {
          status: "pending",
          year: 2026,
          department: "Engineering",
          leaveTypeId: TYPE_ID,
          search: "Asha",
          limit: 20,
          offset: 20,
        },
        mockFetch,
      );

      expect(data.pendingCount).toBe(2);
      const calledUrl = String(mockFetch.mock.calls[0][0]);
      expect(calledUrl).toContain("/api/admin/leave?");
      expect(calledUrl).toContain("status=pending");
      expect(calledUrl).toContain("year=2026");
      expect(calledUrl).toContain("department=Engineering");
      expect(calledUrl).toContain(`leaveTypeId=${TYPE_ID}`);
      expect(calledUrl).toContain("search=Asha");
      expect(calledUrl).toContain("limit=20");
      expect(calledUrl).toContain("offset=20");
    });

    it("enforces transition rules, required rejection comment, and required approved-cancellation comment", () => {
      // Pending -> Approved (comment optional)
      expect(
        validateAdminLeaveTransition("pending", "approved", "").valid,
      ).toBe(true);

      // Pending -> Rejected requires comment
      const rejectNoComment = validateAdminLeaveTransition(
        "pending",
        "rejected",
        "   ",
      );
      expect(rejectNoComment.valid).toBe(false);
      expect(rejectNoComment.error).toMatch(/comment is required/i);
      expect(
        validateAdminLeaveTransition("pending", "rejected", "Peak sprint").valid,
      ).toBe(true);

      // Approved -> Cancelled requires explanatory comment
      const cancelApprovedNoComment = validateAdminLeaveTransition(
        "approved",
        "cancelled",
        "",
      );
      expect(cancelApprovedNoComment.valid).toBe(false);
      expect(cancelApprovedNoComment.error).toMatch(/comment is required/i);
      expect(
        validateAdminLeaveTransition(
          "approved",
          "cancelled",
          "Employee returned early",
        ).valid,
      ).toBe(true);

      // Invalid transitions blocked
      expect(
        validateAdminLeaveTransition("approved", "rejected", "Nope").valid,
      ).toBe(false);
      expect(
        validateAdminLeaveTransition("rejected", "approved", "Retry").valid,
      ).toBe(false);
      expect(
        validateAdminLeaveTransition("cancelled", "approved", "Retry").valid,
      ).toBe(false);
    });

    it("enforces required comments server-side on PATCH /api/admin/leave/[id]", async () => {
      requireAdminMock.mockResolvedValue({
        user: { id: "auth-admin-1" },
        role: "admin",
        profile: { id: "22222222-2222-4222-8222-222222222222", role: "admin" },
      });

      const maybeSingle = vi
        .fn()
        .mockResolvedValueOnce({
          data: { id: REQ_ID, status: "pending" },
          error: null,
        })
        .mockResolvedValueOnce({
          data: { id: REQ_ID, status: "approved" },
          error: null,
        });

      createSupabaseServerClientMock.mockResolvedValue({
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({ maybeSingle }),
          }),
        })),
      });

      const rejectRes = await updateAdminLeaveRoute(
        new Request(`http://localhost/api/admin/leave/${REQ_ID}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "rejected", reviewerComment: "   " }),
        }),
        { params: Promise.resolve({ id: REQ_ID }) },
      );
      expect(rejectRes.status).toBe(400);

      const cancelApprovedRes = await updateAdminLeaveRoute(
        new Request(`http://localhost/api/admin/leave/${REQ_ID}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "cancelled", reviewerComment: "" }),
        }),
        { params: Promise.resolve({ id: REQ_ID }) },
      );
      expect(cancelApprovedRes.status).toBe(400);
    });

    it("surfaces self-approval 403 and API errors gracefully from PATCH /api/admin/leave/[id]", async () => {
      const selfApproveFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: "Another active admin must approve your leave request.",
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
      );

      await expect(
        patchAdminLeaveRequest(
          REQ_ID,
          { status: "approved" },
          selfApproveFetch,
        ),
      ).rejects.toThrow(/another active admin/i);
    });
  });

  describe("Balance allocation, half-day increments, and used_days protection", () => {
    it("validates half-day increments, non-negative values, and prevents entitlement below existing used days", () => {
      expect(
        validateBalanceAllocationInput({
          profileId: EMP_ID,
          leaveTypeId: TYPE_ID,
          year: 2026,
          allocatedDays: 10.5,
          carriedForwardDays: 1.5,
          existingUsedDays: 3,
        }).valid,
      ).toBe(true);

      // Non-0.5 increment rejected
      expect(
        validateBalanceAllocationInput({
          profileId: EMP_ID,
          leaveTypeId: TYPE_ID,
          year: 2026,
          allocatedDays: 10.3,
          carriedForwardDays: 0,
        }).valid,
      ).toBe(false);

      // Negative value rejected
      expect(
        validateBalanceAllocationInput({
          profileId: EMP_ID,
          leaveTypeId: TYPE_ID,
          year: 2026,
          allocatedDays: -1,
          carriedForwardDays: 0,
        }).valid,
      ).toBe(false);

      // Total below existing used days rejected
      const underUsed = validateBalanceAllocationInput({
        profileId: EMP_ID,
        leaveTypeId: TYPE_ID,
        year: 2026,
        allocatedDays: 2,
        carriedForwardDays: 0.5,
        existingUsedDays: 3,
      });
      expect(underUsed.valid).toBe(false);
      expect(underUsed.error).toMatch(/cannot be less than already used days/i);
    });

    it("sends only allocatedDays and carriedForwardDays on POST /api/admin/leave/balances (never usedDays)", async () => {
      const postFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            balance: {
              profileId: EMP_ID,
              leaveTypeId: TYPE_ID,
              year: 2026,
              allocatedDays: 12,
              carriedForwardDays: 1.5,
              usedDays: 2,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      await postAdminLeaveBalance(
        {
          profileId: EMP_ID,
          leaveTypeId: TYPE_ID,
          year: 2026,
          allocatedDays: 12,
          carriedForwardDays: 1.5,
        },
        postFetch,
      );

      const sentBody = JSON.parse(String(postFetch.mock.calls[0][1]?.body));
      expect(sentBody).toEqual({
        profileId: EMP_ID,
        leaveTypeId: TYPE_ID,
        year: 2026,
        allocatedDays: 12,
        carriedForwardDays: 1.5,
      });
      expect(sentBody).not.toHaveProperty("usedDays");
      expect(sentBody).not.toHaveProperty("used_days");

      const listFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ year: 2026, balances: [], count: 0, totalCount: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      await fetchAdminLeaveBalances({ year: 2026, profileId: EMP_ID }, listFetch);
      expect(String(listFetch.mock.calls[0][0])).toContain(
        `profileId=${EMP_ID}`,
      );
    });
  });

  describe("Leave type creation, editing, and DB restriction handling", () => {
    it("validates leave type creation/edit rules and never sends code on PATCH", async () => {
      expect(
        validateLeaveTypeFormInput("create", {
          code: "bereavement",
          name: "Bereavement Leave",
          description: "Family bereavement",
          defaultDaysPerYear: 3.5,
          isPaid: true,
          requiresBalance: true,
        }).valid,
      ).toBe(true);

      // Unpaid cannot require balance
      expect(
        validateLeaveTypeFormInput("create", {
          code: "special_unpaid",
          name: "Special Unpaid",
          description: "",
          defaultDaysPerYear: 0,
          isPaid: false,
          requiresBalance: true,
        }).valid,
      ).toBe(false);

      const postFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            leaveType: { id: TYPE_ID, code: "bereavement", name: "Bereavement Leave" },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        ),
      );
      await postAdminLeaveType(
        {
          code: "Bereavement",
          name: "Bereavement Leave",
          description: "Family bereavement",
          defaultDaysPerYear: 3,
          isPaid: true,
          requiresBalance: true,
          allowHalfDay: true,
          isActive: true,
        },
        postFetch,
      );
      const createBody = JSON.parse(String(postFetch.mock.calls[0][1]?.body));
      expect(createBody.code).toBe("bereavement");

      // PATCH must never send code and surfaces 409 balance-mode restriction
      const conflictFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error:
              "Cannot change balance tracking for a leave type that already has leave requests.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        ),
      );
      await expect(
        patchAdminLeaveType(
          TYPE_ID,
          { name: "Casual Leave", requiresBalance: false },
          conflictFetch,
        ),
      ).rejects.toThrow(/cannot change balance tracking/i);

      const patchBody = JSON.parse(
        String(conflictFetch.mock.calls[0][1]?.body),
      );
      expect(patchBody).not.toHaveProperty("code");

      const listFetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ leaveTypes: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(await fetchAdminLeaveTypes(true, listFetch)).toEqual([]);
    });
  });

  describe("Admin Dashboard integration", () => {
    it("replaces hardcoded mock leave approvals with live pending requests and link to /admin/leave", () => {
      const adminPageSrc = readFileSync(
        resolve(process.cwd(), "src/app/(workspace)/admin/page.tsx"),
        "utf8",
      );

      expect(adminPageSrc).toContain("listAdminLeaveRequests");
      expect(adminPageSrc).toContain('href="/admin/leave"');
      expect(adminPageSrc).toContain("adminPendingLeave.pendingCount");
      expect(adminPageSrc).not.toContain("3 waiting");
      expect(adminPageSrc).not.toContain("const approvals = [");
      expect(adminPageSrc).not.toContain("Casual leave");
      expect(adminPageSrc).not.toContain("Request declined");
      expect(adminPageSrc).not.toContain("Request approved");
    });
  });
});
