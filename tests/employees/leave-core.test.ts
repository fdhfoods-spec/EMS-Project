import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_LEAVE_TYPES,
  LEAVE_ORG_TIMEZONE,
  calculateLeaveDays,
  computeLeaveBalanceSummary,
  countWorkingDaysInRange,
  doLeaveRangesOverlap,
  evaluateLeaveBalanceSufficiency,
  findBlockingOverlappingRequests,
  formatHalfDayPeriodLabel,
  formatLeaveDaysLabel,
  getOrgCurrentDate,
  isHalfDayIncrement,
  isSunday,
  isValidIsoDate,
  isWorkingDay,
} from "@/lib/leave-utils";
import {
  adminReviewLeaveRequestSchema,
  adminUpdateLeaveTypeSchema,
  adminUpsertLeaveBalanceSchema,
  cancelLeaveRequestSchema,
  createLeaveRequestSchema,
} from "@/lib/validation/leave";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const OTHER_UUID = "22222222-2222-4222-8222-222222222222";

describe("Priority 7.1: Leave date & working-day calculations (Mon–Sat, excl. Sunday)", () => {
  it("uses Asia/Kolkata as default org timezone and resolves midnight boundaries accurately", () => {
    expect(LEAVE_ORG_TIMEZONE).toBe("Asia/Kolkata");
    // 2026-12-11T18:45:00Z is 2026-12-12 00:15 IST (Saturday)
    const istDate = getOrgCurrentDate(
      new Date("2026-12-11T18:45:00.000Z"),
      "Asia/Kolkata",
    );
    expect(istDate).toBe("2026-12-12");
    expect(isWorkingDay(istDate)).toBe(true); // Saturday is a working day
  });

  it("validates Gregorian ISO calendar dates strictly", () => {
    expect(isValidIsoDate("2026-12-12")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true); // leap year
    expect(isValidIsoDate("2026-02-29")).toBe(false); // non-leap year
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("12-12-2026")).toBe(false);
  });

  it("treats Monday through Saturday as working days and excludes Sunday", () => {
    // 2026-12-07 is Monday ... 2026-12-12 is Saturday, 2026-12-13 is Sunday
    expect(isWorkingDay("2026-12-07")).toBe(true); // Mon
    expect(isWorkingDay("2026-12-11")).toBe(true); // Fri
    expect(isWorkingDay("2026-12-12")).toBe(true); // Sat
    expect(isWorkingDay("2026-12-13")).toBe(false); // Sun
    expect(isSunday("2026-12-13")).toBe(true);
    expect(isSunday("2026-12-12")).toBe(false);
  });

  it("counts Saturday as a working day and excludes Sunday across multi-day ranges", () => {
    // Mon Dec 7 -> Sat Dec 12 = 6 working days, 0 Sundays
    expect(countWorkingDaysInRange("2026-12-07", "2026-12-12")).toEqual({
      workingDays: 6,
      excludedSundays: 0,
      calendarDays: 6,
    });

    // Fri Dec 11 -> Mon Dec 14 (Fri, Sat, Sun[excl], Mon) = 3 working days, 1 Sunday
    expect(
      calculateLeaveDays({
        startDate: "2026-12-11",
        endDate: "2026-12-14",
        durationType: "full_day",
      }),
    ).toEqual({
      totalDays: 3,
      workingDaysInRange: 3,
      excludedSundays: 1,
      year: 2026,
    });

    // Two full weeks Mon Dec 7 -> Sun Dec 20 = 12 working days, 2 Sundays
    expect(
      calculateLeaveDays({
        startDate: "2026-12-07",
        endDate: "2026-12-20",
        durationType: "full_day",
      }),
    ).toEqual({
      totalDays: 12,
      workingDaysInRange: 12,
      excludedSundays: 2,
      year: 2026,
    });
  });

  it("rejects Sunday-only full-day requests, inverted ranges, and cross-year spans", () => {
    expect(() =>
      calculateLeaveDays({
        startDate: "2026-12-13", // Sunday
        endDate: "2026-12-13",
        durationType: "full_day",
      }),
    ).toThrow(/no working days/i);

    expect(() =>
      calculateLeaveDays({
        startDate: "2026-12-15",
        endDate: "2026-12-14",
        durationType: "full_day",
      }),
    ).toThrow(/earlier than start date/i);

    expect(() =>
      calculateLeaveDays({
        startDate: "2026-12-30",
        endDate: "2027-01-02",
        durationType: "full_day",
      }),
    ).toThrow(/calendar years/i);
  });
});

describe("Priority 7.1: Half-day leave rules & validation", () => {
  it("calculates 0.5 days for valid First Half / Second Half requests on Mon–Sat", () => {
    expect(
      calculateLeaveDays({
        startDate: "2026-12-12", // Saturday
        endDate: "2026-12-12",
        durationType: "half_day",
        halfDayPeriod: "first_half",
      }),
    ).toEqual({
      totalDays: 0.5,
      workingDaysInRange: 1,
      excludedSundays: 0,
      year: 2026,
    });

    expect(
      calculateLeaveDays({
        startDate: "2026-12-14", // Monday
        endDate: "2026-12-14",
        durationType: "half_day",
        halfDayPeriod: "second_half",
      }).totalDays,
    ).toBe(0.5);

    expect(formatHalfDayPeriodLabel("first_half")).toBe("First Half");
    expect(formatHalfDayPeriodLabel("second_half")).toBe("Second Half");
    expect(formatLeaveDaysLabel(0.5)).toBe("0.5 days");
    expect(formatLeaveDaysLabel(1)).toBe("1 day");
  });

  it("rejects invalid half-day and full-day combinations in both utils and Zod", () => {
    // Half-day spanning multiple dates
    const multiDayHalf = createLeaveRequestSchema.safeParse({
      leaveTypeId: VALID_UUID,
      startDate: "2026-12-14",
      endDate: "2026-12-15",
      durationType: "half_day",
      halfDayPeriod: "first_half",
    });
    expect(multiDayHalf.success).toBe(false);

    // Half-day without First Half / Second Half
    const missingPeriod = createLeaveRequestSchema.safeParse({
      leaveTypeId: VALID_UUID,
      startDate: "2026-12-14",
      endDate: "2026-12-14",
      durationType: "half_day",
    });
    expect(missingPeriod.success).toBe(false);

    // Half-day on Sunday
    const sundayHalf = createLeaveRequestSchema.safeParse({
      leaveTypeId: VALID_UUID,
      startDate: "2026-12-13",
      endDate: "2026-12-13",
      durationType: "half_day",
      halfDayPeriod: "second_half",
    });
    expect(sundayHalf.success).toBe(false);

    // Full-day specifying a half-day period
    const fullDayWithPeriod = createLeaveRequestSchema.safeParse({
      leaveTypeId: VALID_UUID,
      startDate: "2026-12-14",
      endDate: "2026-12-14",
      durationType: "full_day",
      halfDayPeriod: "first_half",
    });
    expect(fullDayWithPeriod.success).toBe(false);
    expect(() =>
      calculateLeaveDays({
        startDate: "2026-12-14",
        endDate: "2026-12-14",
        durationType: "full_day",
        halfDayPeriod: "first_half",
      }),
    ).toThrow(/must not specify/i);
  });
});

describe("Priority 7.1: Anti-spoofing Zod schemas", () => {
  it("rejects client-supplied profileId, totalDays, status, and reviewer fields on creation", () => {
    const base = {
      leaveTypeId: VALID_UUID,
      startDate: "2026-12-14",
      endDate: "2026-12-15",
      durationType: "full_day" as const,
      reason: "Family travel",
    };

    expect(createLeaveRequestSchema.safeParse(base).success).toBe(true);

    const spoofedPayloads = [
      { ...base, profileId: OTHER_UUID },
      { ...base, profile_id: OTHER_UUID },
      { ...base, totalDays: 0.5 },
      { ...base, total_days: 0 },
      { ...base, status: "approved" },
      { ...base, reviewedBy: OTHER_UUID },
      { ...base, reviewedAt: "2026-12-11T00:00:00Z" },
      { ...base, reviewerComment: "Auto-approved" },
      { ...base, id: OTHER_UUID },
    ];

    for (const payload of spoofedPayloads) {
      expect(createLeaveRequestSchema.safeParse(payload).success).toBe(false);
    }
  });

  it("enforces strict schemas for cancel, admin review, balance upsert, and leave type updates", () => {
    expect(cancelLeaveRequestSchema.safeParse({}).success).toBe(true);
    expect(
      cancelLeaveRequestSchema.safeParse({ status: "approved" }).success,
    ).toBe(false);

    expect(
      adminReviewLeaveRequestSchema.safeParse({
        decision: "approved",
        comment: "Approved",
      }).success,
    ).toBe(true);
    expect(
      adminReviewLeaveRequestSchema.safeParse({
        decision: "approved",
        totalDays: 1,
      }).success,
    ).toBe(false);

    expect(
      adminUpsertLeaveBalanceSchema.safeParse({
        profileId: VALID_UUID,
        leaveTypeId: OTHER_UUID,
        year: 2026,
        allocatedDays: 12.5,
        carriedForwardDays: 1.5,
      }).success,
    ).toBe(true);

    // Reject usedDays spoofing and non-0.5 increments
    expect(
      adminUpsertLeaveBalanceSchema.safeParse({
        profileId: VALID_UUID,
        leaveTypeId: OTHER_UUID,
        year: 2026,
        allocatedDays: 12,
        usedDays: 0,
      }).success,
    ).toBe(false);
    expect(
      adminUpsertLeaveBalanceSchema.safeParse({
        profileId: VALID_UUID,
        leaveTypeId: OTHER_UUID,
        year: 2026,
        allocatedDays: 12.3,
      }).success,
    ).toBe(false);

    // Unpaid leave cannot require paid balance
    expect(
      adminUpdateLeaveTypeSchema.safeParse({
        isPaid: false,
        requiresBalance: true,
      }).success,
    ).toBe(false);
  });
});

describe("Priority 7.1: Overlap detection & balance accounting", () => {
  it("detects overlapping full-day and half-day ranges while allowing opposite halves on the same day", () => {
    const monFull = {
      id: "req-1",
      startDate: "2026-12-14",
      endDate: "2026-12-14",
      durationType: "full_day" as const,
      status: "approved" as const,
    };
    const monFirstHalf = {
      id: "req-2",
      startDate: "2026-12-14",
      endDate: "2026-12-14",
      durationType: "half_day" as const,
      halfDayPeriod: "first_half" as const,
      status: "pending" as const,
    };
    const monSecondHalf = {
      id: "req-3",
      startDate: "2026-12-14",
      endDate: "2026-12-14",
      durationType: "half_day" as const,
      halfDayPeriod: "second_half" as const,
      status: "pending" as const,
    };
    const tueFull = {
      id: "req-4",
      startDate: "2026-12-15",
      endDate: "2026-12-15",
      durationType: "full_day" as const,
      status: "approved" as const,
    };
    const rejectedMon = {
      id: "req-5",
      startDate: "2026-12-14",
      endDate: "2026-12-14",
      durationType: "full_day" as const,
      status: "rejected" as const,
    };

    // Opposite halves on same date do NOT overlap
    expect(doLeaveRangesOverlap(monFirstHalf, monSecondHalf)).toBe(false);
    // Same half overlaps
    expect(doLeaveRangesOverlap(monFirstHalf, monFirstHalf)).toBe(true);
    // Full day overlaps with half day
    expect(doLeaveRangesOverlap(monFull, monSecondHalf)).toBe(true);
    // Adjacent dates do NOT overlap
    expect(doLeaveRangesOverlap(monFull, tueFull)).toBe(false);

    // Rejected/cancelled requests do not block new requests
    expect(
      findBlockingOverlappingRequests(monFirstHalf, [rejectedMon, tueFull]),
    ).toHaveLength(0);

    // Pending opposite half does not block, but approved full day does
    expect(
      findBlockingOverlappingRequests(monSecondHalf, [monFirstHalf]),
    ).toHaveLength(0);
    expect(
      findBlockingOverlappingRequests(monSecondHalf, [monFull]),
    ).toHaveLength(1);
  });

  it("computes balances cleanly in 0.5-day increments without silently granting arbitrary balances", () => {
    expect(isHalfDayIncrement(0.5)).toBe(true);
    expect(isHalfDayIncrement(1.5)).toBe(true);
    expect(isHalfDayIncrement(1.25)).toBe(false);

    // Default leave types include Casual, Sick, Earned, Unpaid with 0 default allocation
    expect(DEFAULT_LEAVE_TYPES.map((t) => t.code)).toEqual([
      "casual",
      "sick",
      "earned",
      "unpaid",
    ]);
    for (const leaveType of DEFAULT_LEAVE_TYPES) {
      expect(leaveType.defaultDaysPerYear).toBe(0);
    }

    const summary = computeLeaveBalanceSummary({
      allocatedDays: 10,
      carriedForwardDays: 2.5,
      usedDays: 3.5,
      pendingDays: 1.5,
    });
    expect(summary).toEqual({
      allocatedDays: 10,
      carriedForwardDays: 2.5,
      totalEntitledDays: 12.5,
      usedDays: 3.5,
      pendingDays: 1.5,
      remainingDays: 9,
      availableDays: 7.5,
    });

    // Unallocated paid balance (0 days) blocks paid leave request
    expect(
      evaluateLeaveBalanceSufficiency({
        requiresBalance: true,
        requestedDays: 0.5,
        allocatedDays: 0,
        usedDays: 0,
      }),
    ).toEqual({
      allowed: false,
      requestedDays: 0.5,
      availableDays: 0,
      shortfallDays: 0.5,
    });

    // Sufficient balance with pending deduction
    expect(
      evaluateLeaveBalanceSufficiency({
        requiresBalance: true,
        requestedDays: 1.5,
        allocatedDays: 5,
        usedDays: 2.5,
        pendingDays: 1,
      }),
    ).toEqual({
      allowed: true,
      requestedDays: 1.5,
      availableDays: 1.5,
      shortfallDays: 0,
    });

    // Insufficient balance when pending requests consume remaining days
    expect(
      evaluateLeaveBalanceSufficiency({
        requiresBalance: true,
        requestedDays: 2,
        allocatedDays: 5,
        usedDays: 2.5,
        pendingDays: 1,
      }),
    ).toEqual({
      allowed: false,
      requestedDays: 2,
      availableDays: 1.5,
      shortfallDays: 0.5,
    });

    // Unpaid leave does not require a paid balance
    expect(
      evaluateLeaveBalanceSufficiency({
        requiresBalance: false,
        requestedDays: 3,
        allocatedDays: 0,
        usedDays: 0,
      }).allowed,
    ).toBe(true);
  });
});

describe("Priority 7.1: Leave migration SQL security & integrity invariants", () => {
  const sql = readFileSync(
    resolve(
      process.cwd(),
      "supabase/migrations/202611150007_leave_management.sql",
    ),
    "utf8",
  );

  it("creates leave_types, leave_balances, and leave_requests with strict RLS and no DELETE policies", () => {
    expect(sql).toContain("create table if not exists public.leave_types");
    expect(sql).toContain("create table if not exists public.leave_balances");
    expect(sql).toContain("create table if not exists public.leave_requests");

    expect(sql).toContain("alter table public.leave_types enable row level security");
    expect(sql).toContain("alter table public.leave_balances enable row level security");
    expect(sql).toContain("alter table public.leave_requests enable row level security");

    // Default deny DELETE across all leave tables
    expect(sql).not.toMatch(/for delete/i);
  });

  it("enforces Mon–Sat working days, half-day rules, advisory locking, atomic balances, and immutability in PostgreSQL", () => {
    expect(sql).toContain("extract(isodow from gs.day_ts) <> 7");
    expect(sql).toContain("Asia/Kolkata");
    expect(sql).toContain("duration_type = 'half_day'");
    expect(sql).toContain("total_days = 0.5");
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).toContain("for update");
    expect(sql).toContain("LEAVE_OVERLAP_CONFLICT");
    expect(sql).toContain("LEAVE_INSUFFICIENT_BALANCE");
    expect(sql).toContain("LEAVE_REQUEST_FINALIZED");
    expect(sql).toContain("LEAVE_PROFILE_SPOOFING_FORBIDDEN");
    expect(sql).toContain("LEAVE_SELF_APPROVAL_FORBIDDEN");
    expect(sql.match(/p\.auth_user_id is not null/g)?.length).toBe(2);
    expect(sql.match(/v_effective_reviewer_id/g)?.length).toBeGreaterThanOrEqual(4);
    expect(sql).toContain("LEAVE_ONLY_CANCEL_ALLOWED");
    expect(sql).toContain("LEAVE_USED_DAYS_SYSTEM_MANAGED");
    expect(sql).toContain("pg_trigger_depth() > 1");
    expect(sql).toContain("app.leave_balance_internal_sync");
    expect(sql).toContain("LEAVE_TYPE_BALANCE_MODE_IN_USE");
    expect(sql).toContain("leave_balances_no_negative_balance_check");
    expect(sql).toContain("revoke all on table public.leave_types, public.leave_balances, public.leave_requests from anon");
    expect(sql).toContain("revoke delete, truncate on table public.leave_types, public.leave_balances, public.leave_requests from authenticated");
    expect(sql).toContain("public.is_admin()");
    expect(sql).toContain("public.set_updated_at()");
  });
});
