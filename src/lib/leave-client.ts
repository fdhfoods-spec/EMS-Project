import {
  calculateLeaveDays,
  isValidIsoDate,
  type HalfDayPeriod,
  type LeaveDurationType,
  type LeaveRequestStatus,
} from "@/lib/leave-utils";

export interface ClientLeaveType {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultDaysPerYear: number;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
  isActive: boolean;
}

export interface ClientLeaveBalance {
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

export interface ClientLeaveRequest {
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

export interface ClientMyLeaveResponse {
  year: number;
  orgTimezone: string;
  leaveTypes: ClientLeaveType[];
  balances: ClientLeaveBalance[];
  requests: ClientLeaveRequest[];
}

export interface LeaveFormPreviewInput {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  halfDayPeriod: HalfDayPeriod | null;
  allowHalfDay?: boolean;
}

export interface LeaveFormPreviewResult {
  valid: boolean;
  totalDays: number | null;
  excludedSundays: number;
  error: string | null;
  note: string | null;
}

export interface SubmitLeaveRequestPayload {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  halfDayPeriod?: HalfDayPeriod | null;
  reason?: string;
}

/**
 * Pure client-side preview & pre-validation helper for the employee Request Leave form.
 * The server remains authoritative for all day calculations and policy enforcement.
 */
export function evaluateLeaveFormPreview(
  input: LeaveFormPreviewInput,
): LeaveFormPreviewResult {
  if (!input.leaveTypeId) {
    return {
      valid: false,
      totalDays: null,
      excludedSundays: 0,
      error: "Select a leave type.",
      note: null,
    };
  }

  if (!input.startDate || !input.endDate) {
    return {
      valid: false,
      totalDays: null,
      excludedSundays: 0,
      error: "Select both start and end dates.",
      note: null,
    };
  }

  if (!isValidIsoDate(input.startDate) || !isValidIsoDate(input.endDate)) {
    return {
      valid: false,
      totalDays: null,
      excludedSundays: 0,
      error: "Enter valid dates in YYYY-MM-DD format.",
      note: null,
    };
  }

  if (input.endDate < input.startDate) {
    return {
      valid: false,
      totalDays: null,
      excludedSundays: 0,
      error: "End date cannot be earlier than start date.",
      note: null,
    };
  }

  if (input.startDate.slice(0, 4) !== input.endDate.slice(0, 4)) {
    return {
      valid: false,
      totalDays: null,
      excludedSundays: 0,
      error:
        "Leave requests cannot span calendar years. Please submit separate requests for each year.",
      note: null,
    };
  }

  if (input.durationType === "half_day") {
    if (input.allowHalfDay === false) {
      return {
        valid: false,
        totalDays: null,
        excludedSundays: 0,
        error: "Half-day requests are not enabled for this leave type.",
        note: null,
      };
    }
    if (input.startDate !== input.endDate) {
      return {
        valid: false,
        totalDays: null,
        excludedSundays: 0,
        error: "Half-day leave must be for a single date only.",
        note: null,
      };
    }
    if (
      input.halfDayPeriod !== "first_half" &&
      input.halfDayPeriod !== "second_half"
    ) {
      return {
        valid: false,
        totalDays: null,
        excludedSundays: 0,
        error: "Select First Half or Second Half for a half-day request.",
        note: null,
      };
    }
  }

  try {
    const calc = calculateLeaveDays({
      startDate: input.startDate,
      endDate: input.endDate,
      durationType: input.durationType,
      halfDayPeriod:
        input.durationType === "half_day" ? input.halfDayPeriod : null,
    });

    const sundayNote =
      calc.excludedSundays > 0
        ? `${calc.excludedSundays} ${calc.excludedSundays === 1 ? "Sunday" : "Sundays"} excluded (working days are Mon–Sat).`
        : "Working days are Monday through Saturday (Sunday excluded).";

    return {
      valid: true,
      totalDays: calc.totalDays,
      excludedSundays: calc.excludedSundays,
      error: null,
      note: sundayNote,
    };
  } catch (error) {
    return {
      valid: false,
      totalDays: null,
      excludedSundays: 0,
      error:
        error instanceof Error
          ? error.message
          : "Selected dates are not valid.",
      note: null,
    };
  }
}

async function parseErrorMessage(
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
    // Ignore non-JSON error payloads
  }
  return fallback;
}

export async function fetchMyLeave(
  year?: number,
  fetchImpl: typeof fetch = fetch,
): Promise<ClientMyLeaveResponse> {
  const params = new URLSearchParams();
  if (typeof year === "number" && Number.isInteger(year)) {
    params.set("year", String(year));
  }
  const query = params.toString();
  const response = await fetchImpl(`/api/leave/me${query ? `?${query}` : ""}`, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Unable to load leave records."),
    );
  }

  return (await response.json()) as ClientMyLeaveResponse;
}

export async function submitLeaveRequest(
  payload: SubmitLeaveRequestPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<ClientLeaveRequest> {
  const body: Record<string, unknown> = {
    leaveTypeId: payload.leaveTypeId,
    startDate: payload.startDate,
    endDate: payload.endDate,
    durationType: payload.durationType,
    reason: (payload.reason ?? "").trim(),
  };

  if (payload.durationType === "half_day") {
    body.halfDayPeriod = payload.halfDayPeriod ?? null;
  }

  const response = await fetchImpl("/api/leave/requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Unable to submit leave request."),
    );
  }

  const data = (await response.json()) as { request: ClientLeaveRequest };
  return data.request;
}

export async function cancelPendingLeaveRequest(
  requestId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ClientLeaveRequest> {
  const response = await fetchImpl(`/api/leave/requests/${requestId}/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Unable to cancel leave request."),
    );
  }

  const data = (await response.json()) as { request: ClientLeaveRequest };
  return data.request;
}
