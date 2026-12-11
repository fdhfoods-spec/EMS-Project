import { z } from "zod";

export const attendanceWorkModeSchema = z.enum(["office", "remote", "hybrid"]);

export const attendanceCheckInSchema = z
  .object({
    workMode: attendanceWorkModeSchema.optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Notes must be 500 characters or fewer.")
      .optional(),
  })
  .strict();

export const attendanceCheckOutSchema = z
  .object({
    notes: z
      .string()
      .trim()
      .max(500, "Notes must be 500 characters or fewer.")
      .optional(),
  })
  .strict();

export const attendanceMeQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const adminAttendanceQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type AttendanceWorkMode = z.infer<typeof attendanceWorkModeSchema>;
export type AttendanceCheckInInput = z.infer<typeof attendanceCheckInSchema>;
export type AttendanceCheckOutInput = z.infer<typeof attendanceCheckOutSchema>;
export type AttendanceMeQuery = z.infer<typeof attendanceMeQuerySchema>;
export type AdminAttendanceQuery = z.infer<typeof adminAttendanceQuerySchema>;
