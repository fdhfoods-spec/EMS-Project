import { z } from "zod";

export const departmentSchema = z.enum([
  "Engineering",
  "Design",
  "Product",
  "Marketing",
  "People",
]);

export const employeeRoleSchema = z.enum(["admin", "manager", "employee"]);

export const employmentTypeSchema = z.enum([
  "full-time",
  "part-time",
  "contract",
  "intern",
]);

export const offerTemplateIdSchema = z.enum(["classic", "warm", "concise"]);

export const onboardingStatusSchema = z.enum([
  "DRAFT",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "OFFER_DECLINED",
  "WELCOME_SENT",
  "ACCOUNT_PENDING",
  "PROFILE_SETUP",
  "DIGITAL_ID_READY",
  "ACTIVE",
]);

export const onboardingDraftSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  personalEmail: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(40),
  department: departmentSchema,
  designation: z.string().trim().min(2).max(120),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  employeeId: z.string().trim().min(1).max(40),
  role: employeeRoleSchema,
  employmentType: employmentTypeSchema,
  managerId: z.string().trim().max(120).default(""),
  managerName: z.string().trim().max(120).optional(),
  offerTemplateId: offerTemplateIdSchema,
  offerLetterContent: z.string().trim().min(20).max(20_000),
  offerEmailSubject: z.string().trim().min(3).max(200),
  offerEmailMessage: z.string().trim().min(10).max(10_000),
  welcomeEmailSubject: z.string().trim().min(3).max(200),
  welcomeEmailMessage: z.string().trim().min(10).max(10_000),
});

// Draft autosave intentionally accepts incomplete personal details. The
// server validates a complete record again before sending an offer.
export const onboardingDraftSaveSchema = z.object({
  fullName: z.string().trim().max(120).default(""),
  personalEmail: z.string().trim().max(254).default(""),
  phone: z.string().trim().max(40).default(""),
  department: departmentSchema.default("Engineering"),
  designation: z.string().trim().max(120).default(""),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  employeeId: z.string().trim().max(40).default(""),
  role: employeeRoleSchema.default("employee"),
  employmentType: employmentTypeSchema.default("full-time"),
  managerId: z.string().trim().max(120).default(""),
  managerName: z.string().trim().max(120).optional(),
  offerTemplateId: offerTemplateIdSchema.default("classic"),
  offerLetterContent: z.string().trim().max(20_000).default(""),
  offerEmailSubject: z.string().trim().max(200).default(""),
  offerEmailMessage: z.string().trim().max(10_000).default(""),
  welcomeEmailSubject: z.string().trim().max(200).default(""),
  welcomeEmailMessage: z.string().trim().max(10_000).default(""),
});

export const onboardingStatusUpdateSchema = z.object({
  status: onboardingStatusSchema,
});

export const welcomeEmailSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(20).max(10_000),
});

export const inviteSchema = z.object({
  redirectTo: z.string().trim().max(2048).optional(),
});

export type OnboardingDraftPayload = z.infer<typeof onboardingDraftSchema>;
