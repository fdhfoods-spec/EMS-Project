import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAuthenticatedProfileMock, createSupabaseServerClientMock } =
  vi.hoisted(() => ({
    requireAuthenticatedProfileMock: vi.fn(),
    createSupabaseServerClientMock: vi.fn(),
  }));

vi.mock("@/lib/server/auth", () => ({
  requireAuthenticatedProfile: requireAuthenticatedProfileMock,
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

import { ApiError } from "@/lib/server/api";
import { GET, PATCH } from "@/app/api/profile/route";

const authenticatedContext = {
  user: { id: "auth-user-1", email: "priya.nair@acme.com" },
  profile: {
    id: "profile-user-1",
    auth_user_id: "auth-user-1",
    role: "employee",
    email: "priya.nair@acme.com",
    first_name: "Priya",
    last_name: "Nair",
    account_status: "active",
    employment_status: "active",
  },
  role: "employee" as const,
};

function makePatchRequest(body: unknown) {
  return new Request("http://localhost:3000/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("PATCH /api/profile self-service profile updates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated PATCH and GET requests with 401", async () => {
    requireAuthenticatedProfileMock.mockRejectedValue(
      new ApiError(401, "Authentication required."),
    );

    const patchRes = await PATCH(
      makePatchRequest({ first_name: "Priya", phone: "+91 98765 00000" }),
    );
    expect(patchRes.status).toBe(401);
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();

    const getRes = await GET();
    expect(getRes.status).toBe(401);
  });

  it("rejects attempts to target another employee's profile via client-supplied IDs", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(authenticatedContext);

    for (const payload of [
      { id: "profile-other-999", first_name: "Hacked" },
      { profileId: "profile-other-999", first_name: "Hacked" },
      { auth_user_id: "auth-other-999", first_name: "Hacked" },
    ]) {
      const res = await PATCH(makePatchRequest(payload));
      expect(res.status).toBe(403);
      const json = (await res.json()) as { error?: string };
      expect(json.error).toMatch(/protected/i);
    }

    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("rejects attempts to modify protected HR-controlled fields", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(authenticatedContext);

    const forbiddenPayloads = [
      { email: "ceo@acme.com" },
      { designation: "Chief Executive Officer" },
      { department: "Executive" },
      { employee_id: "EMP-0001" },
      { employment_status: "active" },
      { role: "admin" },
      { first_name: "Priya", email: "other@acme.com" },
      { first_name: "Priya", department: "Finance" },
    ];

    for (const payload of forbiddenPayloads) {
      const res = await PATCH(makePatchRequest(payload));
      expect(res.status).toBe(403);
    }

    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid payloads or empty required values", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(authenticatedContext);

    const emptyFirstNameRes = await PATCH(
      makePatchRequest({ first_name: "   " }),
    );
    expect(emptyFirstNameRes.status).toBe(400);

    const emptyPayloadRes = await PATCH(makePatchRequest({}));
    expect(emptyPayloadRes.status).toBe(400);

    const badJsonRes = await PATCH(makePatchRequest("{not-valid-json"));
    expect(badJsonRes.status).toBe(400);

    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("updates only allowlisted fields scoped strictly to the authenticated user's profile ID", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(authenticatedContext);

    const updatedRow = {
      id: "profile-user-1",
      employee_id: "EMP-0142",
      first_name: "Priya",
      last_name: "Menon",
      email: "priya.nair@acme.com",
      phone: "+91 98765 11111",
      designation: "Senior Engineer",
      department: "Engineering",
      location: "Bengaluru, India",
      bio: "Building reliable internal platforms.",
      employment_status: "active",
      account_status: "active",
      avatar_url: "https://cdn.example.com/priya.png",
      work_mode: "hybrid",
      role: "employee",
    };

    const singleMock = vi.fn().mockResolvedValue({
      data: updatedRow,
      error: null,
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const eqMock = vi.fn().mockReturnValue({ select: selectMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ update: updateMock });

    createSupabaseServerClientMock.mockResolvedValue({ from: fromMock });

    const res = await PATCH(
      makePatchRequest({
        first_name: "  Priya ",
        last_name: " Menon ",
        phone: " +91 98765 11111 ",
        location: " Bengaluru, India ",
        bio: " Building reliable internal platforms. ",
        avatar_url: " https://cdn.example.com/priya.png ",
      }),
    );

    expect(res.status).toBe(200);
    expect(fromMock).toHaveBeenCalledWith("profiles");
    expect(updateMock).toHaveBeenCalledWith({
      first_name: "Priya",
      last_name: "Menon",
      phone: "+91 98765 11111",
      location: "Bengaluru, India",
      bio: "Building reliable internal platforms.",
      avatar_url: "https://cdn.example.com/priya.png",
    });
    expect(eqMock).toHaveBeenCalledWith("id", "profile-user-1");

    const json = (await res.json()) as {
      profile: {
        id: string;
        employeeId: string;
        firstName: string;
        lastName: string;
        email: string;
        phone: string;
        designation: string;
        department: string;
        location: string;
        bio: string;
        employmentStatus: string;
        avatarUrl: string;
      };
    };

    expect(json.profile).toMatchObject({
      id: "profile-user-1",
      employeeId: "EMP-0142",
      firstName: "Priya",
      lastName: "Menon",
      email: "priya.nair@acme.com",
      phone: "+91 98765 11111",
      designation: "Senior Engineer",
      department: "Engineering",
      location: "Bengaluru, India",
      bio: "Building reliable internal platforms.",
      employmentStatus: "active",
      avatarUrl: "https://cdn.example.com/priya.png",
    });
  });

  it("returns 403 if Supabase RLS or DB trigger rejects the update with 42501", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue(authenticatedContext);

    const singleMock = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42501", message: "Protected profile fields cannot be modified" },
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const eqMock = vi.fn().mockReturnValue({ select: selectMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ update: updateMock });

    createSupabaseServerClientMock.mockResolvedValue({ from: fromMock });

    const res = await PATCH(makePatchRequest({ first_name: "Priya" }));
    expect(res.status).toBe(403);
  });
});
