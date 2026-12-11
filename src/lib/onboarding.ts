import type { Department, EmployeeRole } from "@/types";
import type {
  EmploymentType,
  OfferLetterEmployee,
  OnboardingAdvanceAction,
  OnboardingEmployee,
  OnboardingProgressStep,
  OnboardingStatus,
  OnboardingStatusMeta,
  OnboardingTone,
  PublicOfferEmployee,
} from "@/types/onboarding";
import { companyProfile } from "@/lib/mock-data/onboarding";

export const departments: Department[] = [
  "Engineering",
  "Design",
  "Product",
  "Marketing",
  "People",
];

export const employmentTypeLabels: Record<EmploymentType, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  intern: "Internship",
};

export const employeeRoleLabels: Record<EmployeeRole, string> = {
  admin: "Admin",
  manager: "Manager",
  employee: "Employee",
};

export const onboardingStatusMeta: Record<OnboardingStatus, OnboardingStatusMeta> = {
  DRAFT: {
    label: "Draft",
    description: "Details saved, offer not sent yet",
    tone: "muted",
    dot: "bg-muted-foreground/50",
  },
  OFFER_SENT: {
    label: "Offer sent",
    description: "Waiting for the candidate to respond",
    tone: "info",
    dot: "bg-info",
  },
  OFFER_ACCEPTED: {
    label: "Offer accepted",
    description: "Ready for the welcome email",
    tone: "primary",
    dot: "bg-primary",
  },
  OFFER_DECLINED: {
    label: "Offer declined",
    description: "The candidate declined the offer",
    tone: "danger",
    dot: "bg-danger",
  },
  WELCOME_SENT: {
    label: "Welcome sent",
    description: "Account activation is next",
    tone: "warning",
    dot: "bg-warning",
  },
  ACCOUNT_PENDING: {
    label: "Account pending",
    description: "Access is being provisioned",
    tone: "warning",
    dot: "bg-warning",
  },
  PROFILE_SETUP: {
    label: "Profile setup",
    description: "Building their Orbit profile",
    tone: "info",
    dot: "bg-info",
  },
  DIGITAL_ID_READY: {
    label: "Digital ID ready",
    description: "One step away from activation",
    tone: "success",
    dot: "bg-success",
  },
  ACTIVE: {
    label: "Active employee",
    description: "Fully onboarded and ready",
    tone: "success",
    dot: "bg-success",
  },
};

export const onboardingProgressSteps: OnboardingProgressStep[] = [
  {
    key: "created",
    label: "Employee created",
    description: "Profile and role captured",
  },
  {
    key: "offer-sent",
    label: "Offer letter sent",
    description: "Delivered to personal email",
  },
  {
    key: "offer-accepted",
    label: "Offer accepted",
    description: "The candidate said yes",
  },
  {
    key: "welcome-sent",
    label: "Welcome email sent",
    description: "First-day details shared",
  },
  {
    key: "account-activated",
    label: "Account setup",
    description: "Invitation sent & account activated",
  },
  {
    key: "profile-completed",
    label: "Profile completed",
    description: "Bio, skills, and preferences",
  },
  {
    key: "digital-id",
    label: "Digital ID ready",
    description: "Secure employee identity",
  },
  {
    key: "active",
    label: "Active employee",
    description: "Welcome to the team",
  },
];

const completedStepsByStatus: Record<OnboardingStatus, number> = {
  DRAFT: 1,
  OFFER_SENT: 2,
  OFFER_ACCEPTED: 3,
  OFFER_DECLINED: 2,
  WELCOME_SENT: 4,
  ACCOUNT_PENDING: 4,
  PROFILE_SETUP: 5,
  DIGITAL_ID_READY: 7,
  ACTIVE: 8,
};

export function getOnboardingStatusMeta(status: OnboardingStatus) {
  return onboardingStatusMeta[status];
}

export interface OnboardingProgressAccountContext {
  accountActivated?: boolean;
  accountInvited?: boolean;
  accountStatus?: "pending" | "invited" | "active" | "disabled" | "unprovisioned";
}

export function getOnboardingProgress(
  status: OnboardingStatus,
  account?: OnboardingProgressAccountContext,
) {
  let completed = completedStepsByStatus[status];
  const total = onboardingProgressSteps.length;

  // Never infer account activation from onboarding status alone.
  // Step index 4 ("Account setup") can only be marked complete when accountActivated === true.
  const hasExplicitAccountInfo =
    account !== undefined && account.accountActivated !== undefined;
  if (hasExplicitAccountInfo && !account.accountActivated && completed > 4) {
    completed = 4;
  }

  const percent = Math.round((completed / total) * 100);
  const activeIndex = Math.min(completed, total - 1);
  const current = onboardingProgressSteps[activeIndex];

  let currentLabel: string;
  if (status === "OFFER_DECLINED") {
    currentLabel = "Offer declined";
  } else if (status === "ACTIVE" && (!hasExplicitAccountInfo || account.accountActivated)) {
    currentLabel = "Onboarding complete";
  } else if (activeIndex === 4) {
    if (account?.accountActivated) {
      currentLabel = "Account activated";
    } else if (
      account?.accountInvited ||
      account?.accountStatus === "invited" ||
      status === "ACCOUNT_PENDING"
    ) {
      currentLabel = "Next: Awaiting account activation";
    } else {
      currentLabel = "Next: Send account invitation";
    }
  } else {
    currentLabel = `Next: ${current.label}`;
  }

  return {
    completed,
    total,
    percent,
    activeIndex,
    currentLabel,
    terminal: status === "OFFER_DECLINED",
  };
}

export function getAdvanceAction(
  status: OnboardingStatus,
): OnboardingAdvanceAction | null {
  switch (status) {
    case "WELCOME_SENT":
    case "ACCOUNT_PENDING":
      return {
        label: "Activate account",
        description: "Provision Orbit access and begin profile setup.",
        next: "PROFILE_SETUP",
      };
    case "PROFILE_SETUP":
      return {
        label: "Complete profile",
        description: "Mark their profile as ready for the team directory.",
        next: "DIGITAL_ID_READY",
      };
    case "DIGITAL_ID_READY":
      return {
        label: "Activate employee",
        description: "Welcome them in — their Orbit journey starts now.",
        next: "ACTIVE",
      };
    default:
      return null;
  }
}

export function getStatusToneVariant(tone: OnboardingTone) {
  return {
    muted: "muted",
    info: "info",
    primary: "soft",
    success: "success",
    warning: "warning",
    danger: "danger",
  }[tone] as "muted" | "info" | "soft" | "success" | "warning" | "danger";
}

export function formatDisplayDate(value: string | Date) {
  const date =
    typeof value === "string"
      ? new Date(value.length === 10 ? `${value}T12:00:00` : value)
      : value;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatShortDate(value: string | Date) {
  const date =
    typeof value === "string"
      ? new Date(value.length === 10 ? `${value}T12:00:00` : value)
      : value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function toDateInputValue(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toISOString().slice(0, 10);
}

export function getNextEmployeeId(onboardings: OnboardingEmployee[]) {
  const highest = onboardings.reduce((maximum, employee) => {
    const numeric = Number.parseInt(employee.employeeId.replace(/\D/g, ""), 10);
    return Number.isFinite(numeric) ? Math.max(maximum, numeric) : maximum;
  }, 0);
  return `EMP${String(highest + 1).padStart(3, "0")}`;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function buildOfferToken(fullName: string, id: string) {
  const slug = slugify(fullName) || "new-teammate";
  return `orbit-offer-${slug}-${id.slice(-4)}`;
}

export function getResponseDeadline(
  employee: Pick<OnboardingEmployee, "offer" | "createdAt">,
) {
  const base = new Date(employee.offer.sentAt ?? employee.createdAt);
  base.setDate(base.getDate() + 7);
  return base;
}

export function buildTemplateContext(
  employee: OfferLetterEmployee,
  managerNameOverride?: string,
) {
  return {
    employee_name: employee.fullName,
    designation: employee.designation,
    department: employee.department,
    joining_date: formatDisplayDate(employee.joiningDate),
    company_name: companyProfile.name,
    employee_id: employee.employeeId ?? "Private",
    reporting_manager:
      managerNameOverride ?? employee.managerName ?? "People Experience",
    employment_type: employmentTypeLabels[employee.employmentType],
    response_deadline: formatDisplayDate(getResponseDeadline(employee)),
  };
}

export function renderTemplate(
  template: string,
  context: Record<string, string>,
) {
  return template.replace(/\{\{\s*([\w_]+)\s*\}\}/g, (match, key: string) => {
    return context[key] ?? match;
  });
}

export function getTemplatePreviewContext(employee: OnboardingEmployee) {
  return buildTemplateContext(employee);
}

export interface OnboardingTimelineItem {
  label: string;
  description: string;
  at: string | null;
  tone: "success" | "primary" | "info" | "warning" | "danger";
}

export function getOnboardingTimeline(
  employee: OnboardingEmployee,
): OnboardingTimelineItem[] {
  const items: OnboardingTimelineItem[] = [
    {
      label: "Employee created",
      description: "Profile details and role captured",
      at: employee.createdAt,
      tone: "primary",
    },
    {
      label:
        employee.offerEmailStatus === "preview"
          ? "Offer preview recorded"
          : "Offer letter sent",
      description:
        employee.offerEmailStatus === "preview"
          ? "Recorded as preview (email provider not configured)"
          : `Sent to ${employee.personalEmail}`,
      at: employee.offer.sentAt,
      tone: "info",
    },
    {
      label: employee.declinedAt ? "Offer declined" : "Offer accepted",
      description: employee.declinedAt
        ? "The candidate declined the offer"
        : "The candidate said yes",
      at: employee.acceptedAt ?? employee.declinedAt,
      tone: employee.declinedAt ? "danger" : "success",
    },
    {
      label:
        employee.welcomeEmailStatus === "preview"
          ? "Welcome preview recorded"
          : "Welcome email sent",
      description:
        employee.welcomeEmailStatus === "preview"
          ? "Recorded as preview (email provider not configured)"
          : "First-day details and next steps shared",
      at: employee.welcome.sentAt,
      tone: "warning",
    },
    {
      label: "Onboarding complete",
      description: "Ready to make an impact from day one",
      at: employee.completedAt,
      tone: "success",
    },
  ];

  return items
    .filter((item) => item.at)
    .sort(
      (a, b) =>
        new Date(a.at ?? 0).getTime() - new Date(b.at ?? 0).getTime(),
    );
}
export function toPublicOfferEmployee(
  employee: Pick<
    OnboardingEmployee,
    | "fullName"
    | "designation"
    | "department"
    | "joiningDate"
    | "employmentType"
    | "status"
    | "managerName"
    | "offer"
    | "welcome"
    | "createdAt"
  >,
): PublicOfferEmployee {
  return {
    fullName: employee.fullName,
    designation: employee.designation,
    department: employee.department,
    joiningDate: employee.joiningDate,
    employmentType: employee.employmentType,
    status: employee.status,
    managerName: employee.managerName,
    offer: employee.offer,
    welcome: { sentAt: employee.welcome.sentAt },
    createdAt: employee.createdAt,
  };
}
