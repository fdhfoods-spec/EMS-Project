import {
  isHalfDayIncrement,
  type HalfDayPeriod,
  type LeaveDurationType,
  type LeaveRequestStatus,
} from "@/lib/leave-utils";

export interface AdminLeaveTypeItem {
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

export interface AdminLeaveRequestItem {
  id: string;
  profileId: string;
  employeeId: string | null;
  employeeName: string;
  employeeEmail: string;
  department: string;
  designation: string;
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
  reviewerName: string | null;
  reviewedAt: string | null;
  reviewerComment: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLeaveListData {
  year: number | null;
  orgTimezone: string;
  requests: AdminLeaveRequestItem[];
  count: number;
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  cancelledCount: number;
}

export interface AdminLeaveBalanceItem {
  id: string | null;
  profileId: string;
  employeeId: string | null;
  employeeName: string;
  employeeEmail: string;
  department: string;
  designation: string;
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

export interface AdminLeaveBalancesData {
  year: number;
  balances: AdminLeaveBalanceItem[];
  count: number;
  totalCount: number;
}

export type AdminLeaveTargetStatus = "approved" | "rejected" | "cancelled";

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateAdminLeaveTransition(
  currentStatus: LeaveRequestStatus,
  nextStatus: AdminLeaveTargetStatus,
  reviewerComment: string,
): ValidationResult {
  if (currentStatus === "rejected" || currentStatus === "cancelled") {
    return {
      valid: false,
      error: "Finalized leave requests cannot be modified.",
    };
  }

  if (currentStatus === "approved" && nextStatus !== "cancelled") {
    return {
      valid: false,
      error: "Approved leave requests can only be cancelled.",
    };
  }

  const trimmed = reviewerComment.trim();
  if (nextStatus === "rejected" && !trimmed) {
    return {
      valid: false,
      error: "A reviewer comment is required when rejecting a leave request.",
    };
  }

  if (currentStatus === "approved" && nextStatus === "cancelled" && !trimmed) {
    return {
      valid: false,
      error:
        "An explanatory reviewer comment is required when cancelling an approved leave request.",
    };
  }

  if (trimmed.length > 1000) {
    return {
      valid: false,
      error: "Reviewer comment must be 1000 characters or fewer.",
    };
  }

  return { valid: true, error: null };
}

export function validateBalanceAllocationInput(input: {
  profileId: string;
  leaveTypeId: string;
  year: number;
  allocatedDays: number;
  carriedForwardDays: number;
  existingUsedDays?: number;
}): ValidationResult {
  if (!input.profileId) {
    return { valid: false, error: "Select an employee." };
  }
  if (!input.leaveTypeId) {
    return { valid: false, error: "Select a leave type." };
  }
  if (
    !Number.isInteger(input.year) ||
    input.year < 2020 ||
    input.year > 2100
  ) {
    return { valid: false, error: "Enter a valid year between 2020 and 2100." };
  }
  if (
    !Number.isFinite(input.allocatedDays) ||
    input.allocatedDays < 0 ||
    input.allocatedDays > 366 ||
    !isHalfDayIncrement(input.allocatedDays)
  ) {
    return {
      valid: false,
      error:
        "Allocated days must be a non-negative number in 0.5-day increments (max 366).",
    };
  }
  if (
    !Number.isFinite(input.carriedForwardDays) ||
    input.carriedForwardDays < 0 ||
    input.carriedForwardDays > 366 ||
    !isHalfDayIncrement(input.carriedForwardDays)
  ) {
    return {
      valid: false,
      error:
        "Carried-forward days must be a non-negative number in 0.5-day increments (max 366).",
    };
  }

  const usedHalf = Math.round((input.existingUsedDays ?? 0) * 2);
  const totalHalf =
    Math.round(input.allocatedDays * 2) +
    Math.round(input.carriedForwardDays * 2);
  if (totalHalf < usedHalf) {
    return {
      valid: false,
      error: `Total entitlement (${totalHalf / 2} days) cannot be less than already used days (${usedHalf / 2} days).`,
    };
  }

  return { valid: true, error: null };
}

export function validateLeaveTypeFormInput(
  mode: "create" | "edit",
  input: {
    code?: string;
    name: string;
    description: string;
    defaultDaysPerYear: number;
    isPaid: boolean;
    requiresBalance: boolean;
  },
): ValidationResult {
  if (mode === "create") {
    const code = (input.code ?? "").trim().toLowerCase();
    if (!/^[a-z0-9_]{2,40}$/.test(code)) {
      return {
        valid: false,
        error:
          "Code must be 2–40 characters using lowercase letters, numbers, or underscores.",
      };
    }
  }

  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    return {
      valid: false,
      error: "Name must be between 2 and 80 characters.",
    };
  }

  if (input.description.trim().length > 500) {
    return {
      valid: false,
      error: "Description must be 500 characters or fewer.",
    };
  }

  if (
    !Number.isFinite(input.defaultDaysPerYear) ||
    input.defaultDaysPerYear < 0 ||
    input.defaultDaysPerYear > 366 ||
    !isHalfDayIncrement(input.defaultDaysPerYear)
  ) {
    return {
      valid: false,
      error:
        "Default days per year must be non-negative in 0.5-day increments (max 366).",
    };
  }

  if (!input.isPaid && input.requiresBalance) {
    return {
      valid: false,
      error: "Unpaid leave types cannot require a paid balance.",
    };
  }

  return { valid: true, error: null };
}

async function parseError(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as {
      error?: string;
      issues?: Array<{ message?: string }>;
    };
    if (data.issues && data.issues.length > 0 && data.issues[0]?.message) {
      return data.issues[0].message;
    }
    if (typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore non-JSON payloads
  }
  return fallback;
}

export async function fetchAdminLeaveRequests(
  params: {
    status?: "all" | LeaveRequestStatus;
    year?: number;
    department?: string;
    leaveTypeId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveListData> {
  const query = new URLSearchParams();
  if (params.status && params.status !== "all") {
    query.set("status", params.status);
  }
  if (typeof params.year === "number") {
    query.set("year", String(params.year));
  }
  if (params.department) {
    query.set("department", params.department);
  }
  if (params.leaveTypeId) {
    query.set("leaveTypeId", params.leaveTypeId);
  }
  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (typeof params.limit === "number") {
    query.set("limit", String(params.limit));
  }
  if (typeof params.offset === "number") {
    query.set("offset", String(params.offset));
  }

  const qs = query.toString();
  const response = await fetchImpl(`/api/admin/leave${qs ? `?${qs}` : ""}`, {
    method: "GET",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      await parseError(response, "Unable to load leave requests."),
    );
  }
  return (await response.json()) as AdminLeaveListData;
}

export async function patchAdminLeaveRequest(
  requestId: string,
  payload: { status: AdminLeaveTargetStatus; reviewerComment?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveRequestItem> {
  const response = await fetchImpl(`/api/admin/leave/${requestId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: payload.status,
      reviewerComment: (payload.reviewerComment ?? "").trim(),
    }),
  });
  if (!response.ok) {
    throw new Error(
      await parseError(response, "Unable to update leave request."),
    );
  }
  const data = (await response.json()) as { request: AdminLeaveRequestItem };
  return data.request;
}

export async function fetchAdminLeaveBalances(
  params: {
    year?: number;
    profileId?: string;
    leaveTypeId?: string;
    limit?: number;
    offset?: number;
  } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveBalancesData> {
  const query = new URLSearchParams();
  if (typeof params.year === "number") query.set("year", String(params.year));
  if (params.profileId) query.set("profileId", params.profileId);
  if (params.leaveTypeId) query.set("leaveTypeId", params.leaveTypeId);
  if (typeof params.limit === "number") query.set("limit", String(params.limit));
  if (typeof params.offset === "number") {
    query.set("offset", String(params.offset));
  }

  const qs = query.toString();
  const response = await fetchImpl(
    `/api/admin/leave/balances${qs ? `?${qs}` : ""}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
  if (!response.ok) {
    throw new Error(
      await parseError(response, "Unable to load leave balances."),
    );
  }
  return (await response.json()) as AdminLeaveBalancesData;
}

/**
 * Allocates or updates allocatedDays and carriedForwardDays.
 * Intentionally never includes usedDays in the payload.
 */
export async function postAdminLeaveBalance(
  payload: {
    profileId: string;
    leaveTypeId: string;
    year: number;
    allocatedDays: number;
    carriedForwardDays: number;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveBalanceItem> {
  const response = await fetchImpl("/api/admin/leave/balances", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      profileId: payload.profileId,
      leaveTypeId: payload.leaveTypeId,
      year: payload.year,
      allocatedDays: payload.allocatedDays,
      carriedForwardDays: payload.carriedForwardDays,
    }),
  });
  if (!response.ok) {
    throw new Error(
      await parseError(response, "Unable to save leave balance."),
    );
  }
  const data = (await response.json()) as { balance: AdminLeaveBalanceItem };
  return data.balance;
}

export async function fetchAdminLeaveTypes(
  activeOnly?: boolean,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveTypeItem[]> {
  const qs =
    typeof activeOnly === "boolean" ? `?activeOnly=${String(activeOnly)}` : "";
  const response = await fetchImpl(`/api/admin/leave/types${qs}`, {
    method: "GET",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Unable to load leave types."));
  }
  const data = (await response.json()) as { leaveTypes: AdminLeaveTypeItem[] };
  return data.leaveTypes;
}

export async function postAdminLeaveType(
  payload: {
    code: string;
    name: string;
    description: string;
    defaultDaysPerYear: number;
    isPaid: boolean;
    requiresBalance: boolean;
    allowHalfDay: boolean;
    isActive: boolean;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveTypeItem> {
  const response = await fetchImpl("/api/admin/leave/types", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code: payload.code.trim().toLowerCase(),
      name: payload.name.trim(),
      description: payload.description.trim(),
      defaultDaysPerYear: payload.defaultDaysPerYear,
      isPaid: payload.isPaid,
      requiresBalance: payload.requiresBalance,
      allowHalfDay: payload.allowHalfDay,
      isActive: payload.isActive,
    }),
  });
  if (!response.ok) {
    throw new Error(
      await parseError(response, "Unable to create leave type."),
    );
  }
  const data = (await response.json()) as { leaveType: AdminLeaveTypeItem };
  return data.leaveType;
}

/**
 * Updates editable leave type fields only (never sends immutable `code`).
 */
export async function patchAdminLeaveType(
  leaveTypeId: string,
  payload: Partial<{
    name: string;
    description: string;
    defaultDaysPerYear: number;
    isPaid: boolean;
    requiresBalance: boolean;
    allowHalfDay: boolean;
    isActive: boolean;
  }>,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminLeaveTypeItem> {
  const body: Record<string, unknown> = {};
  if (payload.name !== undefined) body.name = payload.name.trim();
  if (payload.description !== undefined) {
    body.description = payload.description.trim();
  }
  if (payload.defaultDaysPerYear !== undefined) {
    body.defaultDaysPerYear = payload.defaultDaysPerYear;
  }
  if (payload.isPaid !== undefined) body.isPaid = payload.isPaid;
  if (payload.requiresBalance !== undefined) {
    body.requiresBalance = payload.requiresBalance;
  }
  if (payload.allowHalfDay !== undefined) {
    body.allowHalfDay = payload.allowHalfDay;
  }
  if (payload.isActive !== undefined) body.isActive = payload.isActive;

  const response = await fetchImpl(`/api/admin/leave/types/${leaveTypeId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(
      await parseError(response, "Unable to update leave type."),
    );
  }
  const data = (await response.json()) as { leaveType: AdminLeaveTypeItem };
  return data.leaveType;
}
