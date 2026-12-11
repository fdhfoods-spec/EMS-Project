import { z } from "zod";

export const employmentTypeSchema = z.enum(["full-time", "part-time", "contract", "intern"]);
export const employmentStatusSchema = z.enum(["active", "inactive", "on_leave", "archived"]);
export const accountStatusSchema = z.enum(["pending", "invited", "active", "disabled"]);
export const workModeSchema = z.enum(["office", "remote", "hybrid"]);
export const employeeRoleSchema = z.enum(["admin", "manager", "employee"]);

export const employeeCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).default(""),
  employeeId: z.string().trim().max(30).default(""),
  role: employeeRoleSchema.default("employee"),
  departmentId: z.string().uuid().optional().nullable(),
  designationId: z.string().uuid().optional().nullable(),
  department: z.string().trim().max(120).default(""),
  designation: z.string().trim().max(120).default(""),
  managerId: z.string().uuid().optional().nullable(),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  employmentType: employmentTypeSchema.default("full-time"),
  employmentStatus: employmentStatusSchema.default("active"),
  accountStatus: accountStatusSchema.default("pending"),
  workMode: workModeSchema.default("office"),
  location: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(1000).default(""),
  onboardingId: z.string().uuid().optional().nullable(),
});

export const employeeUpdateSchema = employeeCreateSchema.partial().extend({
  email: z.string().trim().email().max(255).optional(),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(""),
  headProfileId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const designationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  departmentId: z.string().uuid().optional().nullable(),
  description: z.string().trim().max(500).default(""),
  isActive: z.boolean().default(true),
});

export type EmployeeCreateInput = z.infer<typeof employeeCreateSchema>;
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>;
export type DepartmentInput = z.infer<typeof departmentSchema>;
export type DesignationInput = z.infer<typeof designationSchema>;
