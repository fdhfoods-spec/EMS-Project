import { z } from "zod";

import {
  countWorkingDaysInRange,
  isHalfDayIncrement,
  isSunday,
  isValidIsoDate,
} from "@/lib/leave-utils";

export const leaveDurationTypeSchema = z.enum(["full_day", "half_day"]);

export const halfDayPeriodSchema = z.enum(["first_half", "second_half"]);

export const leaveRequestStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "cancelled",
]);

export const leaveUuidParamSchema = z
  .string()
  .uuid("Invalid identifier.");

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .refine(isValidIsoDate, "Date must be a valid calendar date.");

export const halfDayIncrementSchema = z
  .number()
  .finite("Value must be a finite number.")
  .min(0, "Days cannot be negative.")
  .max(366, "Days cannot exceed 366.")
  .refine(isHalfDayIncrement, "Days must be in 0.5-day increments.");

/**
 * Employee leave submission schema.
 * Strictly rejects any client-supplied profileId, totalDays, status, or reviewer fields.
 */
export const createLeaveRequestSchema = z
  .object({
    leaveTypeId: z.string().uuid("A valid leave type is required."),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    durationType: leaveDurationTypeSchema.default("full_day"),
    halfDayPeriod: halfDayPeriodSchema.nullable().optional(),
    reason: z
      .string()
      .trim()
      .max(1000, "Reason must be 1000 characters or fewer.")
      .optional()
      .default(""),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be earlier than start date.",
      });
      return;
    }

    if (data.startDate.slice(0, 4) !== data.endDate.slice(0, 4)) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message:
          "Leave requests cannot span across calendar years. Submit separate requests per year.",
      });
      return;
    }

    if (data.durationType === "half_day") {
      if (data.startDate !== data.endDate) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "Half-day leave must cover a single date.",
        });
      }
      if (!data.halfDayPeriod) {
        ctx.addIssue({
          code: "custom",
          path: ["halfDayPeriod"],
          message:
            "Half-day leave must specify First Half or Second Half.",
        });
      }
      if (isSunday(data.startDate)) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Leave cannot be requested on Sunday.",
        });
      }
      return;
    }

    // Full-day leave rules
    if (data.halfDayPeriod !== undefined && data.halfDayPeriod !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["halfDayPeriod"],
        message: "Full-day leave must not specify a half-day period.",
      });
    }

    const { workingDays } = countWorkingDaysInRange(
      data.startDate,
      data.endDate,
    );
    if (workingDays <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message:
          "Selected dates contain no working days (Sunday is excluded).",
      });
    }
  });

/**
 * Employee cancellation schema: strictly disallows tampering with any other fields.
 */
export const cancelLeaveRequestSchema = z.object({}).strict();

/**
 * Admin review schema: approve or reject a pending request.
 */
export const adminReviewLeaveRequestSchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    comment: z
      .string()
      .trim()
      .max(1000, "Reviewer comment must be 1000 characters or fewer.")
      .optional()
      .default(""),
  })
  .strict();

/**
 * Admin PATCH /api/admin/leave/[id] schema: approve, reject, or cancel a leave request.
 */
export const adminUpdateLeaveRequestSchema = z
  .object({
    status: z.enum(["approved", "rejected", "cancelled"]),
    reviewerComment: z
      .string()
      .trim()
      .max(1000, "Reviewer comment must be 1000 characters or fewer.")
      .optional()
      .default(""),
  })
  .strict();

/**
 * Admin balance allocation schema: allocates annual/carry-forward days without trusting usedDays.
 */
export const adminUpsertLeaveBalanceSchema = z
  .object({
    profileId: z.string().uuid("A valid employee profile ID is required."),
    leaveTypeId: z.string().uuid("A valid leave type ID is required."),
    year: z.number().int().min(2020).max(2100),
    allocatedDays: halfDayIncrementSchema,
    carriedForwardDays: halfDayIncrementSchema.optional().default(0),
  })
  .strict();

/**
 * Admin leave type creation schema.
 */
export const adminCreateLeaveTypeSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Code must be at least 2 characters.")
      .max(40, "Code must be 40 characters or fewer.")
      .regex(
        /^[a-z0-9_]+$/,
        "Code may only contain lowercase letters, numbers, and underscores.",
      ),
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(80, "Name must be 80 characters or fewer."),
    description: z.string().trim().max(500).optional().default(""),
    defaultDaysPerYear: halfDayIncrementSchema.optional().default(0),
    isPaid: z.boolean().optional().default(true),
    requiresBalance: z.boolean().optional().default(true),
    allowHalfDay: z.boolean().optional().default(true),
    isActive: z.boolean().optional().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.isPaid && data.requiresBalance) {
      ctx.addIssue({
        code: "custom",
        path: ["requiresBalance"],
        message: "Unpaid leave types cannot require a paid balance.",
      });
    }
  });

/**
 * Admin leave type configuration schema.
 */
export const adminUpdateLeaveTypeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    defaultDaysPerYear: halfDayIncrementSchema.optional(),
    isPaid: z.boolean().optional(),
    requiresBalance: z.boolean().optional(),
    allowHalfDay: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.isPaid === false && data.requiresBalance === true) {
      ctx.addIssue({
        code: "custom",
        path: ["requiresBalance"],
        message: "Unpaid leave types cannot require a paid balance.",
      });
    }
  });

export const leaveMeQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const adminLeaveQuerySchema = z.object({
  status: z
    .enum(["all", "pending", "approved", "rejected", "cancelled"])
    .default("all"),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  profileId: z.string().uuid("Invalid employee profile ID.").optional(),
  leaveTypeId: z.string().uuid("Invalid leave type ID.").optional(),
  department: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const adminLeaveBalancesQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  profileId: z.string().uuid("Invalid employee profile ID.").optional(),
  leaveTypeId: z.string().uuid("Invalid leave type ID.").optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export const adminLeaveTypesQuerySchema = z.object({
  activeOnly: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type CancelLeaveRequestInput = z.infer<typeof cancelLeaveRequestSchema>;
export type AdminReviewLeaveRequestInput = z.infer<
  typeof adminReviewLeaveRequestSchema
>;
export type AdminUpdateLeaveRequestInput = z.infer<
  typeof adminUpdateLeaveRequestSchema
>;
export type AdminUpsertLeaveBalanceInput = z.infer<
  typeof adminUpsertLeaveBalanceSchema
>;
export type AdminCreateLeaveTypeInput = z.infer<
  typeof adminCreateLeaveTypeSchema
>;
export type AdminUpdateLeaveTypeInput = z.infer<
  typeof adminUpdateLeaveTypeSchema
>;
export type LeaveMeQuery = z.infer<typeof leaveMeQuerySchema>;
export type AdminLeaveQuery = z.infer<typeof adminLeaveQuerySchema>;
export type AdminLeaveBalancesQuery = z.infer<
  typeof adminLeaveBalancesQuerySchema
>;
export type AdminLeaveTypesQuery = z.infer<typeof adminLeaveTypesQuerySchema>;
