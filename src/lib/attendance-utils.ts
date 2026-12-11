import type { AttendanceWorkMode } from "@/lib/validation/attendance";

export const DEFAULT_ORG_TIMEZONE = "Asia/Kolkata";

export interface AttendanceLogRecord {
  id: string;
  profileId: string;
  workDate: string; // YYYY-MM-DD in org timezone
  checkInAt: string; // ISO UTC timestamp
  checkOutAt: string | null;
  totalMinutes: number | null;
  workMode: AttendanceWorkMode;
  source: "web" | "admin";
  status: "checked_in" | "checked_out";
  notes: string;
}

export interface AttendanceWeekDay {
  workDate: string;
  label: string;
  status: "present" | "working" | "none" | "future";
  totalMinutes: number;
  hours: number;
  checkInAt: string | null;
  checkOutAt: string | null;
}

export interface AttendanceSummaryMetrics {
  orgTimezone: string;
  todayWorkDate: string;
  todayMinutes: number;
  presentDaysLast30: number;
  averageHoursLast30: number;
  currentStreakDays: number;
  workModeBreakdown: Record<AttendanceWorkMode, number>;
  weekDays: AttendanceWeekDay[];
}

export function getOrgTimezone(configured?: string | null): string {
  const candidate =
    (configured !== undefined ? configured : process.env.ORG_TIMEZONE)?.trim() ||
    DEFAULT_ORG_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_ORG_TIMEZONE;
  }
}

export function formatWorkDateInTimezone(
  date: Date,
  timeZone: string = getOrgTimezone(),
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function addDaysToWorkDate(workDate: string, deltaDays: number): string {
  const [y, m, d] = workDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDayOfWeekFromWorkDate(workDate: string): number {
  const [y, m, d] = workDate.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay(); // 0=Sun..6=Sat
}

export function computeDurationMinutes(
  checkInAt: string,
  checkOutAt: string,
): number {
  const start = new Date(checkInAt).getTime();
  const end = new Date(checkOutAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 0;
  }
  return Math.floor((end - start) / 60_000);
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;

export function buildAttendanceSummary(
  records: AttendanceLogRecord[],
  activeSession: AttendanceLogRecord | null,
  now: Date = new Date(),
  timeZone: string = getOrgTimezone(),
): AttendanceSummaryMetrics {
  const todayWorkDate = formatWorkDateInTimezone(now, timeZone);
  const cutoff30 = addDaysToWorkDate(todayWorkDate, -29);

  const minutesByDate = new Map<string, number>();
  const firstCheckInByDate = new Map<string, string>();
  const lastCheckOutByDate = new Map<string, string | null>();
  const allWorkedDates = new Set<string>();
  const last30WorkedDates = new Set<string>();
  const workModeBreakdown: Record<AttendanceWorkMode, number> = {
    office: 0,
    remote: 0,
    hybrid: 0,
  };

  for (const record of records) {
    allWorkedDates.add(record.workDate);

    if (record.workDate >= cutoff30 && record.workDate <= todayWorkDate) {
      last30WorkedDates.add(record.workDate);
      if (
        record.workMode === "office" ||
        record.workMode === "remote" ||
        record.workMode === "hybrid"
      ) {
        workModeBreakdown[record.workMode] += 1;
      }
    }

    const mins =
      typeof record.totalMinutes === "number"
        ? record.totalMinutes
        : record.checkOutAt
          ? computeDurationMinutes(record.checkInAt, record.checkOutAt)
          : 0;
    minutesByDate.set(
      record.workDate,
      (minutesByDate.get(record.workDate) ?? 0) + mins,
    );

    const prevIn = firstCheckInByDate.get(record.workDate);
    if (!prevIn || record.checkInAt < prevIn) {
      firstCheckInByDate.set(record.workDate, record.checkInAt);
    }

    if (record.checkOutAt) {
      const prevOut = lastCheckOutByDate.get(record.workDate);
      if (!prevOut || record.checkOutAt > prevOut) {
        lastCheckOutByDate.set(record.workDate, record.checkOutAt);
      }
    }
  }

  if (activeSession) {
    allWorkedDates.add(activeSession.workDate);
    if (
      activeSession.workDate >= cutoff30 &&
      activeSession.workDate <= todayWorkDate
    ) {
      last30WorkedDates.add(activeSession.workDate);
    }
    const prevIn = firstCheckInByDate.get(activeSession.workDate);
    if (!prevIn || activeSession.checkInAt < prevIn) {
      firstCheckInByDate.set(activeSession.workDate, activeSession.checkInAt);
    }
  }

  // Average hours across completed work days in last 30 days
  let completedDays30 = 0;
  let completedMinutes30 = 0;
  for (const dateKey of last30WorkedDates) {
    const mins = minutesByDate.get(dateKey) ?? 0;
    if (mins > 0) {
      completedDays30 += 1;
      completedMinutes30 += mins;
    }
  }
  const averageHoursLast30 =
    completedDays30 > 0
      ? Number((completedMinutes30 / completedDays30 / 60).toFixed(1))
      : 0;

  // Consecutive-day streak ending today (or yesterday if not checked in yet today)
  let currentStreakDays = 0;
  let cursor = allWorkedDates.has(todayWorkDate)
    ? todayWorkDate
    : addDaysToWorkDate(todayWorkDate, -1);
  while (allWorkedDates.has(cursor)) {
    currentStreakDays += 1;
    cursor = addDaysToWorkDate(cursor, -1);
  }

  // Mon–Fri current week in org timezone
  const dow = getDayOfWeekFromWorkDate(todayWorkDate); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const mondayDate = addDaysToWorkDate(todayWorkDate, offsetToMonday);

  const weekDays: AttendanceWeekDay[] = WEEKDAY_LABELS.map((label, index) => {
    const workDate = addDaysToWorkDate(mondayDate, index);
    const totalMinutes = minutesByDate.get(workDate) ?? 0;
    const isWorkingToday = activeSession?.workDate === workDate;
    let status: AttendanceWeekDay["status"] = "none";
    if (workDate > todayWorkDate) {
      status = "future";
    } else if (isWorkingToday) {
      status = "working";
    } else if (allWorkedDates.has(workDate)) {
      status = "present";
    }

    return {
      workDate,
      label,
      status,
      totalMinutes,
      hours: Number((totalMinutes / 60).toFixed(1)),
      checkInAt: firstCheckInByDate.get(workDate) ?? null,
      checkOutAt: lastCheckOutByDate.get(workDate) ?? null,
    };
  });

  return {
    orgTimezone: timeZone,
    todayWorkDate,
    todayMinutes: minutesByDate.get(todayWorkDate) ?? 0,
    presentDaysLast30: last30WorkedDates.size,
    averageHoursLast30,
    currentStreakDays,
    workModeBreakdown,
    weekDays,
  };
}
