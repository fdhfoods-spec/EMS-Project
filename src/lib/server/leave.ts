import "server-only";

import { getOrgTimezone } from "@/lib/attendance-utils";
import {
  calculateLeaveDays,
  computeLeaveBalanceSummary,
  getOrgCurrentYear,
  normalizeHalfDayNumber,
  type HalfDayPeriod,
  type LeaveDurationType,
  type LeaveRequestStatus,
} from "@/lib/leave-utils";
import { ApiError } from "@/lib/server/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AdminCreateLeaveTypeInput,
  AdminLeaveBalancesQuery,
  AdminLeaveQuery,
  AdminLeaveTypesQuery,
  AdminUpdateLeaveRequestInput,
  AdminUpdateLeaveTypeInput,
  AdminUpsertLeaveBalanceInput,
  CreateLeaveRequestInput,
  LeaveMeQuery,
} from "@/lib/validation/leave";

interface LeaveTypeRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  default_days_per_year: number | string;
  is_paid: boolean;
  requires_balance: boolean;
  allow_half_day: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface LeaveBalanceRow {
  id: string;
  profile_id: string;
  leave_type_id: string;
  year: number;
  allocated_days: number | string;
  carried_forward_days: number | string;
  used_days: number | string;
  created_at: string;
  updated_at: string;
}

interface LeaveRequestRow {
  id: string;
  profile_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  duration_type: string;
  half_day_period: string | null;
  total_days: number | string;
  reason: string | null;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  reviewer_comment: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileSummaryRow {
  id: string;
  employee_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  department: string | null;
  designation: string | null;
  employment_status: string | null;
  account_status: string | null;
}

export interface LeaveTypeRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultDaysPerYear: number;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalanceRecord {
  id: string | null;
  profileId: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
  year: number;
  allocatedDays: number;
  carriedForwardDays: number;
  totalEntitledDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  availableDays: number;
  hasExplicitAllocation: boolean;
}

export interface LeaveRequestRecord {
  id: string;
  profileId: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  isPaid: boolean;
  requiresBalance: boolean;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  halfDayPeriod: HalfDayPeriod | null;
  totalDays: number;
  reason: string;
  status: LeaveRequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewerComment: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLeaveRequestRecord extends LeaveRequestRecord {
  employeeId: string | null;
  employeeName: string;
  employeeEmail: string;
  department: string;
  designation: string;
  reviewerName: string | null;
}

export interface AdminLeaveBalanceRecord extends LeaveBalanceRecord {
  employeeId: string | null;
  employeeName: string;
  employeeEmail: string;
  department: string;
  designation: string;
}

export interface MyLeaveResponse {
  year: number;
  orgTimezone: string;
  leaveTypes: LeaveTypeRecord[];
  balances: LeaveBalanceRecord[];
  requests: LeaveRequestRecord[];
}

export interface AdminLeaveListResponse {
  year: number | null;
  orgTimezone: string;
  requests: AdminLeaveRequestRecord[];
  count: number;
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  cancelledCount: number;
}

export interface AdminLeaveBalancesResponse {
  year: number;
  balances: AdminLeaveBalanceRecord[];
  count: number;
  totalCount: number;
}

const LEAVE_TYPE_COLUMNS =
  "id, code, name, description, default_days_per_year, is_paid, requires_balance, allow_half_day, is_active, created_at, updated_at";

const LEAVE_BALANCE_COLUMNS =
  "id, profile_id, leave_type_id, year, allocated_days, carried_forward_days, used_days, created_at, updated_at";

const LEAVE_REQUEST_COLUMNS =
  "id, profile_id, leave_type_id, start_date, end_date, duration_type, half_day_period, total_days, reason, status, reviewed_by, reviewed_at, reviewer_comment, created_at, updated_at";

const PROFILE_SUMMARY_COLUMNS =
  "id, employee_id, first_name, last_name, email, department, designation, employment_status, account_status";

function toHalfDayNumber(value: number | string | null | undefined): number {
  if (typeof value === "number") return normalizeHalfDayNumber(value);
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return normalizeHalfDayNumber(parsed);
  }
  return 0;
}

function formatProfileName(profile?: ProfileSummaryRow | null): string {
  if (!profile) return "Unknown employee";
  const full = `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim();
  return full || profile.email || "Unknown employee";
}

function mapLeaveTypeRow(row: LeaveTypeRow): LeaveTypeRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    defaultDaysPerYear: toHalfDayNumber(row.default_days_per_year),
    isPaid: Boolean(row.is_paid),
    requiresBalance: Boolean(row.requires_balance),
    allowHalfDay: Boolean(row.allow_half_day),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapLeaveRequestRow(
  row: LeaveRequestRow,
  leaveType?: LeaveTypeRecord | null,
): LeaveRequestRecord {
  const durationType: LeaveDurationType =
    row.duration_type === "half_day" ? "half_day" : "full_day";
  const halfDayPeriod: HalfDayPeriod | null =
    row.half_day_period === "first_half" || row.half_day_period === "second_half"
      ? row.half_day_period
      : null;
  const status: LeaveRequestStatus =
    row.status === "approved" ||
    row.status === "rejected" ||
    row.status === "cancelled"
      ? row.status
      : "pending";

  return {
    id: row.id,
    profileId: row.profile_id,
    leaveTypeId: row.leave_type_id,
    leaveTypeCode: leaveType?.code ?? "unknown",
    leaveTypeName: leaveType?.name ?? "Leave",
    isPaid: leaveType?.isPaid ?? true,
    requiresBalance: leaveType?.requiresBalance ?? true,
    startDate: row.start_date,
    endDate: row.end_date,
    durationType,
    halfDayPeriod,
    totalDays: toHalfDayNumber(row.total_days),
    reason: row.reason ?? "",
    status,
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: row.reviewed_at ?? null,
    reviewerComment: row.reviewer_comment ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Maps PostgreSQL trigger / constraint / RLS errors to safe, client-facing ApiErrors
 * without ever exposing SQL internals or schema details.
 */
export function mapLeaveDbError(error: unknown): never {
  if (error instanceof ApiError) throw error;

  const pgError = error as { code?: string; message?: string } | null;
  const code = pgError?.code ?? "";
  const message = pgError?.message ?? "";

  if (message.includes("LEAVE_OVERLAP_CONFLICT") || code === "23P01") {
    throw new ApiError(
      409,
      "This leave request overlaps with an existing pending or approved leave request.",
    );
  }
  if (message.includes("LEAVE_INSUFFICIENT_BALANCE")) {
    throw new ApiError(
      409,
      "Insufficient leave balance for the requested leave type and dates.",
    );
  }
  if (message.includes("LEAVE_NEGATIVE_BALANCE_FORBIDDEN")) {
    throw new ApiError(
      409,
      "Allocated and carried-forward days cannot be less than already used days.",
    );
  }
  if (message.includes("LEAVE_SELF_APPROVAL_FORBIDDEN")) {
    throw new ApiError(
      403,
      "Another active admin must approve your leave request.",
    );
  }
  if (
    message.includes("LEAVE_REQUEST_FINALIZED") ||
    message.includes("LEAVE_INVALID_STATUS_TRANSITION")
  ) {
    throw new ApiError(
      409,
      "This leave request cannot be transitioned to the requested status.",
    );
  }
  if (message.includes("LEAVE_ONLY_CANCEL_ALLOWED")) {
    throw new ApiError(
      403,
      "Employees may only cancel their own pending leave requests.",
    );
  }
  if (message.includes("LEAVE_USED_DAYS_SYSTEM_MANAGED")) {
    throw new ApiError(
      403,
      "Used leave days are managed automatically by approved requests and cancellations.",
    );
  }
  if (message.includes("LEAVE_TYPE_BALANCE_MODE_IN_USE")) {
    throw new ApiError(
      409,
      "Cannot change balance tracking for a leave type that already has leave requests.",
    );
  }
  if (message.includes("LEAVE_TYPE_IDENTITY_IMMUTABLE")) {
    throw new ApiError(400, "Leave type code cannot be changed after creation.");
  }
  if (message.includes("LEAVE_PROFILE_INACTIVE")) {
    throw new ApiError(403, "Employee account is inactive or disabled.");
  }
  if (
    message.includes("LEAVE_PROFILE_SPOOFING_FORBIDDEN") ||
    message.includes("LEAVE_PROTECTED_FIELD_CHANGE_FORBIDDEN")
  ) {
    throw new ApiError(403, "You are not permitted to perform this action.");
  }
  if (message.includes("LEAVE_TYPE_INACTIVE")) {
    throw new ApiError(400, "Selected leave type is not active.");
  }
  if (message.includes("LEAVE_HALF_DAY_NOT_ALLOWED")) {
    throw new ApiError(
      400,
      "Half-day requests are not enabled for this leave type.",
    );
  }
  if (
    message.includes("LEAVE_HALF_DAY_SINGLE_DATE_REQUIRED") ||
    message.includes("LEAVE_HALF_DAY_PERIOD_REQUIRED") ||
    message.includes("LEAVE_FULL_DAY_MUST_NOT_SPECIFY_HALF_PERIOD") ||
    message.includes("LEAVE_NO_WORKING_DAYS") ||
    message.includes("LEAVE_CROSS_YEAR_NOT_ALLOWED") ||
    message.includes("LEAVE_INVALID_DATE_RANGE") ||
    message.includes("LEAVE_DATES_REQUIRED")
  ) {
    throw new ApiError(400, "Invalid leave date range or duration selection.");
  }
  if (code === "23505") {
    throw new ApiError(409, "A conflicting leave record already exists.");
  }
  if (code === "23503") {
    throw new ApiError(404, "Referenced employee or leave type was not found.");
  }
  if (code === "23514") {
    throw new ApiError(400, "Leave request failed data validation rules.");
  }
  if (code === "42501") {
    throw new ApiError(403, "You do not have permission to perform this action.");
  }
  if (code === "42P01") {
    throw new ApiError(
      503,
      "Leave management tables are not initialized yet.",
    );
  }

  throw error;
}

// -----------------------------------------------------------------------------
// Employee self-service functions (user-scoped RLS client)
// -----------------------------------------------------------------------------

export async function getMyLeaveData(
  profileId: string,
  query: Partial<LeaveMeQuery> = {},
): Promise<MyLeaveResponse> {
  const supabase = await createSupabaseServerClient();
  const orgTimezone = getOrgTimezone();
  const year = query.year ?? getOrgCurrentYear(new Date(), orgTimezone);
  const limit = query.limit ?? 50;

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  const [typesRes, balancesRes, requestsRes, pendingRes] = await Promise.all([
    supabase
      .from("leave_types")
      .select(LEAVE_TYPE_COLUMNS)
      .order("name", { ascending: true }),
    supabase
      .from("leave_balances")
      .select(LEAVE_BALANCE_COLUMNS)
      .eq("profile_id", profileId)
      .eq("year", year),
    supabase
      .from("leave_requests")
      .select(LEAVE_REQUEST_COLUMNS)
      .eq("profile_id", profileId)
      .order("start_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("leave_requests")
      .select("leave_type_id, total_days")
      .eq("profile_id", profileId)
      .eq("status", "pending")
      .gte("start_date", yearStart)
      .lte("start_date", yearEnd),
  ]);

  if (typesRes.error) mapLeaveDbError(typesRes.error);
  if (balancesRes.error) mapLeaveDbError(balancesRes.error);
  if (requestsRes.error) mapLeaveDbError(requestsRes.error);
  if (pendingRes.error) mapLeaveDbError(pendingRes.error);

  const allTypes = ((typesRes.data ?? []) as LeaveTypeRow[]).map(mapLeaveTypeRow);
  const activeTypes = allTypes.filter((type) => type.isActive);
  const typeById = new Map(allTypes.map((type) => [type.id, type]));

  const pendingHalfByType = new Map<string, number>();
  for (const row of (pendingRes.data ?? []) as Array<{
    leave_type_id: string;
    total_days: number | string;
  }>) {
    const prev = pendingHalfByType.get(row.leave_type_id) ?? 0;
    pendingHalfByType.set(
      row.leave_type_id,
      prev + Math.round(toHalfDayNumber(row.total_days) * 2),
    );
  }

  const balanceRowByTypeId = new Map(
    ((balancesRes.data ?? []) as LeaveBalanceRow[]).map((row) => [
      row.leave_type_id,
      row,
    ]),
  );

  const balanceTypeIds = new Set<string>([
    ...activeTypes.map((type) => type.id),
    ...balanceRowByTypeId.keys(),
  ]);

  const balances: LeaveBalanceRecord[] = Array.from(balanceTypeIds)
    .map((leaveTypeId) => {
      const leaveType = typeById.get(leaveTypeId);
      if (!leaveType) return null;
      const row = balanceRowByTypeId.get(leaveTypeId);
      const pendingDays = (pendingHalfByType.get(leaveTypeId) ?? 0) / 2;
      const summary = computeLeaveBalanceSummary({
        allocatedDays: row ? toHalfDayNumber(row.allocated_days) : 0,
        carriedForwardDays: row ? toHalfDayNumber(row.carried_forward_days) : 0,
        usedDays: row ? toHalfDayNumber(row.used_days) : 0,
        pendingDays,
      });

      return {
        id: row?.id ?? null,
        profileId,
        leaveTypeId: leaveType.id,
        leaveTypeCode: leaveType.code,
        leaveTypeName: leaveType.name,
        isPaid: leaveType.isPaid,
        requiresBalance: leaveType.requiresBalance,
        allowHalfDay: leaveType.allowHalfDay,
        year,
        ...summary,
        hasExplicitAllocation: Boolean(row),
      } satisfies LeaveBalanceRecord;
    })
    .filter((item): item is LeaveBalanceRecord => item !== null)
    .sort((a, b) => a.leaveTypeName.localeCompare(b.leaveTypeName));

  const requests = ((requestsRes.data ?? []) as LeaveRequestRow[]).map((row) =>
    mapLeaveRequestRow(row, typeById.get(row.leave_type_id)),
  );

  return {
    year,
    orgTimezone,
    leaveTypes: activeTypes,
    balances,
    requests,
  };
}

export async function createMyLeaveRequest(
  profileId: string,
  input: CreateLeaveRequestInput,
): Promise<LeaveRequestRecord> {
  const supabase = await createSupabaseServerClient();

  // Compute leave days server-side (Mon–Sat; Sunday excluded; half-day = 0.5).
  let calculated;
  try {
    calculated = calculateLeaveDays({
      startDate: input.startDate,
      endDate: input.endDate,
      durationType: input.durationType,
      halfDayPeriod: input.durationType === "half_day" ? input.halfDayPeriod : null,
    });
  } catch (error) {
    throw new ApiError(
      400,
      error instanceof Error ? error.message : "Invalid leave dates.",
    );
  }

  // Verify active leave type before insert for clear error messages.
  const { data: leaveTypeRow, error: typeError } = await supabase
    .from("leave_types")
    .select(LEAVE_TYPE_COLUMNS)
    .eq("id", input.leaveTypeId)
    .maybeSingle();

  if (typeError) mapLeaveDbError(typeError);
  if (!leaveTypeRow) {
    throw new ApiError(404, "Selected leave type was not found.");
  }
  const leaveType = mapLeaveTypeRow(leaveTypeRow as LeaveTypeRow);
  if (!leaveType.isActive) {
    throw new ApiError(400, "Selected leave type is not active.");
  }
  if (input.durationType === "half_day" && !leaveType.allowHalfDay) {
    throw new ApiError(
      400,
      "Half-day requests are not enabled for this leave type.",
    );
  }

  // Insert via user-scoped RLS client; DB BEFORE INSERT trigger independently
  // recomputes total_days, enforces status='pending', checks overlaps, and verifies balance.
  const { data: inserted, error: insertError } = await supabase
    .from("leave_requests")
    .insert({
      profile_id: profileId,
      leave_type_id: input.leaveTypeId,
      start_date: input.startDate,
      end_date: input.endDate,
      duration_type: input.durationType,
      half_day_period:
        input.durationType === "half_day" ? (input.halfDayPeriod ?? null) : null,
      total_days: calculated.totalDays,
      reason: input.reason ?? "",
      status: "pending",
    })
    .select(LEAVE_REQUEST_COLUMNS)
    .single();

  if (insertError) mapLeaveDbError(insertError);

  return mapLeaveRequestRow(inserted as LeaveRequestRow, leaveType);
}

export async function cancelMyLeaveRequest(
  profileId: string,
  requestId: string,
): Promise<LeaveRequestRecord> {
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("leave_requests")
    .select(LEAVE_REQUEST_COLUMNS)
    .eq("id", requestId)
    .eq("profile_id", profileId)
    .maybeSingle();

  if (fetchError) mapLeaveDbError(fetchError);
  if (!existing) {
    throw new ApiError(404, "Leave request not found.");
  }

  const existingRow = existing as LeaveRequestRow;
  if (existingRow.status !== "pending") {
    throw new ApiError(409, "Only pending leave requests can be cancelled.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("leave_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("profile_id", profileId)
    .eq("status", "pending")
    .select(LEAVE_REQUEST_COLUMNS)
    .maybeSingle();

  if (updateError) mapLeaveDbError(updateError);
  if (!updated) {
    throw new ApiError(409, "This leave request is no longer pending.");
  }

  const updatedRow = updated as LeaveRequestRow;
  const { data: leaveTypeRow } = await supabase
    .from("leave_types")
    .select(LEAVE_TYPE_COLUMNS)
    .eq("id", updatedRow.leave_type_id)
    .maybeSingle();

  return mapLeaveRequestRow(
    updatedRow,
    leaveTypeRow ? mapLeaveTypeRow(leaveTypeRow as LeaveTypeRow) : null,
  );
}

// -----------------------------------------------------------------------------
// Admin leave management functions (user-scoped admin RLS client)
// -----------------------------------------------------------------------------

export async function listAdminLeaveRequests(
  query: Partial<AdminLeaveQuery> = {},
): Promise<AdminLeaveListResponse> {
  const supabase = await createSupabaseServerClient();
  const orgTimezone = getOrgTimezone();
  const status = query.status ?? "all";
  const year = query.year ?? null;
  const limit = query.limit ?? 50;
  const offset = query.offset ?? 0;

  let reqQuery = supabase
    .from("leave_requests")
    .select(LEAVE_REQUEST_COLUMNS)
    .order("created_at", { ascending: false });

  if (year !== null) {
    reqQuery = reqQuery
      .gte("start_date", `${year}-01-01`)
      .lte("start_date", `${year}-12-31`);
  }
  if (query.profileId) {
    reqQuery = reqQuery.eq("profile_id", query.profileId);
  }
  if (query.leaveTypeId) {
    reqQuery = reqQuery.eq("leave_type_id", query.leaveTypeId);
  }

  const [requestsRes, typesRes] = await Promise.all([
    reqQuery,
    supabase.from("leave_types").select(LEAVE_TYPE_COLUMNS),
  ]);

  if (requestsRes.error) mapLeaveDbError(requestsRes.error);
  if (typesRes.error) mapLeaveDbError(typesRes.error);

  const allRows = (requestsRes.data ?? []) as LeaveRequestRow[];
  const typeById = new Map(
    ((typesRes.data ?? []) as LeaveTypeRow[])
      .map(mapLeaveTypeRow)
      .map((t) => [t.id, t]),
  );

  const profileIds = Array.from(
    new Set(
      allRows.flatMap((row) =>
        row.reviewed_by ? [row.profile_id, row.reviewed_by] : [row.profile_id],
      ),
    ),
  );

  const profileById = new Map<string, ProfileSummaryRow>();
  if (profileIds.length > 0) {
    const { data: profilesData, error: profilesError } = await supabase
      .from("profiles")
      .select(PROFILE_SUMMARY_COLUMNS)
      .in("id", profileIds);

    if (profilesError) mapLeaveDbError(profilesError);
    for (const profile of (profilesData ?? []) as ProfileSummaryRow[]) {
      profileById.set(profile.id, profile);
    }
  }

  const enrichedAll: AdminLeaveRequestRecord[] = allRows.map((row) => {
    const base = mapLeaveRequestRow(row, typeById.get(row.leave_type_id));
    const employee = profileById.get(row.profile_id);
    const reviewer = row.reviewed_by ? profileById.get(row.reviewed_by) : null;

    return {
      ...base,
      employeeId: employee?.employee_id ?? null,
      employeeName: formatProfileName(employee),
      employeeEmail: employee?.email ?? "",
      department: employee?.department?.trim() || "Unassigned",
      designation: employee?.designation?.trim() || "Team member",
      reviewerName: reviewer ? formatProfileName(reviewer) : null,
    };
  });

  // Apply non-status filters (department, search) before counting status buckets.
  const deptFilter = query.department?.trim().toLowerCase() || "";
  const searchFilter = query.search?.trim().toLowerCase() || "";

  const scoped = enrichedAll.filter((entry) => {
    if (deptFilter && entry.department.toLowerCase() !== deptFilter) {
      return false;
    }
    if (searchFilter) {
      const haystack = [
        entry.employeeName,
        entry.employeeEmail,
        entry.employeeId ?? "",
        entry.department,
        entry.leaveTypeName,
        entry.reason,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(searchFilter)) return false;
    }
    return true;
  });

  let pendingCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;
  let cancelledCount = 0;
  for (const item of scoped) {
    if (item.status === "pending") pendingCount += 1;
    else if (item.status === "approved") approvedCount += 1;
    else if (item.status === "rejected") rejectedCount += 1;
    else if (item.status === "cancelled") cancelledCount += 1;
  }

  const filtered =
    status === "all"
      ? scoped
      : scoped.filter((item) => item.status === status);
  const paginated = filtered.slice(offset, offset + limit);

  return {
    year,
    orgTimezone,
    requests: paginated,
    count: paginated.length,
    totalCount: filtered.length,
    pendingCount,
    approvedCount,
    rejectedCount,
    cancelledCount,
  };
}

export async function updateAdminLeaveRequest(
  requestId: string,
  input: AdminUpdateLeaveRequestInput,
): Promise<AdminLeaveRequestRecord> {
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("leave_requests")
    .select(LEAVE_REQUEST_COLUMNS)
    .eq("id", requestId)
    .maybeSingle();

  if (fetchError) mapLeaveDbError(fetchError);
  if (!existing) {
    throw new ApiError(404, "Leave request not found.");
  }

  const current = existing as LeaveRequestRow;
  if (current.status === "rejected" || current.status === "cancelled") {
    throw new ApiError(409, "Finalized leave requests cannot be modified.");
  }
  if (current.status === "approved" && input.status !== "cancelled") {
    throw new ApiError(
      409,
      "Approved leave requests can only be cancelled.",
    );
  }

  const trimmedComment = (input.reviewerComment ?? "").trim();
  if (input.status === "rejected" && !trimmedComment) {
    throw new ApiError(
      400,
      "A reviewer comment is required when rejecting a leave request.",
    );
  }
  if (
    current.status === "approved" &&
    input.status === "cancelled" &&
    !trimmedComment
  ) {
    throw new ApiError(
      400,
      "An explanatory reviewer comment is required when cancelling an approved leave request.",
    );
  }

  // Update via user-scoped admin JWT so PostgreSQL BEFORE UPDATE trigger
  // enforces self-approval, overlap, atomic balance deduction/restoration,
  // and records auth.uid() in audit_logs.
  const { data: updated, error: updateError } = await supabase
    .from("leave_requests")
    .update({
      status: input.status,
      reviewer_comment: trimmedComment,
    })
    .eq("id", requestId)
    .eq("status", current.status)
    .select(LEAVE_REQUEST_COLUMNS)
    .maybeSingle();

  if (updateError) mapLeaveDbError(updateError);
  if (!updated) {
    throw new ApiError(
      409,
      "This leave request was updated concurrently. Please refresh and try again.",
    );
  }

  const updatedRow = updated as LeaveRequestRow;
  const profileIds = updatedRow.reviewed_by
    ? Array.from(new Set([updatedRow.profile_id, updatedRow.reviewed_by]))
    : [updatedRow.profile_id];

  const [typeRes, profilesRes] = await Promise.all([
    supabase
      .from("leave_types")
      .select(LEAVE_TYPE_COLUMNS)
      .eq("id", updatedRow.leave_type_id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select(PROFILE_SUMMARY_COLUMNS)
      .in("id", profileIds),
  ]);

  const leaveType = typeRes.data
    ? mapLeaveTypeRow(typeRes.data as LeaveTypeRow)
    : null;
  const profileById = new Map(
    ((profilesRes.data ?? []) as ProfileSummaryRow[]).map((p) => [p.id, p]),
  );
  const employee = profileById.get(updatedRow.profile_id);
  const reviewer = updatedRow.reviewed_by
    ? profileById.get(updatedRow.reviewed_by)
    : null;

  return {
    ...mapLeaveRequestRow(updatedRow, leaveType),
    employeeId: employee?.employee_id ?? null,
    employeeName: formatProfileName(employee),
    employeeEmail: employee?.email ?? "",
    department: employee?.department?.trim() || "Unassigned",
    designation: employee?.designation?.trim() || "Team member",
    reviewerName: reviewer ? formatProfileName(reviewer) : null,
  };
}

export async function listAdminLeaveBalances(
  query: Partial<AdminLeaveBalancesQuery> = {},
): Promise<AdminLeaveBalancesResponse> {
  const supabase = await createSupabaseServerClient();
  const year = query.year ?? getOrgCurrentYear();
  const limit = query.limit ?? 100;
  const offset = query.offset ?? 0;

  let balanceQuery = supabase
    .from("leave_balances")
    .select(LEAVE_BALANCE_COLUMNS)
    .eq("year", year)
    .order("updated_at", { ascending: false });

  if (query.profileId) {
    balanceQuery = balanceQuery.eq("profile_id", query.profileId);
  }
  if (query.leaveTypeId) {
    balanceQuery = balanceQuery.eq("leave_type_id", query.leaveTypeId);
  }

  let pendingQuery = supabase
    .from("leave_requests")
    .select("profile_id, leave_type_id, total_days")
    .eq("status", "pending")
    .gte("start_date", `${year}-01-01`)
    .lte("start_date", `${year}-12-31`);

  if (query.profileId) {
    pendingQuery = pendingQuery.eq("profile_id", query.profileId);
  }
  if (query.leaveTypeId) {
    pendingQuery = pendingQuery.eq("leave_type_id", query.leaveTypeId);
  }

  const [balancesRes, typesRes, pendingRes] = await Promise.all([
    balanceQuery,
    supabase.from("leave_types").select(LEAVE_TYPE_COLUMNS),
    pendingQuery,
  ]);

  if (balancesRes.error) mapLeaveDbError(balancesRes.error);
  if (typesRes.error) mapLeaveDbError(typesRes.error);
  if (pendingRes.error) mapLeaveDbError(pendingRes.error);

  const rows = (balancesRes.data ?? []) as LeaveBalanceRow[];
  const typeById = new Map(
    ((typesRes.data ?? []) as LeaveTypeRow[])
      .map(mapLeaveTypeRow)
      .map((t) => [t.id, t]),
  );

  const pendingHalfByKey = new Map<string, number>();
  for (const req of (pendingRes.data ?? []) as Array<{
    profile_id: string;
    leave_type_id: string;
    total_days: number | string;
  }>) {
    const key = `${req.profile_id}:${req.leave_type_id}`;
    pendingHalfByKey.set(
      key,
      (pendingHalfByKey.get(key) ?? 0) +
        Math.round(toHalfDayNumber(req.total_days) * 2),
    );
  }

  const profileIds = Array.from(new Set(rows.map((row) => row.profile_id)));
  const profileById = new Map<string, ProfileSummaryRow>();
  if (profileIds.length > 0) {
    const { data: profilesData, error: profilesError } = await supabase
      .from("profiles")
      .select(PROFILE_SUMMARY_COLUMNS)
      .in("id", profileIds);
    if (profilesError) mapLeaveDbError(profilesError);
    for (const profile of (profilesData ?? []) as ProfileSummaryRow[]) {
      profileById.set(profile.id, profile);
    }
  }

  const enriched: AdminLeaveBalanceRecord[] = rows.map((row) => {
    const leaveType = typeById.get(row.leave_type_id);
    const employee = profileById.get(row.profile_id);
    const pendingDays =
      (pendingHalfByKey.get(`${row.profile_id}:${row.leave_type_id}`) ?? 0) / 2;
    const summary = computeLeaveBalanceSummary({
      allocatedDays: toHalfDayNumber(row.allocated_days),
      carriedForwardDays: toHalfDayNumber(row.carried_forward_days),
      usedDays: toHalfDayNumber(row.used_days),
      pendingDays,
    });

    return {
      id: row.id,
      profileId: row.profile_id,
      leaveTypeId: row.leave_type_id,
      leaveTypeCode: leaveType?.code ?? "unknown",
      leaveTypeName: leaveType?.name ?? "Leave",
      isPaid: leaveType?.isPaid ?? true,
      requiresBalance: leaveType?.requiresBalance ?? true,
      allowHalfDay: leaveType?.allowHalfDay ?? true,
      year: row.year,
      ...summary,
      hasExplicitAllocation: true,
      employeeId: employee?.employee_id ?? null,
      employeeName: formatProfileName(employee),
      employeeEmail: employee?.email ?? "",
      department: employee?.department?.trim() || "Unassigned",
      designation: employee?.designation?.trim() || "Team member",
    };
  });

  const paginated = enriched.slice(offset, offset + limit);
  return {
    year,
    balances: paginated,
    count: paginated.length,
    totalCount: enriched.length,
  };
}

/**
 * Allocates allocated_days and carried_forward_days for an employee, leave type, and year.
 * Never sets or modifies used_days (system-managed by DB triggers).
 */
export async function upsertAdminLeaveBalance(
  input: AdminUpsertLeaveBalanceInput,
): Promise<AdminLeaveBalanceRecord> {
  const supabase = await createSupabaseServerClient();

  const [profileRes, typeRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(PROFILE_SUMMARY_COLUMNS)
      .eq("id", input.profileId)
      .maybeSingle(),
    supabase
      .from("leave_types")
      .select(LEAVE_TYPE_COLUMNS)
      .eq("id", input.leaveTypeId)
      .maybeSingle(),
  ]);

  if (profileRes.error) mapLeaveDbError(profileRes.error);
  if (typeRes.error) mapLeaveDbError(typeRes.error);

  if (!profileRes.data) {
    throw new ApiError(404, "Employee profile not found.");
  }
  const employee = profileRes.data as ProfileSummaryRow;
  if (
    employee.employment_status === "archived" ||
    employee.account_status === "disabled"
  ) {
    throw new ApiError(
      400,
      "Cannot allocate leave balances for an archived or disabled employee.",
    );
  }

  if (!typeRes.data) {
    throw new ApiError(404, "Leave type not found.");
  }
  const leaveType = mapLeaveTypeRow(typeRes.data as LeaveTypeRow);

  // Upsert ONLY allocated_days and carried_forward_days; used_days is omitted
  // so INSERT defaults to 0 and ON CONFLICT DO UPDATE preserves existing used_days.
  const { data: upserted, error: upsertError } = await supabase
    .from("leave_balances")
    .upsert(
      {
        profile_id: input.profileId,
        leave_type_id: input.leaveTypeId,
        year: input.year,
        allocated_days: normalizeHalfDayNumber(input.allocatedDays),
        carried_forward_days: normalizeHalfDayNumber(
          input.carriedForwardDays ?? 0,
        ),
      },
      { onConflict: "profile_id,leave_type_id,year" },
    )
    .select(LEAVE_BALANCE_COLUMNS)
    .single();

  if (upsertError) mapLeaveDbError(upsertError);

  const balanceRow = upserted as LeaveBalanceRow;

  const { data: pendingRows, error: pendingError } = await supabase
    .from("leave_requests")
    .select("total_days")
    .eq("profile_id", input.profileId)
    .eq("leave_type_id", input.leaveTypeId)
    .eq("status", "pending")
    .gte("start_date", `${input.year}-01-01`)
    .lte("start_date", `${input.year}-12-31`);

  if (pendingError) mapLeaveDbError(pendingError);

  const pendingHalf = ((pendingRows ?? []) as Array<{
    total_days: number | string;
  }>).reduce(
    (sum, item) => sum + Math.round(toHalfDayNumber(item.total_days) * 2),
    0,
  );

  const summary = computeLeaveBalanceSummary({
    allocatedDays: toHalfDayNumber(balanceRow.allocated_days),
    carriedForwardDays: toHalfDayNumber(balanceRow.carried_forward_days),
    usedDays: toHalfDayNumber(balanceRow.used_days),
    pendingDays: pendingHalf / 2,
  });

  return {
    id: balanceRow.id,
    profileId: balanceRow.profile_id,
    leaveTypeId: balanceRow.leave_type_id,
    leaveTypeCode: leaveType.code,
    leaveTypeName: leaveType.name,
    isPaid: leaveType.isPaid,
    requiresBalance: leaveType.requiresBalance,
    allowHalfDay: leaveType.allowHalfDay,
    year: balanceRow.year,
    ...summary,
    hasExplicitAllocation: true,
    employeeId: employee.employee_id ?? null,
    employeeName: formatProfileName(employee),
    employeeEmail: employee.email ?? "",
    department: employee.department?.trim() || "Unassigned",
    designation: employee.designation?.trim() || "Team member",
  };
}

export async function listAdminLeaveTypes(
  query: Partial<AdminLeaveTypesQuery> = {},
): Promise<LeaveTypeRecord[]> {
  const supabase = await createSupabaseServerClient();

  let req = supabase
    .from("leave_types")
    .select(LEAVE_TYPE_COLUMNS)
    .order("name", { ascending: true });

  if (query.activeOnly) {
    req = req.eq("is_active", true);
  }

  const { data, error } = await req;
  if (error) mapLeaveDbError(error);

  return ((data ?? []) as LeaveTypeRow[]).map(mapLeaveTypeRow);
}

export async function createAdminLeaveType(
  input: AdminCreateLeaveTypeInput,
): Promise<LeaveTypeRecord> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("leave_types")
    .insert({
      code: input.code,
      name: input.name,
      description: input.description ?? "",
      default_days_per_year: normalizeHalfDayNumber(
        input.defaultDaysPerYear ?? 0,
      ),
      is_paid: input.isPaid ?? true,
      requires_balance: input.requiresBalance ?? true,
      allow_half_day: input.allowHalfDay ?? true,
      is_active: input.isActive ?? true,
    })
    .select(LEAVE_TYPE_COLUMNS)
    .single();

  if (error) mapLeaveDbError(error);

  return mapLeaveTypeRow(data as LeaveTypeRow);
}

export async function updateAdminLeaveType(
  leaveTypeId: string,
  input: AdminUpdateLeaveTypeInput,
): Promise<LeaveTypeRecord> {
  const supabase = await createSupabaseServerClient();

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.defaultDaysPerYear !== undefined) {
    patch.default_days_per_year = normalizeHalfDayNumber(
      input.defaultDaysPerYear,
    );
  }
  if (input.isPaid !== undefined) patch.is_paid = input.isPaid;
  if (input.requiresBalance !== undefined) {
    patch.requires_balance = input.requiresBalance;
  }
  if (input.allowHalfDay !== undefined) {
    patch.allow_half_day = input.allowHalfDay;
  }
  if (input.isActive !== undefined) patch.is_active = input.isActive;

  if (Object.keys(patch).length === 0) {
    throw new ApiError(400, "Provide at least one field to update.");
  }

  const { data, error } = await supabase
    .from("leave_types")
    .update(patch)
    .eq("id", leaveTypeId)
    .select(LEAVE_TYPE_COLUMNS)
    .maybeSingle();

  if (error) mapLeaveDbError(error);
  if (!data) {
    throw new ApiError(404, "Leave type not found.");
  }

  return mapLeaveTypeRow(data as LeaveTypeRow);
}
