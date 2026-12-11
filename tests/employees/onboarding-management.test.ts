import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  computeAdminOnboardingSummary,
  evaluateOnboardingStages,
} from "@/lib/onboarding-workflow";
import { getOnboardingProgress } from "@/lib/onboarding";
import {
  employeeOnboardingSelfUpdateSchema,
  onboardingStatusUpdateSchema,
  onboardingUuidParamSchema,
} from "@/lib/validation/onboarding";
import { secondaryNav } from "@/lib/constants";
import type { OnboardingEmployee } from "@/types/onboarding";
import { ApiError } from "@/lib/server/api";

// Mock auth, service, and rate-limit dependencies for API route tests
const {
  mockRequireAdmin,
  mockRequireAuthenticatedProfile,
  mockGetOnboardingDetailWithHistory,
  mockUpdateOnboardingRecord,
  mockGetMyOnboardingState,
  mockUpdateMyOnboardingDetails,
  mockListOnboardingRecords,
  mockCreateOnboardingRecord,
  mockConsumeRateLimit,
} = vi.hoisted(() => ({
  mockRequireAdmin: vi.fn(),
  mockRequireAuthenticatedProfile: vi.fn(),
  mockGetOnboardingDetailWithHistory: vi.fn(),
  mockUpdateOnboardingRecord: vi.fn(),
  mockGetMyOnboardingState: vi.fn(),
  mockUpdateMyOnboardingDetails: vi.fn(),
  mockListOnboardingRecords: vi.fn(),
  mockCreateOnboardingRecord: vi.fn(),
  mockConsumeRateLimit: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  requireAdmin: mockRequireAdmin,
  requireAuthenticatedProfile: mockRequireAuthenticatedProfile,
}));

vi.mock("@/lib/server/onboarding-service", () => ({
  listOnboardingRecords: mockListOnboardingRecords,
  createOnboardingRecord: mockCreateOnboardingRecord,
  getOnboardingDetailWithHistory: mockGetOnboardingDetailWithHistory,
  updateOnboardingRecord: mockUpdateOnboardingRecord,
  getMyOnboardingState: mockGetMyOnboardingState,
  updateMyOnboardingDetails: mockUpdateMyOnboardingDetails,
}));

vi.mock("@/lib/server/rate-limit", () => ({
  consumeRateLimit: mockConsumeRateLimit,
  getClientIp: () => "127.0.0.1",
}));

import {
  GET as getAdminOnboardings,
  POST as createAdminOnboarding,
} from "@/app/api/onboarding/route";
import {
  GET as getAdminOnboardingDetail,
  PATCH as patchAdminOnboarding,
} from "@/app/api/onboarding/[id]/route";
import {
  GET as getMyOnboardingRoute,
  PATCH as patchMyOnboardingRoute,
} from "@/app/api/onboarding/me/route";

function makeRecord(
  overrides: Partial<OnboardingEmployee> = {},
): OnboardingEmployee {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    token: "",
    fullName: "Aarav Sharma",
    personalEmail: "aarav@example.com",
    phone: "+91 98765 43210",
    department: "Engineering",
    designation: "Software Engineer",
    joiningDate: "2026-12-20",
    employeeId: "EMP010",
    role: "employee",
    employmentType: "full-time",
    managerId: "",
    accountInvited: false,
    status: "DRAFT",
    offer: {
      templateId: "warm",
      content: "Welcome to Orbit! Here are your offer details and compensation.",
      emailSubject: "Your Orbit offer",
      emailMessage: "Please review your offer letter.",
      sentAt: null,
    },
    welcome: {
      subject: "Welcome to Orbit",
      message: "We are excited to welcome you to the team on day one!",
      sentAt: null,
    },
    acceptedAt: null,
    declinedAt: null,
    completedAt: null,
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
    ...overrides,
  };
}

describe("Priority 8: Employee Onboarding Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConsumeRateLimit.mockResolvedValue(undefined);
  });

  describe("1. Workflow stages & dashboard metrics", () => {
    it("evaluates all 7 onboarding stages and reports outstanding steps accurately", () => {
      const partial = evaluateOnboardingStages({
        fullName: "Neha Rao",
        email: "neha@orbit.dev",
        phone: "",
        location: "",
        bio: "",
        employeeId: "EMP012",
        joiningDate: "2026-12-15",
        employmentType: "full-time",
        role: "employee",
        department: "Engineering",
        designation: "QA Engineer",
        accountStatus: "invited",
        hasAuthUser: true,
        onboardingStatus: "ACCOUNT_PENDING",
      });

      expect(partial.totalCount).toBe(7);
      expect(partial.completedCount).toBe(4); // personal, employment, dept/desig, onboarding_details (past offer)
      expect(partial.isComplete).toBe(false);
      expect(partial.outstandingStages.map((s) => s.key)).toEqual([
        "contact_info",
        "account_activation",
        "final_completion",
      ]);

      const complete = evaluateOnboardingStages({
        fullName: "Neha Rao",
        email: "neha@orbit.dev",
        phone: "+91 98765 43210",
        location: "Bengaluru",
        bio: "QA Engineer focused on release quality.",
        employeeId: "EMP012",
        joiningDate: "2026-12-15",
        employmentType: "full-time",
        role: "employee",
        department: "Engineering",
        designation: "QA Engineer",
        accountStatus: "active",
        hasAuthUser: true,
        onboardingStatus: "ACTIVE",
        completedAt: "2026-12-16T10:00:00.000Z",
      });

      expect(complete.completedCount).toBe(7);
      expect(complete.percentComplete).toBe(100);
      expect(complete.outstandingStages).toHaveLength(0);
      expect(complete.isComplete).toBe(true);
    });

    it("computes real admin dashboard metrics without mock data", () => {
      const records: OnboardingEmployee[] = [
        makeRecord({ id: "1", status: "DRAFT", accountActivated: false }),
        makeRecord({
          id: "2",
          status: "OFFER_SENT",
          accountInvited: false,
          accountActivated: false,
        }),
        makeRecord({
          id: "3",
          status: "ACCOUNT_PENDING",
          accountInvited: true,
          accountActivated: false,
          accountStatus: "invited",
        }),
        makeRecord({
          id: "4",
          status: "ACTIVE",
          accountInvited: true,
          accountActivated: true,
          accountStatus: "active",
          completedAt: "2026-12-10T10:00:00.000Z",
        }),
        makeRecord({
          id: "5",
          status: "ACTIVE",
          accountInvited: true,
          accountActivated: true,
          accountStatus: "active",
          completedAt: "2026-12-11T10:00:00.000Z",
        }),
        makeRecord({ id: "6", status: "OFFER_DECLINED", accountActivated: false }),
      ];

      const summary = computeAdminOnboardingSummary(records);
      expect(summary.total).toBe(6);
      expect(summary.notStarted).toBe(1);
      expect(summary.inProgress).toBe(2);
      expect(summary.completed).toBe(2);
      expect(summary.pendingInvitations).toBe(2);
      expect(summary.accountsActivated).toBe(2);
      expect(summary.declined).toBe(1);
      expect(summary.recentlyOnboarded.map((r) => r.id)).toEqual(["5", "4"]);
    });

    it("does not count an already-activated account as a pending invitation or activate unlinked accounts", () => {
      // Scenario: EMP001 has WELCOME_SENT onboarding status, but a real active profile is already linked
      const summary = computeAdminOnboardingSummary([
        makeRecord({
          id: "emp001",
          employeeId: "EMP001",
          status: "WELCOME_SENT",
          accountInvited: true,
          accountActivated: true,
          accountStatus: "active",
        }),
      ]);
      expect(summary.total).toBe(1);
      expect(summary.inProgress).toBe(1);
      expect(summary.pendingInvitations).toBe(0);
      expect(summary.accountsActivated).toBe(1);

      // Scenario: onboarding status is PROFILE_SETUP, but NO real auth_user_id is linked
      const unlinkedStages = evaluateOnboardingStages({
        fullName: "Unlinked User",
        email: "unlinked@orbit.dev",
        phone: "+91 98765 43210",
        location: "Bengaluru",
        bio: "Bio completed",
        employeeId: "EMP099",
        joiningDate: "2026-12-20",
        employmentType: "full-time",
        role: "employee",
        department: "Engineering",
        designation: "Engineer",
        accountStatus: "pending",
        hasAuthUser: false,
        onboardingStatus: "PROFILE_SETUP",
      });
      const accountStage = unlinkedStages.stages.find(
        (s) => s.key === "account_activation",
      );
      expect(accountStage?.completed).toBe(false);
    });

    it("regression: WELCOME_SENT with no linked profile (EMP001 case) never labels account activated", () => {
      const emp001 = makeRecord({
        id: "0c325a8a-606a-4329-8197-052687373c96",
        employeeId: "EMP001",
        status: "WELCOME_SENT",
        accountInvited: false,
        accountStatus: "unprovisioned",
        accountActivated: false,
        offerEmailStatus: "preview",
        welcomeEmailStatus: "preview",
        inviteEmailStatus: null,
        acceptedAt: "2026-11-30T15:54:18.150Z",
        completedAt: null,
      });

      const summary = computeAdminOnboardingSummary([emp001]);
      expect(summary.total).toBe(1);
      expect(summary.inProgress).toBe(1);
      expect(summary.pendingInvitations).toBe(1);
      expect(summary.accountsActivated).toBe(0);

      const progress = getOnboardingProgress(emp001.status, {
        accountActivated: emp001.accountActivated,
        accountInvited: emp001.accountInvited,
        accountStatus: emp001.accountStatus,
      });
      expect(progress.currentLabel).toBe("Next: Send account invitation");
      expect(progress.currentLabel).not.toBe("Account activated");
    });

    it("regression: OFFER_ACCEPTED with unprovisioned account is pending invitation, not activated", () => {
      const accepted = makeRecord({
        id: "acc-1",
        status: "OFFER_ACCEPTED",
        accountInvited: false,
        accountStatus: "unprovisioned",
        accountActivated: false,
        acceptedAt: "2026-11-30T15:54:18.150Z",
      });

      const summary = computeAdminOnboardingSummary([accepted]);
      expect(summary.pendingInvitations).toBe(1);
      expect(summary.accountsActivated).toBe(0);

      const stages = evaluateOnboardingStages({
        fullName: accepted.fullName,
        email: accepted.personalEmail,
        phone: accepted.phone,
        employeeId: accepted.employeeId,
        joiningDate: accepted.joiningDate,
        employmentType: accepted.employmentType,
        role: accepted.role,
        department: accepted.department,
        designation: accepted.designation,
        accountStatus: "unprovisioned",
        hasAuthUser: false,
        onboardingStatus: "OFFER_ACCEPTED",
      });
      expect(
        stages.stages.find((s) => s.key === "account_activation")?.completed,
      ).toBe(false);
    });

    it("regression: dashboard progress labels strictly match API account state", () => {
      // Invited but not yet activated
      const invitedProgress = getOnboardingProgress("ACCOUNT_PENDING", {
        accountActivated: false,
        accountInvited: true,
        accountStatus: "invited",
      });
      expect(invitedProgress.currentLabel).toBe(
        "Next: Awaiting account activation",
      );

      // Even if status were PROFILE_SETUP without a linked active account, cap before activation
      const unlinkedSetup = getOnboardingProgress("PROFILE_SETUP", {
        accountActivated: false,
        accountInvited: false,
        accountStatus: "unprovisioned",
      });
      expect(unlinkedSetup.completed).toBe(4);
      expect(unlinkedSetup.currentLabel).toBe("Next: Send account invitation");

      // Active linked profile with auth_user_id and ACTIVE onboarding status
      const completeProgress = getOnboardingProgress("ACTIVE", {
        accountActivated: true,
        accountInvited: true,
        accountStatus: "active",
      });
      expect(completeProgress.completed).toBe(8);
      expect(completeProgress.currentLabel).toBe("Onboarding complete");
    });
  });

  describe("2. Strict Zod validation & HR field protection", () => {
    it("accepts valid permitted personal onboarding fields", () => {
      const parsed = employeeOnboardingSelfUpdateSchema.safeParse({
        firstName: "Neha",
        lastName: "Rao",
        phone: "+91 98765 43210",
        location: "Bengaluru",
        bio: "Excited to join the engineering team!",
      });
      expect(parsed.success).toBe(true);
    });

    it("strictly rejects HR-controlled fields in employee self-service updates", () => {
      const forbiddenFields = [
        { employeeId: "EMP999" },
        { role: "admin" },
        { department: "Executive" },
        { designation: "VP" },
        { employmentStatus: "archived" },
        { accountStatus: "active" },
        { status: "ACTIVE" },
      ];

      for (const extra of forbiddenFields) {
        const result = employeeOnboardingSelfUpdateSchema.safeParse({
          firstName: "Neha",
          lastName: "Rao",
          phone: "+91 98765 43210",
          location: "Bengaluru",
          bio: "Excited to join the engineering team!",
          ...extra,
        });
        expect(result.success).toBe(false);
      }
    });

    it("validates UUID params and status update schema strictly", () => {
      expect(
        onboardingUuidParamSchema.safeParse("not-a-uuid").success,
      ).toBe(false);
      expect(
        onboardingUuidParamSchema.safeParse(
          "11111111-1111-4111-8111-111111111111",
        ).success,
      ).toBe(true);
      expect(
        onboardingStatusUpdateSchema.safeParse({
          status: "ACTIVE",
          unexpected: true,
        }).success,
      ).toBe(false);
    });
  });

  describe("3. Admin authorization & duplicate prevention on onboarding routes", () => {
    it("rejects non-admin access on GET /api/onboarding and GET /api/onboarding/[id]", async () => {
      mockRequireAdmin.mockRejectedValue(
        new ApiError(403, "Admin access required."),
      );

      const listRes = await getAdminOnboardings();
      expect(listRes.status).toBe(403);

      const detailRes = await getAdminOnboardingDetail(
        new Request("http://localhost/api/onboarding/11111111-1111-4111-8111-111111111111"),
        {
          params: Promise.resolve({
            id: "11111111-1111-4111-8111-111111111111",
          }),
        },
      );
      expect(detailRes.status).toBe(403);
    });

    it("returns 400 for malformed UUID on GET/PATCH /api/onboarding/[id]", async () => {
      mockRequireAdmin.mockResolvedValue({
        user: { id: "admin-user-1" },
        profile: { id: "admin-prof-1", role: "admin" },
      });

      const res = await getAdminOnboardingDetail(
        new Request("http://localhost/api/onboarding/bad-id"),
        { params: Promise.resolve({ id: "bad-id" }) },
      );
      expect(res.status).toBe(400);
      expect(mockGetOnboardingDetailWithHistory).not.toHaveBeenCalled();
    });

    it("propagates 409 Conflict when creating a duplicate onboarding record", async () => {
      mockRequireAdmin.mockResolvedValue({
        user: { id: "admin-user-1" },
        profile: { id: "admin-prof-1", role: "admin" },
      });
      mockCreateOnboardingRecord.mockRejectedValue(
        new ApiError(
          409,
          "An active onboarding record already exists for that email address.",
        ),
      );

      const req = new Request("http://localhost/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Aarav Sharma",
          personalEmail: "aarav@example.com",
          phone: "+91 98765 43210",
          department: "Engineering",
          designation: "Engineer",
          joiningDate: "2026-12-20",
          employeeId: "EMP010",
          role: "employee",
          employmentType: "full-time",
          offerTemplateId: "warm",
          offerLetterContent: "Offer letter body content here",
          offerEmailSubject: "Offer letter",
          offerEmailMessage: "Please see attached offer",
          welcomeEmailSubject: "Welcome",
          welcomeEmailMessage: "Welcome to Orbit team!",
        }),
      });

      const res = await createAdminOnboarding(req);
      expect(res.status).toBe(409);
    });

    it("allows admin to fetch onboarding detail with stages and audit history", async () => {
      const id = "11111111-1111-4111-8111-111111111111";
      mockRequireAdmin.mockResolvedValue({
        user: { id: "admin-user-1" },
        profile: { id: "admin-prof-1", role: "admin" },
      });
      mockGetOnboardingDetailWithHistory.mockResolvedValue({
        onboarding: makeRecord({ id }),
        stages: evaluateOnboardingStages({
          fullName: "Aarav Sharma",
          email: "aarav@example.com",
          phone: "+91 98765 43210",
          employeeId: "EMP010",
          joiningDate: "2026-12-20",
          employmentType: "full-time",
          role: "employee",
          department: "Engineering",
          designation: "Software Engineer",
          onboardingStatus: "DRAFT",
        }),
        events: [
          {
            id: "ev-1",
            eventType: "onboarding.created",
            actorId: "admin-user-1",
            metadata: {},
            createdAt: "2026-12-01T09:00:00.000Z",
          },
        ],
        linkedProfile: null,
      });

      const res = await getAdminOnboardingDetail(
        new Request(`http://localhost/api/onboarding/${id}`),
        { params: Promise.resolve({ id }) },
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        events: Array<{ eventType: string }>;
        stages: { totalCount: number };
      };
      expect(body.events[0].eventType).toBe("onboarding.created");
      expect(body.stages.totalCount).toBe(7);
    });

    it("blocks unauthorized PATCH /api/onboarding/[id]", async () => {
      mockRequireAdmin.mockRejectedValue(
        new ApiError(403, "Admin access required."),
      );
      const res = await patchAdminOnboarding(
        new Request("http://localhost/api/onboarding/11111111-1111-4111-8111-111111111111", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }),
        {
          params: Promise.resolve({
            id: "11111111-1111-4111-8111-111111111111",
          }),
        },
      );
      expect(res.status).toBe(403);
      expect(mockUpdateOnboardingRecord).not.toHaveBeenCalled();
    });
  });

  describe("4. Employee ownership & self-service API (/api/onboarding/me)", () => {
    it("requires authentication on GET and PATCH /api/onboarding/me", async () => {
      mockRequireAuthenticatedProfile.mockRejectedValue(
        new ApiError(401, "Sign in to continue."),
      );

      const getRes = await getMyOnboardingRoute();
      expect(getRes.status).toBe(401);

      const patchRes = await patchMyOnboardingRoute(
        new Request("http://localhost/api/onboarding/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }),
      );
      expect(patchRes.status).toBe(401);
    });

    it("returns onboardingState not_required with real profile for active employees without an onboarding record (EMP002)", async () => {
      mockRequireAuthenticatedProfile.mockResolvedValue({
        user: { id: "07d7a9c8-65e0-479f-8144-7f3fcbaeafb1" },
        profile: {
          id: "86f9828a-f625-41f0-9f8b-334b52925ca2",
          role: "employee",
        },
      });
      mockGetMyOnboardingState.mockResolvedValue({
        onboardingState: "not_required",
        profile: {
          id: "86f9828a-f625-41f0-9f8b-334b52925ca2",
          employeeId: "EMP002",
          firstName: "dan",
          lastName: "dan",
          fullName: "dan dan",
          email: "infryssecuritytechnologies@gmail.com",
          accountStatus: "active",
          employmentStatus: "active",
        },
        onboarding: null,
        stages: null,
        events: [],
      });

      const res = await getMyOnboardingRoute();
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        onboardingState: string;
        onboarding: unknown;
        stages: unknown;
        profile: { employeeId: string };
      };
      expect(body.onboardingState).toBe("not_required");
      expect(body.onboarding).toBeNull();
      expect(body.stages).toBeNull();
      expect(body.profile.employeeId).toBe("EMP002");
      expect(mockGetMyOnboardingState).toHaveBeenCalledWith(
        "86f9828a-f625-41f0-9f8b-334b52925ca2",
        "07d7a9c8-65e0-479f-8144-7f3fcbaeafb1",
      );
    });

    it("returns 404 when the authenticated employee profile is genuinely missing", async () => {
      mockRequireAuthenticatedProfile.mockResolvedValue({
        user: { id: "auth-missing" },
        profile: { id: "profile-missing", role: "employee" },
      });
      mockGetMyOnboardingState.mockRejectedValue(
        new ApiError(404, "Employee profile not found."),
      );

      const res = await getMyOnboardingRoute();
      expect(res.status).toBe(404);
    });

    it("returns onboardingState linked with 7-stage checklist for employees with a linked onboarding record", async () => {
      mockRequireAuthenticatedProfile.mockResolvedValue({
        user: { id: "auth-emp-3" },
        profile: { id: "profile-emp-3", role: "employee" },
      });
      mockGetMyOnboardingState.mockResolvedValue({
        onboardingState: "linked",
        profile: {
          id: "profile-emp-3",
          employeeId: "EMP003",
          accountStatus: "active",
          employmentStatus: "active",
        },
        onboarding: {
          id: "ob-3",
          status: "PROFILE_SETUP",
          updatedAt: "2026-12-11T10:00:00.000Z",
        },
        stages: evaluateOnboardingStages({
          fullName: "Priya Nair",
          email: "priya@orbit.dev",
          employeeId: "EMP003",
          joiningDate: "2026-12-15",
          employmentType: "full-time",
          role: "employee",
          department: "Engineering",
          designation: "Engineer",
          accountStatus: "active",
          hasAuthUser: true,
          onboardingStatus: "PROFILE_SETUP",
        }),
        events: [],
      });

      const res = await getMyOnboardingRoute();
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        onboardingState: string;
        onboarding: { id: string } | null;
        stages: { totalCount: number } | null;
      };
      expect(body.onboardingState).toBe("linked");
      expect(body.onboarding?.id).toBe("ob-3");
      expect(body.stages?.totalCount).toBe(7);
    });

    it("rejects HR-controlled fields on PATCH /api/onboarding/me with 400", async () => {
      mockRequireAuthenticatedProfile.mockResolvedValue({
        user: { id: "auth-emp-2" },
        profile: { id: "profile-emp-2", role: "employee" },
      });

      const res = await patchMyOnboardingRoute(
        new Request("http://localhost/api/onboarding/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: "Neha",
            lastName: "Rao",
            phone: "+91 98765 43210",
            location: "Bengaluru",
            bio: "Updated bio text",
            role: "admin",
          }),
        }),
      );

      expect(res.status).toBe(400);
      expect(mockUpdateMyOnboardingDetails).not.toHaveBeenCalled();
    });

    it("allows authenticated employee to update permitted personal details", async () => {
      mockRequireAuthenticatedProfile.mockResolvedValue({
        user: { id: "auth-emp-2" },
        profile: { id: "profile-emp-2", role: "employee" },
      });
      mockUpdateMyOnboardingDetails.mockResolvedValue({
        profile: {
          id: "profile-emp-2",
          firstName: "Neha",
          lastName: "Rao",
        },
        onboarding: null,
        stages: evaluateOnboardingStages({
          fullName: "Neha Rao",
          email: "neha@orbit.dev",
          phone: "+91 98765 43210",
          location: "Bengaluru",
          bio: "QA Engineer focused on release quality.",
        }),
        events: [],
      });

      const res = await patchMyOnboardingRoute(
        new Request("http://localhost/api/onboarding/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: "Neha",
            lastName: "Rao",
            phone: "+91 98765 43210",
            location: "Bengaluru",
            bio: "QA Engineer focused on release quality.",
          }),
        }),
      );

      expect(res.status).toBe(200);
      expect(mockUpdateMyOnboardingDetails).toHaveBeenCalledWith(
        "profile-emp-2",
        "auth-emp-2",
        "employee",
        {
          firstName: "Neha",
          lastName: "Rao",
          phone: "+91 98765 43210",
          location: "Bengaluru",
          bio: "QA Engineer focused on release quality.",
        },
      );
    });
  });

  describe("5. Consistency, security invariants, navigation & migration 0008", () => {
    it("protects /onboarding in middleware and exposes navigation entries", () => {
      const middlewareSource = readFileSync(
        resolve(process.cwd(), "src/middleware.ts"),
        "utf8",
      );
      expect(middlewareSource).toContain('"/onboarding"');
      expect(secondaryNav.some((item) => item.href === "/onboarding")).toBe(
        true,
      );
      expect(
        secondaryNav.some((item) => item.href === "/admin/onboarding"),
      ).toBe(true);
    });

    it("keeps account activation consistent in onboarding-service and employees", () => {
      const onboardingServiceSource = readFileSync(
        resolve(process.cwd(), "src/lib/server/onboarding-service.ts"),
        "utf8",
      );
      const employeesServiceSource = readFileSync(
        resolve(process.cwd(), "src/lib/server/employees.ts"),
        "utf8",
      );

      // Must guard account_status = "active" behind auth_user_id presence
      expect(onboardingServiceSource).toContain("if (record.auth_user_id)");
      expect(onboardingServiceSource).toContain(
        "assertOnboardingEmailAvailable",
      );
      // Must sync ACCOUNT_PENDING -> PROFILE_SETUP on employee account activation
      expect(employeesServiceSource).toContain("onboarding.account_activated");
      expect(employeesServiceSource).toContain("PROFILE_SETUP");
    });

    it("removes mock employee imports and browser-only demo persistence from onboarding UI & hooks", () => {
      const detailSource = readFileSync(
        resolve(process.cwd(), "src/components/onboarding/onboarding-detail.tsx"),
        "utf8",
      );
      const dashboardSource = readFileSync(
        resolve(
          process.cwd(),
          "src/components/onboarding/onboarding-dashboard.tsx",
        ),
        "utf8",
      );
      const hookSource = readFileSync(
        resolve(process.cwd(), "src/hooks/use-onboarding.tsx"),
        "utf8",
      );
      const serviceSource = readFileSync(
        resolve(process.cwd(), "src/lib/server/onboarding-service.ts"),
        "utf8",
      );

      expect(detailSource).not.toContain("@/lib/mock-data/employees");
      expect(dashboardSource).not.toContain("Demo workflow.");
      expect(dashboardSource).not.toContain("resetDemo");
      expect(hookSource).not.toContain("localStorage");
      expect(hookSource).not.toContain("seedOnboardings");
      expect(hookSource).not.toContain("resetDemo");
      expect(serviceSource).toContain("offer.send_failed");
      expect(serviceSource).toContain("welcome.send_failed");
      expect(serviceSource).toContain("enrichOnboardingRows");
      expect(serviceSource).toContain("joining_date,onboarding_id,auth_user_id");
      expect(serviceSource).not.toContain("account_status,join_date,");
    });

    it("defines duplicate active email prevention and self-read RLS in migration 0008", () => {
      const sql = readFileSync(
        resolve(
          process.cwd(),
          "supabase/migrations/202611150008_onboarding_management.sql",
        ),
        "utf8",
      );
      expect(sql).toContain("onboarding_records_active_email_unique_idx");
      expect(sql).toContain("status <> 'OFFER_DECLINED'");
      expect(sql).toContain('create policy "onboarding self read"');
      expect(sql).toContain('create policy "onboarding events self read"');
    });
  });
});
