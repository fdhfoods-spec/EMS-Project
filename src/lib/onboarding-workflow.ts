import type { OnboardingEmployee, OnboardingStatus } from "@/types/onboarding";

export type OnboardingStageKey =
  | "personal_info"
  | "employment_info"
  | "department_designation"
  | "contact_info"
  | "onboarding_details"
  | "account_activation"
  | "final_completion";

export interface OnboardingStageItem {
  key: OnboardingStageKey;
  label: string;
  description: string;
  completed: boolean;
  owner: "admin" | "employee" | "shared";
  missingFields: string[];
}

export interface OnboardingStageEvaluation {
  stages: OnboardingStageItem[];
  completedCount: number;
  totalCount: number;
  percentComplete: number;
  outstandingStages: OnboardingStageItem[];
  isComplete: boolean;
}

export interface OnboardingStageInput {
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  bio?: string | null;
  employeeId?: string | null;
  joiningDate?: string | null;
  employmentType?: string | null;
  role?: string | null;
  department?: string | null;
  designation?: string | null;
  accountStatus?: string | null;
  hasAuthUser?: boolean;
  onboardingStatus?: OnboardingStatus | null;
  offerReady?: boolean;
  completedAt?: string | null;
}

export interface AdminOnboardingSummaryMetrics {
  total: number;
  notStarted: number;
  inProgress: number;
  completed: number;
  pendingInvitations: number;
  accountsActivated: number;
  declined: number;
  recentlyOnboarded: OnboardingEmployee[];
}

const IN_PROGRESS_STATUSES = new Set<OnboardingStatus>([
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "WELCOME_SENT",
  "ACCOUNT_PENDING",
  "PROFILE_SETUP",
  "DIGITAL_ID_READY",
]);

const PENDING_INVITATION_STATUSES = new Set<OnboardingStatus>([
  "OFFER_ACCEPTED",
  "WELCOME_SENT",
  "ACCOUNT_PENDING",
]);

function hasText(value?: string | null, minLen = 1): boolean {
  return typeof value === "string" && value.trim().length >= minLen;
}

/**
 * Evaluates the 7 structured onboarding stages consistently for both
 * admin onboarding records and authenticated employee self-service views.
 */
export function evaluateOnboardingStages(
  input: OnboardingStageInput,
): OnboardingStageEvaluation {
  const resolvedName =
    (input.fullName ?? "").trim() ||
    `${input.firstName ?? ""} ${input.lastName ?? ""}`.trim();

  // 1. Personal information
  const personalMissing: string[] = [];
  if (resolvedName.length < 2) personalMissing.push("Full name");
  if (!hasText(input.email, 3) || !(input.email ?? "").includes("@")) {
    personalMissing.push("Email address");
  }

  // 2. Employment information
  const employmentMissing: string[] = [];
  if (!hasText(input.employeeId, 1)) employmentMissing.push("Employee ID");
  if (!hasText(input.joiningDate, 8)) employmentMissing.push("Joining date");
  if (!hasText(input.employmentType, 2)) {
    employmentMissing.push("Employment type");
  }
  if (!hasText(input.role, 2)) employmentMissing.push("Role");

  // 3. Department & designation
  const orgMissing: string[] = [];
  if (!hasText(input.department, 2)) orgMissing.push("Department");
  if (!hasText(input.designation, 2)) orgMissing.push("Designation");

  // 4. Contact information
  const contactMissing: string[] = [];
  const phoneDigits = (input.phone ?? "").replace(/\D/g, "");
  if (phoneDigits.length < 7) contactMissing.push("Phone number");
  // Location is required on employee self-service profile when onboarding record isn't draft-only
  if (input.location !== undefined && !hasText(input.location, 2)) {
    contactMissing.push("Work location");
  }

  // 5. Required onboarding details
  const detailsMissing: string[] = [];
  const hasBio = hasText(input.bio, 5);
  const hasOfferReady = Boolean(input.offerReady);
  const onboardingPastOffer =
    input.onboardingStatus !== null &&
    input.onboardingStatus !== undefined &&
    input.onboardingStatus !== "DRAFT" &&
    input.onboardingStatus !== "OFFER_DECLINED";
  if (!hasBio && !hasOfferReady && !onboardingPastOffer) {
    detailsMissing.push("Profile bio or onboarding details");
  }

  // 6. Account invitation & activation
  // Never mark an account activated unless a real authenticated account is linked.
  const accountMissing: string[] = [];
  const isAccountActive =
    Boolean(input.hasAuthUser) && input.accountStatus === "active";
  if (!isAccountActive) {
    if (input.hasAuthUser || input.accountStatus === "invited") {
      accountMissing.push("Password setup & account activation");
    } else {
      accountMissing.push("Account invitation");
    }
  }

  // 7. Final onboarding completion
  const priorStagesComplete =
    personalMissing.length === 0 &&
    employmentMissing.length === 0 &&
    orgMissing.length === 0 &&
    contactMissing.length === 0 &&
    detailsMissing.length === 0 &&
    accountMissing.length === 0;

  const isExplicitlyComplete =
    input.onboardingStatus === "ACTIVE" ||
    Boolean(input.completedAt) ||
    (!input.onboardingStatus && priorStagesComplete);

  const completionMissing: string[] = [];
  if (!isExplicitlyComplete) {
    completionMissing.push("Final admin completion sign-off");
  }

  const stages: OnboardingStageItem[] = [
    {
      key: "personal_info",
      label: "Personal information",
      description: "Full legal name and primary email address.",
      completed: personalMissing.length === 0,
      owner: "shared",
      missingFields: personalMissing,
    },
    {
      key: "employment_info",
      label: "Employment information",
      description: "Employee ID, joining date, employment type, and role.",
      completed: employmentMissing.length === 0,
      owner: "admin",
      missingFields: employmentMissing,
    },
    {
      key: "department_designation",
      label: "Department & designation",
      description: "Assigned department and job title.",
      completed: orgMissing.length === 0,
      owner: "admin",
      missingFields: orgMissing,
    },
    {
      key: "contact_info",
      label: "Contact information",
      description: "Verified phone number and work location.",
      completed: contactMissing.length === 0,
      owner: "employee",
      missingFields: contactMissing,
    },
    {
      key: "onboarding_details",
      label: "Required onboarding details",
      description: "Short workspace bio and onboarding readiness details.",
      completed: detailsMissing.length === 0,
      owner: "shared",
      missingFields: detailsMissing,
    },
    {
      key: "account_activation",
      label: "Account invitation & activation",
      description: "Orbit account invited, password set, and login active.",
      completed: accountMissing.length === 0,
      owner: "shared",
      missingFields: accountMissing,
    },
    {
      key: "final_completion",
      label: "Final onboarding completion",
      description: "Onboarding journey verified and marked active.",
      completed: isExplicitlyComplete,
      owner: "admin",
      missingFields: completionMissing,
    },
  ];

  const completedCount = stages.filter((s) => s.completed).length;
  const totalCount = stages.length;
  const percentComplete = Math.round((completedCount / totalCount) * 100);
  const outstandingStages = stages.filter((s) => !s.completed);

  return {
    stages,
    completedCount,
    totalCount,
    percentComplete,
    outstandingStages,
    isComplete: completedCount === totalCount,
  };
}

/**
 * Computes real dashboard metrics from live onboarding records.
 */
export function computeAdminOnboardingSummary(
  records: readonly OnboardingEmployee[],
): AdminOnboardingSummaryMetrics {
  let notStarted = 0;
  let inProgress = 0;
  let completed = 0;
  let pendingInvitations = 0;
  let accountsActivated = 0;
  let declined = 0;

  for (const record of records) {
    if (record.status === "DRAFT") {
      notStarted += 1;
    } else if (record.status === "ACTIVE") {
      completed += 1;
    } else if (record.status === "OFFER_DECLINED") {
      declined += 1;
    } else if (IN_PROGRESS_STATUSES.has(record.status)) {
      inProgress += 1;
    }

    const isActivated = Boolean(record.accountActivated);
    if (isActivated) {
      accountsActivated += 1;
    }

    // Pending invitation = active onboarding record whose account is NOT yet activated
    // and is either awaiting an invitation or awaiting invited-user password activation.
    const isTerminal =
      record.status === "ACTIVE" || record.status === "OFFER_DECLINED";
    if (!isTerminal && !isActivated) {
      const awaitingInviteOrActivation =
        record.accountStatus === "invited" ||
        PENDING_INVITATION_STATUSES.has(record.status) ||
        (record.status !== "DRAFT" && !record.accountInvited);
      if (awaitingInviteOrActivation) {
        pendingInvitations += 1;
      }
    }
  }

  const recentlyOnboarded = records
    .filter((record) => record.status === "ACTIVE")
    .sort((a, b) => {
      const aTime = a.completedAt ?? a.updatedAt;
      const bTime = b.completedAt ?? b.updatedAt;
      return bTime.localeCompare(aTime);
    })
    .slice(0, 5);

  return {
    total: records.length,
    notStarted,
    inProgress,
    completed,
    pendingInvitations,
    accountsActivated,
    declined,
    recentlyOnboarded,
  };
}
