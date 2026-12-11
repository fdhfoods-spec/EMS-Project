import {
  DEFAULT_ORG_TIMEZONE,
  addDaysToWorkDate,
  formatWorkDateInTimezone,
  getDayOfWeekFromWorkDate,
  getOrgTimezone,
} from "@/lib/attendance-utils";

export const LEAVE_ORG_TIMEZONE = DEFAULT_ORG_TIMEZONE;

export type LeaveDurationType = "full_day" | "half_day";
export type HalfDayPeriod = "first_half" | "second_half";
export type LeaveRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

export interface DefaultLeaveTypeConfig {
  code: "casual" | "sick" | "earned" | "unpaid";
  name: string;
  description: string;
  defaultDaysPerYear: number;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
}

/**
 * Configurable baseline leave types.
 * defaultDaysPerYear is intentionally 0 so balances are never silently granted
 * without explicit HR/Admin allocation.
 */
export const DEFAULT_LEAVE_TYPES: readonly DefaultLeaveTypeConfig[] = [
  {
    code: "casual",
    name: "Casual Leave",
    description: "Short-term personal leave allocated by HR.",
    defaultDaysPerYear: 0,
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
  },
  {
    code: "sick",
    name: "Sick Leave",
    description: "Medical or health recovery leave allocated by HR.",
    defaultDaysPerYear: 0,
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
  },
  {
    code: "earned",
    name: "Earned Leave",
    description: "Planned annual or privilege leave allocated by HR.",
    defaultDaysPerYear: 0,
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
  },
  {
    code: "unpaid",
    name: "Unpaid Leave",
    description: "Leave without pay; does not consume a paid balance.",
    defaultDaysPerYear: 0,
    isPaid: false,
    requiresBalance: false,
    allowHalfDay: true,
  },
] as const;

export interface LeaveCalculationInput {
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  halfDayPeriod?: HalfDayPeriod | null;
}

export interface LeaveCalculationResult {
  totalDays: number;
  workingDaysInRange: number;
  excludedSundays: number;
  year: number;
}

export interface LeaveRangeLike {
  id?: string;
  startDate: string;
  endDate: string;
  durationType: LeaveDurationType;
  halfDayPeriod?: HalfDayPeriod | null;
  status?: LeaveRequestStatus;
}

export interface LeaveBalanceSummary {
  allocatedDays: number;
  carriedForwardDays: number;
  totalEntitledDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  availableDays: number;
}

export interface LeaveBalanceSufficiencyResult {
  allowed: boolean;
  requestedDays: number;
  availableDays: number;
  shortfallDays: number;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Round half-day-granularity numbers safely without IEEE-754 float drift.
 */
export function normalizeHalfDayNumber(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 2) / 2;
}

export function isHalfDayIncrement(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  return Math.abs(value * 2 - Math.round(value * 2)) < 1e-9;
}

/**
 * Strictly validates YYYY-MM-DD against real Gregorian calendar dates
 * (e.g., rejects 2026-02-30 and non-leap 2026-02-29; accepts 2028-02-29).
 */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function getOrgCurrentDate(
  now: Date = new Date(),
  timeZone: string = getOrgTimezone(),
): string {
  return formatWorkDateInTimezone(now, timeZone);
}

export function getOrgCurrentYear(
  now: Date = new Date(),
  timeZone: string = getOrgTimezone(),
): number {
  return Number(getOrgCurrentDate(now, timeZone).slice(0, 4));
}

/**
 * Orbit working week: Monday (1) through Saturday (6).
 * Sunday (0) is excluded.
 */
export function isSunday(isoDate: string): boolean {
  if (!isValidIsoDate(isoDate)) {
    throw new Error("Invalid ISO date.");
  }
  return getDayOfWeekFromWorkDate(isoDate) === 0;
}

export function isWorkingDay(isoDate: string): boolean {
  return !isSunday(isoDate);
}

export function countWorkingDaysInRange(
  startDate: string,
  endDate: string,
): { workingDays: number; excludedSundays: number; calendarDays: number } {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw new Error("Start date and end date must be valid YYYY-MM-DD dates.");
  }
  if (endDate < startDate) {
    throw new Error("End date cannot be earlier than start date.");
  }

  let workingDays = 0;
  let excludedSundays = 0;
  let calendarDays = 0;
  let cursor = startDate;

  while (cursor <= endDate) {
    calendarDays += 1;
    if (getDayOfWeekFromWorkDate(cursor) === 0) {
      excludedSundays += 1;
    } else {
      workingDays += 1;
    }
    cursor = addDaysToWorkDate(cursor, 1);
  }

  return { workingDays, excludedSundays, calendarDays };
}

/**
 * Authoritative server-side leave day calculation.
 * Never accept or trust client-supplied day counts.
 */
export function calculateLeaveDays(
  input: LeaveCalculationInput,
): LeaveCalculationResult {
  const { startDate, endDate, durationType, halfDayPeriod } = input;

  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw new Error("Start date and end date must be valid YYYY-MM-DD dates.");
  }
  if (endDate < startDate) {
    throw new Error("End date cannot be earlier than start date.");
  }

  const startYear = Number(startDate.slice(0, 4));
  const endYear = Number(endDate.slice(0, 4));
  if (startYear !== endYear) {
    throw new Error(
      "Leave requests cannot span across calendar years. Submit separate requests per year.",
    );
  }

  if (durationType === "half_day") {
    if (startDate !== endDate) {
      throw new Error("Half-day leave must cover a single date.");
    }
    if (halfDayPeriod !== "first_half" && halfDayPeriod !== "second_half") {
      throw new Error(
        "Half-day leave must specify either First Half or Second Half.",
      );
    }
    if (isSunday(startDate)) {
      throw new Error("Leave cannot be requested on Sunday.");
    }
    return {
      totalDays: 0.5,
      workingDaysInRange: 1,
      excludedSundays: 0,
      year: startYear,
    };
  }

  if (halfDayPeriod !== undefined && halfDayPeriod !== null) {
    throw new Error("Full-day leave must not specify a half-day period.");
  }

  const { workingDays, excludedSundays } = countWorkingDaysInRange(
    startDate,
    endDate,
  );
  if (workingDays <= 0) {
    throw new Error(
      "Selected range contains no working days (Sunday is excluded).",
    );
  }

  return {
    totalDays: workingDays,
    workingDaysInRange: workingDays,
    excludedSundays,
    year: startYear,
  };
}

/**
 * Mirrors PostgreSQL `public.leave_requests_overlap`:
 * - Disjoint date ranges do not overlap.
 * - Opposite half-day periods on the same single date do not overlap.
 * - All other intersections overlap.
 */
export function doLeaveRangesOverlap(
  a: LeaveRangeLike,
  b: LeaveRangeLike,
): boolean {
  if (a.startDate > b.endDate || a.endDate < b.startDate) {
    return false;
  }

  if (
    a.durationType === "half_day" &&
    b.durationType === "half_day" &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.halfDayPeriod &&
    b.halfDayPeriod &&
    a.halfDayPeriod !== b.halfDayPeriod
  ) {
    return false;
  }

  return true;
}

export function findBlockingOverlappingRequests<T extends LeaveRangeLike>(
  candidate: LeaveRangeLike,
  existingRequests: readonly T[],
  excludeId?: string,
): T[] {
  return existingRequests.filter((existing) => {
    if (excludeId && existing.id === excludeId) return false;
    if (
      existing.status &&
      existing.status !== "pending" &&
      existing.status !== "approved"
    ) {
      return false;
    }
    return doLeaveRangesOverlap(candidate, existing);
  });
}

export function computeLeaveBalanceSummary(input: {
  allocatedDays: number;
  carriedForwardDays?: number;
  usedDays: number;
  pendingDays?: number;
}): LeaveBalanceSummary {
  const allocatedHalf = Math.round((input.allocatedDays || 0) * 2);
  const carriedHalf = Math.round((input.carriedForwardDays ?? 0) * 2);
  const usedHalf = Math.round((input.usedDays || 0) * 2);
  const pendingHalf = Math.round((input.pendingDays ?? 0) * 2);

  const totalEntitledHalf = allocatedHalf + carriedHalf;
  const remainingHalf = totalEntitledHalf - usedHalf;
  const availableHalf = remainingHalf - pendingHalf;

  return {
    allocatedDays: allocatedHalf / 2,
    carriedForwardDays: carriedHalf / 2,
    totalEntitledDays: totalEntitledHalf / 2,
    usedDays: usedHalf / 2,
    pendingDays: pendingHalf / 2,
    remainingDays: remainingHalf / 2,
    availableDays: availableHalf / 2,
  };
}

export function evaluateLeaveBalanceSufficiency(input: {
  requiresBalance: boolean;
  requestedDays: number;
  allocatedDays: number;
  carriedForwardDays?: number;
  usedDays: number;
  pendingDays?: number;
}): LeaveBalanceSufficiencyResult {
  const requestedDays = normalizeHalfDayNumber(input.requestedDays);
  const summary = computeLeaveBalanceSummary(input);

  if (!input.requiresBalance) {
    return {
      allowed: requestedDays > 0,
      requestedDays,
      availableDays: summary.availableDays,
      shortfallDays: 0,
    };
  }

  const availableHalf = Math.round(summary.availableDays * 2);
  const requestedHalf = Math.round(requestedDays * 2);
  const allowed = requestedHalf > 0 && availableHalf >= requestedHalf;
  const shortfallHalf = allowed ? 0 : Math.max(0, requestedHalf - availableHalf);

  return {
    allowed,
    requestedDays,
    availableDays: summary.availableDays,
    shortfallDays: shortfallHalf / 2,
  };
}

export function formatLeaveDaysLabel(days: number): string {
  const normalized = normalizeHalfDayNumber(days);
  return `${normalized} ${normalized === 1 ? "day" : "days"}`;
}

export function formatHalfDayPeriodLabel(period: HalfDayPeriod): string {
  return period === "first_half" ? "First Half" : "Second Half";
}
