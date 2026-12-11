import { z } from "zod";

export const uuidSchema = z.string().uuid();

const optionalNullableUuid = z.preprocess(
  (value) => (value === "" ? null : value),
  z.string().uuid().nullable().optional(),
);

const optionalNullableDate = z.preprocess(
  (value) => (value === "" ? null : value),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
    .nullable()
    .optional(),
);

export const employmentTypeSchema = z.enum([
  "full-time",
  "part-time",
  "contract",
  "intern",
]);
export const employmentStatusSchema = z.enum([
  "active",
  "inactive",
  "on_leave",
  "archived",
]);
export const accountStatusSchema = z.enum([
  "pending",
  "invited",
  "active",
  "disabled",
]);
export const workModeSchema = z.enum(["office", "remote", "hybrid"]);
export const employeeRoleSchema = z.enum(["admin", "manager", "employee"]);

export const employeeCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  phone: z.string().trim().max(40).default(""),
  employeeId: z.string().trim().max(30).default(""),
  role: employeeRoleSchema.default("employee"),
  departmentId: optionalNullableUuid,
  designationId: optionalNullableUuid,
  department: z.string().trim().max(120).default(""),
  designation: z.string().trim().max(120).default(""),
  managerId: optionalNullableUuid,
  joiningDate: optionalNullableDate,
  employmentType: employmentTypeSchema.default("full-time"),
  employmentStatus: employmentStatusSchema.default("active"),
  accountStatus: accountStatusSchema.default("pending"),
  workMode: workModeSchema.default("office"),
  location: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(1000).default(""),
  onboardingId: optionalNullableUuid,
});

// Explicit optional fields without .default() so PATCH never overwrites omitted fields.
export const employeeUpdateSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    email: z
      .string()
      .trim()
      .email()
      .max(255)
      .transform((value) => value.toLowerCase())
      .optional(),
    phone: z.string().trim().max(40).optional(),
    employeeId: z.string().trim().min(1).max(30).optional(),
    role: employeeRoleSchema.optional(),
    departmentId: optionalNullableUuid,
    designationId: optionalNullableUuid,
    department: z.string().trim().max(120).optional(),
    designation: z.string().trim().max(120).optional(),
    managerId: optionalNullableUuid,
    joiningDate: optionalNullableDate,
    employmentType: employmentTypeSchema.optional(),
    employmentStatus: employmentStatusSchema.optional(),
    accountStatus: accountStatusSchema.optional(),
    workMode: workModeSchema.optional(),
    location: z.string().trim().max(120).optional(),
    bio: z.string().trim().max(1000).optional(),
    onboardingId: optionalNullableUuid,
  })
  .strict();

export const employeeListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  departmentId: z.string().uuid().optional(),
  designationId: z.string().uuid().optional(),
  status: employmentStatusSchema.optional(),
  accountStatus: accountStatusSchema.optional(),
  includeArchived: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

export const employeeInviteSchema = z.object({
  redirectTo: z.string().trim().max(2048).optional(),
  resend: z.boolean().optional(),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(""),
  headProfileId: optionalNullableUuid,
  isActive: z.boolean().default(true),
});

export const departmentUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    headProfileId: optionalNullableUuid,
    isActive: z.boolean().optional(),
  })
  .strict();

export const designationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  departmentId: optionalNullableUuid,
  description: z.string().trim().max(500).default(""),
  isActive: z.boolean().default(true),
});

export const designationUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    departmentId: optionalNullableUuid,
    description: z.string().trim().max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type EmployeeCreateInput = z.infer<typeof employeeCreateSchema>;
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>;
export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;
export type EmployeeInviteInput = z.infer<typeof employeeInviteSchema>;
export type DepartmentInput = z.infer<typeof departmentSchema>;
export type DepartmentUpdateInput = z.infer<typeof departmentUpdateSchema>;
export type DesignationInput = z.infer<typeof designationSchema>;
export type DesignationUpdateInput = z.infer<typeof designationUpdateSchema>;
