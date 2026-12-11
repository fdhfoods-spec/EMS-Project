import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildAttendanceSummary,
  computeDurationMinutes,
  formatWorkDateInTimezone,
  getOrgTimezone,
  type AttendanceLogRecord,
} from "@/lib/attendance-utils";

const {
  requireAuthenticatedProfileMock,
  requireAdminMock,
  createSupabaseServerClientMock,
  createSupabaseAdminClientMock,
} = vi.hoisted(() => ({
  requireAuthenticatedProfileMock: vi.fn(),
  requireAdminMock: vi.fn(),
  createSupabaseServerClientMock: vi.fn(),
  createSupabaseAdminClientMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/auth", () => ({
  requireAuthenticatedProfile: requireAuthenticatedProfileMock,
  requireAdmin: requireAdminMock,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: createSupabaseAdminClientMock,
}));

import { ApiError } from "@/lib/server/api";
import { GET as getMyAttendanceRoute } from "@/app/api/attendance/me/route";
import { POST as checkInRoute } from "@/app/api/attendance/check-in/route";
import { POST as checkOutRoute } from "@/app/api/attendance/check-out/route";
import { GET as adminAttendanceRoute } from "@/app/api/admin/attendance/route";

const EMPLOYEE_AUTH = {
  user: { id: "auth-emp-1", email: "dan@acme.com" },
  role: "employee" as const,
  profile: {
    id: "profile-emp-1",
    email: "dan@acme.com",
    firstName: "dan",
    lastName: "dan",
    employeeId: "EMP002",
    department: "Operations",
    designation: "Coordinator",
    location: "Mumbai",
    workMode: "hybrid",
    employmentStatus: "active",
    role: "employee" as const,
  },
};

describe("Priority 6 — Attendance Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("handles organization timezone dates (Asia/Kolkata default) and invalid timezone fallback", () => {
    expect(getOrgTimezone(null)).toBe("Asia/Kolkata");
    expect(getOrgTimezone("Invalid/Timezone")).toBe("Asia/Kolkata");
    expect(getOrgTimezone("UTC")).toBe("UTC");

    // 2026-12-10T20:00:00Z is already 2026-12-11 01:30 AM in Asia/Kolkata (+05:30)
    const utcLateNight = new Date("2026-12-10T20:00:00.000Z");
    expect(formatWorkDateInTimezone(utcLateNight, "UTC")).toBe("2026-12-10");
    expect(formatWorkDateInTimezone(utcLateNight, "Asia/Kolkata")).toBe(
      "2026-12-11",
    );
  });

  it("computes duration accurately including overnight shifts", () => {
    // Same-day 8h 30m shift
    expect(
      computeDurationMinutes(
        "2026-12-11T03:30:00.000Z",
        "2026-12-11T12:00:00.000Z",
      ),
    ).toBe(510);

    // Overnight shift: 10:00 PM IST -> 6:15 AM next day IST (8h 15m = 495 mins)
    expect(
      computeDurationMinutes(
        "2026-12-10T16:30:00.000Z",
        "2026-12-11T00:45:00.000Z",
      ),
    ).toBe(495);

    // Invalid / inverted timestamps clamp to 0
    expect(
      computeDurationMinutes(
        "2026-12-11T12:00:00.000Z",
        "2026-12-11T11:00:00.000Z",
      ),
    ).toBe(0);
  });

  it("aggregates real attendance summaries without fabricated records", () => {
    const now = new Date("2026-12-11T06:00:00.000Z"); // Friday in Asia/Kolkata
    const records: AttendanceLogRecord[] = [
      {
        id: "log-1",
        profileId: "profile-emp-1",
        workDate: "2026-12-10",
        checkInAt: "2026-12-10T03:30:00.000Z",
        checkOutAt: "2026-12-10T12:00:00.000Z",
        totalMinutes: 510,
        workMode: "office",
        source: "web",
        status: "checked_out",
        notes: "",
      },
      {
        id: "log-2",
        profileId: "profile-emp-1",
        workDate: "2026-12-11",
        checkInAt: "2026-12-11T03:30:00.000Z",
        checkOutAt: "2026-12-11T09:30:00.000Z",
        totalMinutes: 360,
        workMode: "hybrid",
        source: "web",
        status: "checked_out",
        notes: "",
      },
    ];

    const summary = buildAttendanceSummary(records, null, now, "Asia/Kolkata");
    expect(summary.todayWorkDate).toBe("2026-12-11");
    expect(summary.todayMinutes).toBe(360);
    expect(summary.presentDaysLast30).toBe(2);
    expect(summary.currentStreakDays).toBe(2);
    expect(summary.averageHoursLast30).toBe(7.3); // (510+360)/2/60 = 7.25 -> 7.3
    expect(summary.workModeBreakdown).toEqual({
      office: 1,
      hybrid: 1,
      remote: 0,
    });
    expect(summary.weekDays).toHaveLength(5);
    expect(summary.weekDays[3]).toMatchObject({
      label: "Thu",
      workDate: "2026-12-10",
      status: "present",
      hours: 8.5,
    });
    expect(summary.weekDays[4]).toMatchObject({
      label: "Fri",
      workDate: "2026-12-11",
      status: "present",
      hours: 6,
    });

    // Empty history produces clean zeroed summary
    const emptySummary = buildAttendanceSummary([], null, now, "Asia/Kolkata");
    expect(emptySummary.presentDaysLast30).toBe(0);
    expect(emptySummary.averageHoursLast30).toBe(0);
    expect(emptySummary.currentStreakDays).toBe(0);
  });

  it("rejects unauthenticated employee requests with 401 and non-admin register requests with 403", async () => {
    requireAuthenticatedProfileMock.mockRejectedValue(
      new ApiError(401, "Authentication required."),
    );
    requireAdminMock.mockRejectedValue(
      new ApiError(403, "Admin access required."),
    );

    expect(
      (await getMyAttendanceRoute(new Request("http://localhost/api/attendance/me"))).status,
    ).toBe(401);
    expect(
      (
        await checkInRoute(
          new Request("http://localhost/api/attendance/check-in", {
            method: "POST",
            body: JSON.stringify({ workMode: "hybrid" }),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await checkOutRoute(
          new Request("http://localhost/api/attendance/check-out", {
            method: "POST",
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await adminAttendanceRoute(
          new Request("http://localhost/api/admin/attendance"),
        )
      ).status,
    ).toBe(403);
  });

  it("rejects client-supplied timestamps or profileId in check-in/check-out payloads with 400", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

    const spoofedCheckIn = await checkInRoute(
      new Request("http://localhost/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "00000000-0000-4000-8000-000000000000",
          profileId: "other-profile-id",
          workDate: "2020-01-01",
          checkInAt: "2026-01-01T00:00:00Z",
          createdAt: "2020-01-01T00:00:00Z",
          updatedAt: "2020-01-01T00:00:00Z",
          workMode: "remote",
        }),
      }),
    );
    expect(spoofedCheckIn.status).toBe(400);

    const spoofedWorkDateOnly = await checkInRoute(
      new Request("http://localhost/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workDate: "2020-01-01",
          workMode: "office",
        }),
      }),
    );
    expect(spoofedWorkDateOnly.status).toBe(400);

    const spoofedCheckOut = await checkOutRoute(
      new Request("http://localhost/api/attendance/check-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkOutAt: "2026-12-11T23:59:59Z",
          totalMinutes: 999,
        }),
      }),
    );
    expect(spoofedCheckOut.status).toBe(400);
  });

  it("prevents duplicate check-ins with 409 Conflict (both pre-check and DB unique index 23505)", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

    // Case 1: Pre-check finds open shift
    createSupabaseServerClientMock.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: "open-shift-1" },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const dupRes = await checkInRoute(
      new Request("http://localhost/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workMode: "remote" }),
      }),
    );
    expect(dupRes.status).toBe(409);

    // Case 2: Concurrent insert hits Postgres partial unique index 23505
    createSupabaseServerClientMock.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: vi
                  .fn()
                  .mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: "23505", message: "duplicate key value" },
            }),
          }),
        }),
      }),
    });

    const raceRes = await checkInRoute(
      new Request("http://localhost/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workMode: "office" }),
      }),
    );
    expect(raceRes.status).toBe(409);
  });

  it("records check-in and checks out an overnight open shift with server-side duration calculation", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

    // Successful check-in
    const insertedPayloads: Array<Record<string, unknown>> = [];
    createSupabaseServerClientMock.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: vi
                  .fn()
                  .mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
        insert: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
          insertedPayloads.push(payload);
          return {
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: "shift-1", ...payload },
                error: null,
              }),
            }),
          };
        }),
      }),
    });

    const inRes = await checkInRoute(
      new Request("http://localhost/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workMode: "remote" }),
      }),
    );
    expect(inRes.status).toBe(201);
    expect(insertedPayloads[0]).toMatchObject({
      profile_id: "profile-emp-1",
      work_mode: "remote",
      source: "web",
      status: "checked_in",
      check_out_at: null,
    });

    // Overnight check-out (checked in 8 hours ago on previous work_date)
    const eightHoursAgo = new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString();
    const updatedPayloads: Array<Record<string, unknown>> = [];
    createSupabaseServerClientMock.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: "shift-overnight",
                      profile_id: "profile-emp-1",
                      work_date: "2026-12-10",
                      check_in_at: eightHoursAgo,
                      check_out_at: null,
                      total_minutes: null,
                      work_mode: "remote",
                      source: "web",
                      status: "checked_in",
                      notes: "",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
        update: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
          updatedPayloads.push(payload);
          return {
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                is: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: "shift-overnight",
                        profile_id: "profile-emp-1",
                        work_date: "2026-12-10",
                        check_in_at: eightHoursAgo,
                        ...payload,
                        work_mode: "remote",
                        source: "web",
                        notes: "",
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }),
      }),
    });

    const outRes = await checkOutRoute(
      new Request("http://localhost/api/attendance/check-out", {
        method: "POST",
      }),
    );
    expect(outRes.status).toBe(200);
    expect(updatedPayloads[0].status).toBe("checked_out");
    expect(updatedPayloads[0].total_minutes).toBeGreaterThanOrEqual(479);
    expect(updatedPayloads[0].total_minutes).toBeLessThanOrEqual(481);
  });

  it("removes fake Face ID, Geofence, and sessionStorage demo seeding from attendance UI & hook", () => {
    const hookSrc = readFileSync(
      path.join(process.cwd(), "src/hooks/use-attendance.tsx"),
      "utf8",
    );
    const heroSrc = readFileSync(
      path.join(process.cwd(), "src/components/workspace/attendance-hero.tsx"),
      "utf8",
    );
    const pageSrc = readFileSync(
      path.join(process.cwd(), "src/app/(workspace)/attendance/page.tsx"),
      "utf8",
    );

    expect(hookSrc).not.toContain("sessionStorage");
    expect(hookSrc).not.toContain("mock-data/attendance");
    expect(heroSrc).not.toContain("Face ID");
    expect(heroSrc).not.toContain("Geofence");
    expect(heroSrc).not.toContain("Preview check-in screen");
    expect(pageSrc).not.toContain("mock-data/attendance");
  });

  it("enforces strict DB-level checkout-only, immutability, consistency, and server-computed total_minutes in migration 0006", () => {
    const migrationSql = readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/202611150006_attendance_management.sql",
      ),
      "utf8",
    );

    // Table-level status/check_out_at/total_minutes consistency constraint
    expect(migrationSql).toContain(
      "attendance_logs_status_checkout_consistency_check",
    );
    expect(migrationSql).toContain(
      "(status = 'checked_in' and check_out_at is null and total_minutes is null)",
    );
    expect(migrationSql).toContain(
      "(status = 'checked_out' and check_out_at is not null and total_minutes is not null)",
    );

    // BEFORE INSERT trigger prevents employees from spoofing id, work_date, check_in_at, created_at, updated_at, status, source
    expect(migrationSql).toContain("enforce_attendance_insert_integrity");
    expect(migrationSql).toContain("v_org_tz text := 'Asia/Kolkata';");
    expect(migrationSql).toContain("current_setting('app.org_timezone', true)");
    expect(migrationSql).toContain("new.id := gen_random_uuid();");
    expect(migrationSql).toContain("new.check_in_at := now();");
    expect(migrationSql).toContain(
      "new.work_date := (new.check_in_at at time zone v_org_tz)::date;",
    );
    expect(migrationSql).toContain("new.created_at := new.check_in_at;");
    expect(migrationSql).toContain("new.updated_at := new.check_in_at;");

    // BEFORE UPDATE trigger blocks modifying work_mode, profile_id, work_date, check_in_at, source, id, created_at
    expect(migrationSql).toContain("new.work_mode is distinct from old.work_mode");
    expect(migrationSql).toContain("new.profile_id is distinct from old.profile_id");
    expect(migrationSql).toContain("new.work_date is distinct from old.work_date");
    expect(migrationSql).toContain("new.check_in_at is distinct from old.check_in_at");
    expect(migrationSql).toContain("new.source is distinct from old.source");
    expect(migrationSql).toContain("ATTENDANCE_HISTORY_IMMUTABLE");
    expect(migrationSql).toContain("ATTENDANCE_ONLY_CHECKOUT_ALLOWED");

    // Server/database timestamp & duration computation
    expect(migrationSql).toContain("new.check_out_at := greatest(now(), old.check_in_at);");
    expect(migrationSql).toContain(
      "floor(extract(epoch from (new.check_out_at - old.check_in_at)) / 60)::integer",
    );

    // Tightened UPDATE RLS WITH CHECK for employees while preserving public.is_admin()
    expect(migrationSql).toContain("status = 'checked_out'");
    expect(migrationSql).toContain("and total_minutes is not null");
    expect(migrationSql).toContain("public.is_admin()");
  });

  it("maps PostgreSQL 42501 trigger rejection to HTTP 403 on check-out", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

    createSupabaseServerClientMock.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: "shift-1",
                      profile_id: "profile-emp-1",
                      work_date: "2026-12-11",
                      check_in_at: new Date().toISOString(),
                      check_out_at: null,
                      total_minutes: null,
                      work_mode: "office",
                      source: "web",
                      status: "checked_in",
                      notes: "",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: null,
                    error: {
                      code: "42501",
                      message: "ATTENDANCE_PROTECTED_FIELD_CHANGE_FORBIDDEN",
                    },
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const res = await checkOutRoute(
      new Request("http://localhost/api/attendance/check-out", {
        method: "POST",
      }),
    );
    expect(res.status).toBe(403);
  });

  it("clamps checkout timestamp safely against minor app/DB clock skew and keeps quickActions honest", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(EMPLOYEE_AUTH);

    const slightlyFutureCheckIn = new Date(Date.now() + 5_000).toISOString();
    const capturedUpdates: Array<Record<string, unknown>> = [];

    createSupabaseServerClientMock.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: "shift-skew",
                      profile_id: "profile-emp-1",
                      work_date: "2026-12-11",
                      check_in_at: slightlyFutureCheckIn,
                      check_out_at: null,
                      total_minutes: null,
                      work_mode: "office",
                      source: "web",
                      status: "checked_in",
                      notes: "",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
        update: vi.fn().mockImplementation((payload: Record<string, unknown>) => {
          capturedUpdates.push(payload);
          return {
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                is: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: "shift-skew",
                        profile_id: "profile-emp-1",
                        work_date: "2026-12-11",
                        check_in_at: slightlyFutureCheckIn,
                        ...payload,
                        work_mode: "office",
                        source: "web",
                        notes: "",
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }),
      }),
    });

    const res = await checkOutRoute(
      new Request("http://localhost/api/attendance/check-out", {
        method: "POST",
      }),
    );
    expect(res.status).toBe(200);
    expect(
      new Date(capturedUpdates[0].check_out_at as string).getTime(),
    ).toBeGreaterThanOrEqual(new Date(slightlyFutureCheckIn).getTime());
    expect(capturedUpdates[0].total_minutes).toBe(0);

    const constantsSrc = readFileSync(
      path.join(process.cwd(), "src/lib/constants.ts"),
      "utf8",
    );
    expect(constantsSrc).not.toContain("Face ID · 2 seconds");
    expect(constantsSrc).not.toContain("2 days available");
  });
});
