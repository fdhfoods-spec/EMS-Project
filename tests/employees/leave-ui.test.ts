import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  commandMenuGroups,
  getPageTitle,
  primaryNav,
  quickActions,
} from "@/lib/constants";
import {
  cancelPendingLeaveRequest,
  evaluateLeaveFormPreview,
  fetchMyLeave,
  submitLeaveRequest,
} from "@/lib/leave-client";

const CASUAL_TYPE_ID = "33333333-3333-4333-8333-333333333333";
const REQUEST_ID = "44444444-4444-4444-8444-444444444444";

describe("Priority 7.3 — Employee Leave UI Preview, Client API & Navigation", () => {
  describe("Working-day preview (Mon–Sat working days; Sunday excluded)", () => {
    it("counts Saturday as a working day and excludes Sunday in multi-day ranges", () => {
      // Single Saturday 2026-12-12 -> 1 working day
      const sat = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-12",
        endDate: "2026-12-12",
        durationType: "full_day",
        halfDayPeriod: null,
      });
      expect(sat.valid).toBe(true);
      expect(sat.totalDays).toBe(1);
      expect(sat.excludedSundays).toBe(0);

      // Fri 2026-12-11 -> Mon 2026-12-14 (Fri, Sat, Sun[excl], Mon) -> 3 working days
      const friToMon = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-11",
        endDate: "2026-12-14",
        durationType: "full_day",
        halfDayPeriod: null,
      });
      expect(friToMon.valid).toBe(true);
      expect(friToMon.totalDays).toBe(3);
      expect(friToMon.excludedSundays).toBe(1);
      expect(friToMon.note).toMatch(/1 Sunday excluded/i);
    });

    it("rejects Sunday-only requests for both full-day and half-day", () => {
      const sundayFull = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-13",
        endDate: "2026-12-13",
        durationType: "full_day",
        halfDayPeriod: null,
      });
      expect(sundayFull.valid).toBe(false);
      expect(sundayFull.error).toMatch(/no working days|Sunday/i);

      const sundayHalf = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-13",
        endDate: "2026-12-13",
        durationType: "half_day",
        halfDayPeriod: "first_half",
      });
      expect(sundayHalf.valid).toBe(false);
      expect(sundayHalf.error).toMatch(/Sunday/i);
    });
  });

  describe("Full-day, half-day, and cross-year validation", () => {
    it("validates half-day single-date First Half / Second Half rules and allowHalfDay flag", () => {
      // Valid Saturday Second Half -> 0.5 days
      const validHalf = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-12",
        endDate: "2026-12-12",
        durationType: "half_day",
        halfDayPeriod: "second_half",
        allowHalfDay: true,
      });
      expect(validHalf.valid).toBe(true);
      expect(validHalf.totalDays).toBe(0.5);

      // Multi-day half-day rejected
      const multiHalf = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-14",
        endDate: "2026-12-15",
        durationType: "half_day",
        halfDayPeriod: "first_half",
      });
      expect(multiHalf.valid).toBe(false);
      expect(multiHalf.error).toMatch(/single date/i);

      // Missing First/Second Half rejected
      const noPeriod = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-14",
        endDate: "2026-12-14",
        durationType: "half_day",
        halfDayPeriod: null,
      });
      expect(noPeriod.valid).toBe(false);
      expect(noPeriod.error).toMatch(/First Half or Second Half/i);

      // Leave type with allowHalfDay = false rejected
      const disallowedHalf = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-14",
        endDate: "2026-12-14",
        durationType: "half_day",
        halfDayPeriod: "first_half",
        allowHalfDay: false,
      });
      expect(disallowedHalf.valid).toBe(false);
      expect(disallowedHalf.error).toMatch(/not enabled/i);
    });

    it("rejects cross-year ranges and guides users to submit separate requests", () => {
      const crossYear = evaluateLeaveFormPreview({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-30",
        endDate: "2027-01-02",
        durationType: "full_day",
        halfDayPeriod: null,
      });
      expect(crossYear.valid).toBe(false);
      expect(crossYear.error).toMatch(/calendar years/i);
      expect(crossYear.error).toMatch(/separate requests/i);
    });
  });

  describe("API loading, submission, cancellation, and error handling", () => {
    it("loads employee leave data via GET /api/leave/me and surfaces server errors", async () => {
      const okFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            year: 2026,
            orgTimezone: "Asia/Kolkata",
            leaveTypes: [],
            balances: [],
            requests: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const data = await fetchMyLeave(2026, okFetch);
      expect(okFetch).toHaveBeenCalledWith("/api/leave/me?year=2026", {
        method: "GET",
        cache: "no-store",
      });
      expect(data.year).toBe(2026);

      const errFetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Authentication required." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      );
      await expect(fetchMyLeave(2026, errFetch)).rejects.toThrow(
        "Authentication required.",
      );
    });

    it("submits leave requests to POST /api/leave/requests without spoofed fields", async () => {
      const postFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            request: {
              id: REQUEST_ID,
              leaveTypeName: "Casual Leave",
              totalDays: 0.5,
              status: "pending",
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        ),
      );

      const created = await submitLeaveRequest(
        {
          leaveTypeId: CASUAL_TYPE_ID,
          startDate: "2026-12-14",
          endDate: "2026-12-14",
          durationType: "half_day",
          halfDayPeriod: "first_half",
          reason: "  Morning appointment  ",
        },
        postFetch,
      );

      expect(created.id).toBe(REQUEST_ID);
      const [, init] = postFetch.mock.calls[0];
      const sentBody = JSON.parse(String(init?.body));
      expect(sentBody).toEqual({
        leaveTypeId: CASUAL_TYPE_ID,
        startDate: "2026-12-14",
        endDate: "2026-12-14",
        durationType: "half_day",
        halfDayPeriod: "first_half",
        reason: "Morning appointment",
      });
      expect(sentBody).not.toHaveProperty("profileId");
      expect(sentBody).not.toHaveProperty("totalDays");
      expect(sentBody).not.toHaveProperty("status");
    });

    it("cancels pending requests via POST /api/leave/requests/[id]/cancel and propagates errors", async () => {
      const okFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            request: { id: REQUEST_ID, status: "cancelled" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const cancelled = await cancelPendingLeaveRequest(REQUEST_ID, okFetch);
      expect(cancelled.status).toBe("cancelled");
      expect(okFetch).toHaveBeenCalledWith(
        `/api/leave/requests/${REQUEST_ID}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );

      const conflictFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: "Only pending leave requests can be cancelled." }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        ),
      );
      await expect(
        cancelPendingLeaveRequest(REQUEST_ID, conflictFetch),
      ).rejects.toThrow("Only pending leave requests can be cancelled.");
    });
  });

  describe("Employee navigation, auth guard & UI integrity", () => {
    it("exposes /leave in primary employee navigation, quick actions, and command palette", () => {
      expect(primaryNav.some((item) => item.href === "/leave")).toBe(true);
      expect(getPageTitle("/leave")).toBe("Leave");

      const leaveAction = quickActions.find((item) => item.id === "leave");
      expect(leaveAction?.href).toBe("/leave");
      expect(leaveAction?.description).not.toMatch(/coming soon|2 days available/i);

      const commandQuickActions = commandMenuGroups.find(
        (group) => group.label === "Quick actions",
      );
      expect(
        commandQuickActions?.items.some((item) => item.href === "/leave"),
      ).toBe(true);
    });

    it("protects /leave in middleware and server page, and keeps client UI free of direct Supabase writes or mock data", () => {
      const middlewareSrc = readFileSync(
        resolve(process.cwd(), "src/middleware.ts"),
        "utf8",
      );
      expect(middlewareSrc).toContain('"/leave"');

      const pageSrc = readFileSync(
        resolve(process.cwd(), "src/app/(workspace)/leave/page.tsx"),
        "utf8",
      );
      expect(pageSrc).toContain("requireWorkspacePageAccess");

      const uiSrc = readFileSync(
        resolve(
          process.cwd(),
          "src/components/leave/employee-leave-experience.tsx",
        ),
        "utf8",
      );
      expect(uiSrc).not.toContain("supabase");
      expect(uiSrc).not.toContain("mock-data");
      expect(uiSrc).toContain('req.status === "pending"');
      expect(uiSrc).toContain("Cancel pending leave request?");
    });
  });
});
