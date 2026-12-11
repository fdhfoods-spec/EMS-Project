import type { Department, EmployeeRole } from "@/types";

export type OnboardingStatus =
  | "DRAFT"
  | "OFFER_SENT"
  | "OFFER_ACCEPTED"
  | "OFFER_DECLINED"
  | "WELCOME_SENT"
  | "ACCOUNT_PENDING"
  | "PROFILE_SETUP"
  | "DIGITAL_ID_READY"
  | "ACTIVE";

export type EmploymentType = "full-time" | "part-time" | "contract" | "intern";

export type OfferTemplateId = "classic" | "warm" | "concise";

export type OnboardingTone =
  | "muted"
  | "info"
  | "primary"
  | "success"
  | "warning"
  | "danger";

export interface OnboardingOffer {
  templateId: OfferTemplateId;
  content: string;
  emailSubject: string;
  emailMessage: string;
  sentAt: string | null;
}

export interface OnboardingWelcomeEmail {
  subject: string;
  message: string;
  sentAt: string | null;
}

export interface OnboardingEmployee {
  id: string;
  token: string;
  fullName: string;
  personalEmail: string;
  phone: string;
  department: Department;
  designation: string;
  joiningDate: string;
  employeeId: string;
  role: EmployeeRole;
  employmentType: EmploymentType;
  managerId: string;
  managerName?: string;
  accountInvited?: boolean;
  accountActivated?: boolean;
  accountStatus?: "pending" | "invited" | "active" | "disabled" | "unprovisioned";
  offerEmailStatus?: EmailDispatchStatus | null;
  welcomeEmailStatus?: EmailDispatchStatus | null;
  inviteEmailStatus?: EmailDispatchStatus | null;
  status: OnboardingStatus;
  offer: OnboardingOffer;
  welcome: OnboardingWelcomeEmail;
  createdAt: string;
  updatedAt: string;
  acceptedAt: string | null;
  declinedAt: string | null;
  completedAt: string | null;
}

export type PublicOfferEmployee = Pick<
  OnboardingEmployee,
  | "fullName"
  | "designation"
  | "department"
  | "joiningDate"
  | "employmentType"
  | "status"
  | "offer"
  | "createdAt"
> & {
  managerName?: string;
  welcome: Pick<OnboardingWelcomeEmail, "sentAt">;
};

export type OfferLetterEmployee = PublicOfferEmployee &
  Partial<
    Pick<OnboardingEmployee, "personalEmail" | "employeeId" | "managerId">
  >;

export type OnboardingMode = "supabase";

export type EmailDispatchStatus = "sent" | "failed" | "preview";

export interface EmailDispatchResult {
  status: EmailDispatchStatus;
  message: string;
  error?: string;
}

export interface OnboardingActionResult {
  onboarding: OnboardingEmployee;
  email: EmailDispatchResult | null;
}

export interface OfferLinkResult {
  url: string;
  expiresAt: string;
}

export interface OnboardingManagerOption {
  id: string;
  name: string;
  designation: string;
  department: string;
}

export interface OnboardingDraftInput {
  fullName: string;
  personalEmail: string;
  phone: string;
  department: Department;
  designation: string;
  joiningDate: string;
  employeeId: string;
  role: EmployeeRole;
  employmentType: EmploymentType;
  managerId: string;
  managerName?: string;
  offerTemplateId: OfferTemplateId;
  offerLetterContent: string;
  offerEmailSubject: string;
  offerEmailMessage: string;
  welcomeEmailSubject: string;
  welcomeEmailMessage: string;
}

export interface OfferLetterTemplate {
  id: OfferTemplateId;
  name: string;
  description: string;
  content: string;
  accent: "primary" | "success" | "info";
}

export interface OnboardingStatusMeta {
  label: string;
  description: string;
  tone: OnboardingTone;
  dot: string;
}

export interface OnboardingProgressStep {
  key: string;
  label: string;
  description: string;
}

export interface OnboardingAdvanceAction {
  label: string;
  description: string;
  next: OnboardingStatus;
}
