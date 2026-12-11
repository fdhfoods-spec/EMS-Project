import type {
  AttendanceDay,
  AttendanceOverview,
  AttendanceRecord,
} from "@/types";
import { currentEmployeeId } from "./employees";

function startOfWeek(date: Date) {
  const next = new Date(date);
  const day = next.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + diff);
  next.setHours(0, 0, 0, 0);
  return next;
}

function isoAt(date: Date, hours: number, minutes: number) {
  const next = new Date(date);
  next.setHours(hours, minutes, 0, 0);
  return next.toISOString();
}

const weekStart = startOfWeek(new Date());

const seededDays: Array<{
  offset: number;
  status: AttendanceDay["status"];
  inHour?: number;
  inMinute?: number;
  outHour?: number;
  outMinute?: number;
  hours?: number;
}> = [
  { offset: 0, status: "present", inHour: 9, inMinute: 8, outHour: 18, outMinute: 22, hours: 8.9 },
  { offset: 1, status: "present", inHour: 9, inMinute: 5, outHour: 18, outMinute: 35, hours: 9.1 },
  { offset: 2, status: "late", inHour: 9, inMinute: 41, outHour: 18, outMinute: 50, hours: 8.6 },
  { offset: 3, status: "leave", hours: 0 },
  { offset: 4, status: "present", inHour: 9, inMinute: 12, hours: 0 },
];

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const days: AttendanceDay[] = seededDays.map((seed, index) => {
  const date = new Date(weekStart);
  date.setDate(date.getDate() + seed.offset);
  const isFuture = date.getTime() > new Date().setHours(23, 59, 59, 999);
  return {
    date: date.toISOString(),
    label: weekdayLabels[index],
    status: isFuture ? "weekend" : seed.status,
    checkInAt:
      seed.inHour !== undefined && !isFuture
        ? isoAt(date, seed.inHour, seed.inMinute ?? 0)
        : undefined,
    checkOutAt:
      seed.outHour !== undefined && !isFuture
        ? isoAt(date, seed.outHour, seed.outMinute ?? 0)
        : undefined,
    hours: isFuture ? 0 : seed.hours,
  };
});

const today = new Date();
today.setHours(9, 12, 0, 0);

export const todayAttendance: AttendanceRecord = {
  id: `attendance-${today.toISOString().slice(0, 10)}`,
  employeeId: currentEmployeeId,
  date: today.toISOString().slice(0, 10),
  checkInAt: today.toISOString(),
  checkOutAt: null,
  status: "working",
  method: "face",
  workMode: "hybrid",
  breakMinutes: 0,
  totalMinutes: null,
};

export const attendanceOverview: AttendanceOverview = {
  streak: 12,
  onTimeRate: 96,
  presentDays: 18,
  lateDays: 1,
  leaveDays: 2,
  averageHours: 8.6,
  days,
  today: todayAttendance,
};

export const attendanceHistory: AttendanceRecord[] = Array.from({ length: 8 }).map(
  (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (index + 1));
    while (date.getDay() === 0 || date.getDay() === 6) {
      date.setDate(date.getDate() - 1);
    }
    const checkIn = new Date(date);
    checkIn.setHours(9, 4 + index, 0, 0);
    const checkOut = new Date(date);
    checkOut.setHours(18, 10 + index * 2, 0, 0);
    return {
      id: `history-${index}`,
      employeeId: currentEmployeeId,
      date: date.toISOString().slice(0, 10),
      checkInAt: checkIn.toISOString(),
      checkOutAt: checkOut.toISOString(),
      status: index === 3 ? "on-leave" : "checked-out",
      method: index % 2 === 0 ? "face" : "geo",
      workMode: index % 3 === 0 ? "office" : "remote",
      breakMinutes: 40,
      totalMinutes: index === 3 ? 0 : 8 * 60 + index * 7,
    } satisfies AttendanceRecord;
  },
);
