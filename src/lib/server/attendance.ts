import "server-only";

import {
  addDaysToWorkDate,
  buildAttendanceSummary,
  computeDurationMinutes,
  formatWorkDateInTimezone,
  getOrgTimezone,
  type AttendanceLogRecord,
  type AttendanceSummaryMetrics,
} from "@/lib/attendance-utils";
import { ApiError } from "@/lib/server/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AdminAttendanceQuery,
  AttendanceCheckInInput,
  AttendanceCheckOutInput,
  AttendanceMeQuery,
  AttendanceWorkMode,
} from "@/lib/validation/attendance";

interface AttendanceLogRow {
  id: string;
  profile_id: string;
  work_date: string;
  check_in_at: string;
  check_out_at: string | null;
  total_minutes: number | null;
  work_mode: string | null;
  source: string | null;
  status: string | null;
  notes: string | null;
}

interface AdminAttendanceRow extends AttendanceLogRow {
  profiles?: {
    id: string;
    employee_id?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    designation?: string | null;
    department?: string | null;
    location?: string | null;
  } | null;
}

export interface MyAttendanceResponse {
  activeSession: AttendanceLogRecord | null;
  latestCompletedToday: AttendanceLogRecord | null;
  history: AttendanceLogRecord[];
  summary: AttendanceSummaryMetrics;
  defaultWorkMode: AttendanceWorkMode;
}

export interface AdminAttendanceEntry {
  id: string;
  profileId: string;
  employeeId: string | null;
  employeeName: string;
  designation: string;
  department: string;
  workDate: string;
  checkInAt: string;
  checkOutAt: string | null;
  totalMinutes: number | null;
  workMode: AttendanceWorkMode;
  status: "checked_in" | "checked_out";
  source: "web" | "admin";
}

export interface AdminAttendanceRegisterResponse {
  date: string;
  orgTimezone: string;
  presentCount: number;
  checkedInNowCount: number;
  totalActiveEmployees: number;
  entries: AdminAttendanceEntry[];
  count: number;
}

const ATTENDANCE_COLUMNS =
  "id, profile_id, work_date, check_in_at, check_out_at, total_minutes, work_mode, source, status, notes";

function normalizeWorkMode(value?: string | null): AttendanceWorkMode {
  const normalized = (value ?? "").toLowerCase();
  if (normalized === "remote" || normalized === "hybrid") return normalized;
  return "office";
}

function mapAttendanceRow(row: AttendanceLogRow): AttendanceLogRecord {
  return {
    id: row.id,
    profileId: row.profile_id,
    workDate: row.work_date,
    checkInAt: row.check_in_at,
    checkOutAt: row.check_out_at ?? null,
    totalMinutes:
      typeof row.total_minutes === "number" ? row.total_minutes : null,
    workMode: normalizeWorkMode(row.work_mode),
    source: row.source === "admin" ? "admin" : "web",
    status: row.status === "checked_out" ? "checked_out" : "checked_in",
    notes: row.notes ?? "",
  };
}

function handleAttendanceDbError(error: unknown): never {
  const code = (error as { code?: string })?.code;
  if (code === "42P01" || code === "PGRST205") {
    throw new ApiError(
      503,
      "Attendance storage is not initialized yet. Apply migration 202611150006_attendance_management.sql in Supabase.",
    );
  }
  if (code === "23505") {
    throw new ApiError(409, "You already have an active check-in session.");
  }
  if (code === "42501") {
    throw new ApiError(
      403,
      "You do not have permission to perform this attendance action.",
    );
  }
  throw error;
}

export async function getMyAttendance(
  profileId: string,
  profileWorkMode?: string | null,
  options?: Partial<AttendanceMeQuery>,
): Promise<MyAttendanceResponse> {
  const supabase = await createSupabaseServerClient();
  const timeZone = getOrgTimezone();
  const now = new Date();
  const todayWorkDate = formatWorkDateInTimezone(now, timeZone);
  const days = Math.min(Math.max(options?.days ?? 30, 1), 90);
  const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);
  const summaryFetchLimit = Math.min(Math.max(limit, days * 5), 500);
  const sinceDate = addDaysToWorkDate(todayWorkDate, -(days - 1));

  // Query active open shift (regardless of work_date, supporting overnight shifts)
  // and recent attendance history in parallel.
  const [openRes, historyRes] = await Promise.all([
    supabase
      .from("attendance_logs")
      .select(ATTENDANCE_COLUMNS)
      .eq("profile_id", profileId)
      .is("check_out_at", null)
      .order("check_in_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("attendance_logs")
      .select(ATTENDANCE_COLUMNS)
      .eq("profile_id", profileId)
      .gte("work_date", sinceDate)
      .order("work_date", { ascending: false })
      .order("check_in_at", { ascending: false })
      .limit(summaryFetchLimit),
  ]);

  if (openRes.error) handleAttendanceDbError(openRes.error);
  if (historyRes.error) handleAttendanceDbError(historyRes.error);

  const activeSession = openRes.data
    ? mapAttendanceRow(openRes.data as AttendanceLogRow)
    : null;
  const allRecent = ((historyRes.data ?? []) as AttendanceLogRow[]).map(
    mapAttendanceRow,
  );
  const latestCompletedToday =
    allRecent.find(
      (item) =>
        item.workDate === todayWorkDate && item.status === "checked_out",
    ) ?? null;

  const summary = buildAttendanceSummary(allRecent, activeSession, now, timeZone);

  return {
    activeSession,
    latestCompletedToday,
    history: allRecent.slice(0, limit),
    summary,
    defaultWorkMode: normalizeWorkMode(profileWorkMode),
  };
}

export async function checkInEmployee(
  profileId: string,
  input: AttendanceCheckInInput,
  fallbackWorkMode?: string | null,
): Promise<AttendanceLogRecord> {
  const supabase = await createSupabaseServerClient();
  const timeZone = getOrgTimezone();
  const now = new Date();
  const nowIso = now.toISOString();
  const workDate = formatWorkDateInTimezone(now, timeZone);

  // Fast pre-check before insert (DB partial unique index enforces concurrency safety)
  const { data: existingOpen, error: openError } = await supabase
    .from("attendance_logs")
    .select("id")
    .eq("profile_id", profileId)
    .is("check_out_at", null)
    .limit(1)
    .maybeSingle();

  if (openError) handleAttendanceDbError(openError);
  if (existingOpen) {
    throw new ApiError(409, "You are already checked in.");
  }

  const workMode = normalizeWorkMode(input.workMode ?? fallbackWorkMode);

  const { data, error } = await supabase
    .from("attendance_logs")
    .insert({
      profile_id: profileId,
      work_date: workDate,
      check_in_at: nowIso,
      check_out_at: null,
      total_minutes: null,
      work_mode: workMode,
      source: "web",
      status: "checked_in",
      notes: input.notes?.trim() ?? "",
    })
    .select(ATTENDANCE_COLUMNS)
    .single();

  if (error) handleAttendanceDbError(error);
  if (!data) throw new ApiError(500, "Could not record check-in.");

  return mapAttendanceRow(data as AttendanceLogRow);
}

export async function checkOutEmployee(
  profileId: string,
  input: AttendanceCheckOutInput,
): Promise<AttendanceLogRecord> {
  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  // Look up open shift by check_out_at IS NULL (supports overnight shifts seamlessly)
  const { data: openShift, error: findError } = await supabase
    .from("attendance_logs")
    .select(ATTENDANCE_COLUMNS)
    .eq("profile_id", profileId)
    .is("check_out_at", null)
    .order("check_in_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findError) handleAttendanceDbError(findError);
  if (!openShift) {
    throw new ApiError(409, "No active check-in session found to check out.");
  }

  const openRow = openShift as AttendanceLogRow;
  const checkInMs = new Date(openRow.check_in_at).getTime();
  const effectiveCheckOutIso = Number.isNaN(checkInMs)
    ? nowIso
    : new Date(Math.max(Date.now(), checkInMs)).toISOString();
  const totalMinutes = computeDurationMinutes(
    openRow.check_in_at,
    effectiveCheckOutIso,
  );

  const updatePayload: Record<string, unknown> = {
    check_out_at: effectiveCheckOutIso,
    total_minutes: totalMinutes,
    status: "checked_out",
  };
  if (input.notes !== undefined && input.notes.trim()) {
    updatePayload.notes = openRow.notes
      ? `${openRow.notes}\n${input.notes.trim()}`
      : input.notes.trim();
  }

  const { data, error } = await supabase
    .from("attendance_logs")
    .update(updatePayload)
    .eq("id", openRow.id)
    .eq("profile_id", profileId)
    .is("check_out_at", null)
    .select(ATTENDANCE_COLUMNS)
    .maybeSingle();

  if (error) handleAttendanceDbError(error);
  if (!data) {
    throw new ApiError(
      409,
      "This shift was already checked out. Please refresh your attendance status.",
    );
  }

  return mapAttendanceRow(data as AttendanceLogRow);
}

export async function listAdminAttendance(
  params?: Partial<AdminAttendanceQuery>,
): Promise<AdminAttendanceRegisterResponse> {
  const admin = createSupabaseAdminClient();
  const timeZone = getOrgTimezone();
  const targetDate =
    params?.date ?? formatWorkDateInTimezone(new Date(), timeZone);
  const limit = Math.min(Math.max(params?.limit ?? 50, 1), 100);
  const offset = Math.max(params?.offset ?? 0, 0);

  const [logsRes, distinctTodayRes, totalActiveRes] = await Promise.all([
    admin
      .from("attendance_logs")
      .select(
        `${ATTENDANCE_COLUMNS}, profiles:profile_id(id,employee_id,first_name,last_name,designation,department,location)`,
        { count: "exact" },
      )
      .eq("work_date", targetDate)
      .order("check_in_at", { ascending: false })
      .range(offset, offset + limit - 1),
    admin
      .from("attendance_logs")
      .select("profile_id, status")
      .eq("work_date", targetDate),
    admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .neq("employment_status", "archived"),
  ]);

  if (logsRes.error) handleAttendanceDbError(logsRes.error);
  if (distinctTodayRes.error) handleAttendanceDbError(distinctTodayRes.error);
  if (totalActiveRes.error) throw totalActiveRes.error;

  const presentProfileIds = new Set<string>();
  const checkedInNowProfileIds = new Set<string>();
  for (const row of (distinctTodayRes.data ?? []) as Array<{
    profile_id: string;
    status: string;
  }>) {
    presentProfileIds.add(row.profile_id);
    if (row.status === "checked_in") {
      checkedInNowProfileIds.add(row.profile_id);
    }
  }

  const entries: AdminAttendanceEntry[] = (
    (logsRes.data ?? []) as unknown as AdminAttendanceRow[]
  ).map((row) => {
    const profile = row.profiles;
    const employeeName = profile
      ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() ||
        "Employee"
      : "Employee";
    return {
      id: row.id,
      profileId: row.profile_id,
      employeeId: profile?.employee_id ?? null,
      employeeName,
      designation: profile?.designation?.trim() || "Team member",
      department: profile?.department?.trim() || "Unassigned",
      workDate: row.work_date,
      checkInAt: row.check_in_at,
      checkOutAt: row.check_out_at ?? null,
      totalMinutes:
        typeof row.total_minutes === "number" ? row.total_minutes : null,
      workMode: normalizeWorkMode(row.work_mode),
      status: row.status === "checked_out" ? "checked_out" : "checked_in",
      source: row.source === "admin" ? "admin" : "web",
    };
  });

  return {
    date: targetDate,
    orgTimezone: timeZone,
    presentCount: presentProfileIds.size,
    checkedInNowCount: checkedInNowProfileIds.size,
    totalActiveEmployees: totalActiveRes.count ?? 0,
    entries,
    count: logsRes.count ?? 0,
  };
}
