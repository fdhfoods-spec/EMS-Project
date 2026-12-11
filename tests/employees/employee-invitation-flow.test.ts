import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRequireAdmin = vi.fn();
const mockRequireAuthenticatedUser = vi.fn();
const mockConsumeRateLimit = vi.fn();
const mockRecordAuditLog = vi.fn();
const mockCreateSupabaseAdminClient = vi.fn();
const mockCreateSupabaseServerClient = vi.fn();
const mockIsSupabaseConfigured = vi.fn(() => true);

vi.mock("@/lib/server/auth", () => ({
  requireAdmin: () => mockRequireAdmin(),
  requireAuthenticatedUser: () => mockRequireAuthenticatedUser(),
}));

vi.mock("@/lib/server/rate-limit", () => ({
  consumeRateLimit: (input: unknown) => mockConsumeRateLimit(input),
}));

vi.mock("@/lib/server/audit", () => ({
  recordAuditLog: (input: unknown) => mockRecordAuditLog(input),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => mockCreateSupabaseAdminClient(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => mockCreateSupabaseServerClient(),
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => mockIsSupabaseConfigured(),
}));

import { ApiError } from "@/lib/server/api";
import {
  activateAuthenticatedEmployeeAccount,
  inviteEmployeeAccount,
} from "@/lib/server/employees";
import { POST as inviteRoutePost } from "@/app/api/employees/[id]/invite/route";
import { POST as activateRoutePost } from "@/app/api/auth/activate/route";
import { GET as authCallbackGet } from "@/app/auth/callback/route";

const PROFILE_ID = "86f9828a-f625-41f0-9f8b-334b52925ca2";
const ADMIN_AUTH_ID = "11111111-1111-4111-8111-111111111111";
const EMPLOYEE_AUTH_ID = "22222222-2222-4222-8222-222222222222";

function makeProfileRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROFILE_ID,
    auth_user_id: null,
    employee_id: "EMP002",
    first_name: "Infrys",
    last_name: "Employee",
    email: "infryssecuritytechnologies@gmail.com",
    phone: "",
    role: "employee",
    department: "Engineering",
    designation: "Security Engineer",
    department_id: "33333333-3333-4333-8333-333333333333",
    designation_id: "44444444-4444-4444-8444-444444444444",
    manager_id: null,
    onboarding_id: null,
    joining_date: "2026-12-15",
    employment_type: "full-time",
    employment_status: "active",
    account_status: "pending",
    archived_at: null,
    avatar_url: null,
    location: "Bengaluru",
    work_mode: "hybrid",
    bio: "",
    created_at: "2026-12-11T00:00:00.000Z",
    updated_at: "2026-12-11T00:00:00.000Z",
    ...overrides,
  };
}

function createMockAdminDb(initialProfile: Record<string, unknown> | null) {
  const inserts: unknown[] = [];
  const updates: Array<{ payload: Record<string, unknown>; filters: Record<string, unknown> }> = [];
  const inviteUserByEmail = vi.fn();
  const getUserById = vi.fn();
  const resetPasswordForEmail = vi.fn();

  const from = vi.fn((table: string) => {
    if (table !== "profiles") {
      throw new Error(`Unexpected table: ${table}`);
    }

    return {
      select: vi.fn(() => {
        const filters: Record<string, unknown> = {};
        const builder = {
          eq: vi.fn((col: string, val: unknown) => {
            filters[col] = val;
            return builder;
          }),
          limit: vi.fn(() => builder),
          maybeSingle: vi.fn(async () => {
            if (!initialProfile) return { data: null, error: null };
            for (const [col, val] of Object.entries(filters)) {
              if (initialProfile[col] !== val) {
                return { data: null, error: null };
              }
            }
            return { data: initialProfile, error: null };
          }),
        };
        return builder;
      }),
      update: vi.fn((payload: Record<string, unknown>) => {
        const filters: Record<string, unknown> = {};
        const builder = {
          eq: vi.fn((col: string, val: unknown) => {
            filters[col] = val;
            return builder;
          }),
          select: vi.fn(() => ({
            single: vi.fn(async () => {
              updates.push({ payload, filters });
              return {
                data: { ...initialProfile, ...payload },
                error: null,
              };
            }),
          })),
        };
        return builder;
      }),
      insert: vi.fn((payload: unknown) => {
        inserts.push(payload);
        return { select: vi.fn(() => ({ single: vi.fn(async () => ({ data: payload, error: null })) })) };
      }),
    };
  });

  const client = {
    from,
    auth: {
      admin: {
        inviteUserByEmail,
        getUserById,
      },
      resetPasswordForEmail,
    },
  };

  mockCreateSupabaseAdminClient.mockReturnValue(client);

  return {
    client,
    inserts,
    updates,
    inviteUserByEmail,
    getUserById,
    resetPasswordForEmail,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockIsSupabaseConfigured.mockReturnValue(true);
  mockConsumeRateLimit.mockResolvedValue({ allowed: true, remaining: 2, resetAt: null });
  mockRecordAuditLog.mockResolvedValue(undefined);
});

describe("employee invitation & resend workflow", () => {
  it("enforces admin-only authorization on POST /api/employees/[id]/invite", async () => {
    mockRequireAdmin.mockRejectedValue(new ApiError(403, "Admin access required."));

    const response = await inviteRoutePost(
      new Request(`https://app.example.com/api/employees/${PROFILE_ID}/invite`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: PROFILE_ID }) },
    );

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe("Admin access required.");
  });

  it("invites a pending employee, links auth_user_id on the existing profile, and never inserts a duplicate profile", async () => {
    const db = createMockAdminDb(makeProfileRow({ account_status: "pending", auth_user_id: null }));
    db.inviteUserByEmail.mockResolvedValue({
      data: { user: { id: EMPLOYEE_AUTH_ID, email: "infryssecuritytechnologies@gmail.com" } },
      error: null,
    });

    const result = await inviteEmployeeAccount(
      PROFILE_ID,
      ADMIN_AUTH_ID,
      "https://app.example.com/auth/callback?next=/set-password",
    );

    expect(result.ok).toBe(true);
    expect(result.resent).toBe(false);
    expect(result.employee.id).toBe(PROFILE_ID);
    expect(result.employee.authUserId).toBe(EMPLOYEE_AUTH_ID);
    expect(result.employee.accountStatus).toBe("invited");

    expect(db.inviteUserByEmail).toHaveBeenCalledWith(
      "infryssecuritytechnologies@gmail.com",
      expect.objectContaining({
        redirectTo: "https://app.example.com/auth/callback?next=/set-password",
        data: expect.objectContaining({
          employee_profile_id: PROFILE_ID,
        }),
      }),
    );
    expect(db.inserts).toHaveLength(0);
    expect(db.updates).toHaveLength(1);
    expect(db.updates[0]?.payload).toEqual({
      auth_user_id: EMPLOYEE_AUTH_ID,
      account_status: "invited",
    });
  });

  it("prevents accidental duplicate invitations when resend flag is omitted", async () => {
    const db = createMockAdminDb(
      makeProfileRow({ account_status: "invited", auth_user_id: EMPLOYEE_AUTH_ID }),
    );

    await expect(
      inviteEmployeeAccount(
        PROFILE_ID,
        ADMIN_AUTH_ID,
        "https://app.example.com/auth/callback?next=/set-password",
      ),
    ).rejects.toThrow("already been sent");

    expect(db.inviteUserByEmail).not.toHaveBeenCalled();
    expect(db.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("resends an invitation for an existing invited employee without creating a duplicate Auth user or profile", async () => {
    const db = createMockAdminDb(
      makeProfileRow({ account_status: "invited", auth_user_id: EMPLOYEE_AUTH_ID }),
    );
    db.getUserById.mockResolvedValue({
      data: {
        user: {
          id: EMPLOYEE_AUTH_ID,
          email: "infryssecuritytechnologies@gmail.com",
        },
      },
      error: null,
    });
    db.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });

    const result = await inviteEmployeeAccount(
      PROFILE_ID,
      ADMIN_AUTH_ID,
      "https://app.example.com/auth/callback?next=/set-password",
      { resend: true },
    );

    expect(result.ok).toBe(true);
    expect(result.resent).toBe(true);
    expect(result.employee.authUserId).toBe(EMPLOYEE_AUTH_ID);
    expect(result.employee.accountStatus).toBe("invited");
    expect(db.inviteUserByEmail).not.toHaveBeenCalled();
    expect(db.getUserById).toHaveBeenCalledWith(EMPLOYEE_AUTH_ID);
    expect(db.resetPasswordForEmail).toHaveBeenCalledWith(
      "infryssecuritytechnologies@gmail.com",
      { redirectTo: "https://app.example.com/auth/callback?next=/set-password" },
    );
    expect(db.inserts).toHaveLength(0);
  });

  it("rejects inviting an already-active employee", async () => {
    const db = createMockAdminDb(
      makeProfileRow({ account_status: "active", auth_user_id: EMPLOYEE_AUTH_ID }),
    );

    await expect(
      inviteEmployeeAccount(
        PROFILE_ID,
        ADMIN_AUTH_ID,
        "https://app.example.com/auth/callback?next=/set-password",
        { resend: true },
      ),
    ).rejects.toThrow("already active");

    expect(db.inviteUserByEmail).not.toHaveBeenCalled();
    expect(db.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("returns 429 when invitation rate limit is exceeded", async () => {
    mockRequireAdmin.mockResolvedValue({ user: { id: ADMIN_AUTH_ID }, role: "admin" });
    mockConsumeRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetAt: null });

    const response = await inviteRoutePost(
      new Request(`https://app.example.com/api/employees/${PROFILE_ID}/invite`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: PROFILE_ID }) },
    );

    expect(response.status).toBe(429);
  });
});

describe("invitation callback route", () => {
  it("verifies invitation token_hash and redirects to /set-password", async () => {
    const verifyOtp = vi.fn().mockResolvedValue({ error: null });
    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { verifyOtp, exchangeCodeForSession: vi.fn() },
    });

    const response = await authCallbackGet(
      new Request(
        "https://app.example.com/auth/callback?token_hash=abc123&type=invite&next=/set-password",
      ),
    );

    expect(verifyOtp).toHaveBeenCalledWith({
      token_hash: "abc123",
      type: "invite",
    });
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://app.example.com/set-password",
    );
  });

  it("redirects expired invitation links to /set-password?reason=expired", async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      error: { message: "Email link is invalid or has expired", code: "otp_expired" },
    });
    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { verifyOtp, exchangeCodeForSession: vi.fn() },
    });

    const response = await authCallbackGet(
      new Request(
        "https://app.example.com/auth/callback?token_hash=expired&type=invite&next=/set-password",
      ),
    );

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/set-password");
    expect(location.searchParams.get("reason")).toBe("expired");
  });
});

describe("employee account activation", () => {
  it("rejects unauthenticated activation requests with 401", async () => {
    mockRequireAuthenticatedUser.mockRejectedValue(
      new ApiError(401, "Authentication required."),
    );

    const response = await activateRoutePost();
    expect(response.status).toBe(401);
  });

  it("activates only the authenticated user's invited profile via auth_user_id", async () => {
    const db = createMockAdminDb(
      makeProfileRow({ account_status: "invited", auth_user_id: EMPLOYEE_AUTH_ID }),
    );
    mockRequireAuthenticatedUser.mockResolvedValue({ id: EMPLOYEE_AUTH_ID });

    const response = await activateRoutePost();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.activated).toBe(true);
    expect(body.employee.accountStatus).toBe("active");
    expect(db.updates).toHaveLength(1);
    expect(db.updates[0]?.filters).toEqual({
      id: PROFILE_ID,
      auth_user_id: EMPLOYEE_AUTH_ID,
    });
    expect(db.updates[0]?.payload).toEqual({ account_status: "active" });
  });

  it("is idempotent and does not modify already-active admin accounts", async () => {
    const db = createMockAdminDb(
      makeProfileRow({
        id: ADMIN_AUTH_ID,
        auth_user_id: ADMIN_AUTH_ID,
        role: "admin",
        account_status: "active",
      }),
    );

    const result = await activateAuthenticatedEmployeeAccount(ADMIN_AUTH_ID);
    expect(result.ok).toBe(true);
    expect(result.activated).toBe(false);
    expect(result.employee.role).toBe("admin");
    expect(db.updates).toHaveLength(0);
  });

  it("prevents a user from activating a profile that does not match their auth_user_id", async () => {
    createMockAdminDb(
      makeProfileRow({ account_status: "invited", auth_user_id: EMPLOYEE_AUTH_ID }),
    );

    await expect(
      activateAuthenticatedEmployeeAccount(ADMIN_AUTH_ID),
    ).rejects.toThrow("Employee profile not found");
  });
});
