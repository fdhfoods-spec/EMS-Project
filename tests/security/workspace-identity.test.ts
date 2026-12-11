import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  formatAttendanceWrapUpHeadline,
  formatGreetingHeadline,
  formatLocationLabel,
  formatQuickActionCheckInDescription,
  formatWorkModeLabel,
  resolveWorkspaceIdentity,
} from "@/lib/workspace-identity";

const {
  redirectMock,
  isSupabaseConfiguredMock,
  createSupabaseServerClientMock,
} = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  isSupabaseConfiguredMock: vi.fn(() => true),
  createSupabaseServerClientMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});
vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));
vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: isSupabaseConfiguredMock,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

import { requireWorkspacePageAccess } from "@/lib/server/auth";

describe("Workspace greeting & personal identity (Priority 2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfiguredMock.mockReturnValue(true);
  });

  it("renders authenticated employee EMP002 (dan dan) identity instead of hardcoded Dhanush", () => {
    const identity = resolveWorkspaceIdentity({
      firstName: "dan",
      lastName: "dan",
      employeeId: "EMP002",
      department: "Operations",
      location: "Mumbai Hub",
      workMode: "remote",
      employmentStatus: "active",
    });

    expect(identity).toEqual({
      firstName: "dan",
      lastName: "dan",
      fullName: "dan dan",
      employeeId: "EMP002",
      department: "Operations",
      location: "Mumbai Hub",
      workMode: "Remote",
      avatarStatus: "online",
    });

    expect(formatGreetingHeadline("Good morning", identity.firstName)).toBe(
      "Good morning, dan",
    );
    expect(formatAttendanceWrapUpHeadline(identity.firstName)).toBe(
      "That's a wrap, dan.",
    );
    expect(formatQuickActionCheckInDescription(identity.firstName)).toBe(
      "Web check-in recorded · Have a brilliant day, dan.",
    );

    expect(identity.fullName).not.toContain("Dhanush");
    expect(identity.location).not.toBe("Bengaluru HQ");
  });

  it("uses safe fallbacks when optional location, work mode, or name fields are missing", () => {
    const identity = resolveWorkspaceIdentity({
      firstName: null,
      lastName: null,
      employeeId: null,
      department: null,
      location: null,
      workMode: null,
      employmentStatus: null,
    });

    expect(identity.location).toBe("Location not set");
    expect(identity.workMode).toBe("Work mode not set");
    expect(identity.department).toBe("Department not set");
    expect(identity.employeeId).toBe("ID pending");
    expect(identity.fullName).toBe("Workspace member");
    expect(identity.firstName).toBe("");

    expect(formatLocationLabel("   ")).toBe("Location not set");
    expect(formatWorkModeLabel("")).toBe("Work mode not set");
    expect(formatWorkModeLabel("office")).toBe("In office");
    expect(formatWorkModeLabel("hybrid")).toBe("Hybrid");

    expect(formatGreetingHeadline("Good afternoon", identity.firstName)).toBe(
      "Good afternoon",
    );
    expect(formatAttendanceWrapUpHeadline(identity.firstName)).toBe(
      "That's a wrap.",
    );
    expect(formatQuickActionCheckInDescription(identity.firstName)).toBe(
      "Web check-in recorded · Have a brilliant day.",
    );
  });

  it("keeps unauthenticated workspace access protected by redirecting to /login", async () => {
    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    });

    await expect(requireWorkspacePageAccess()).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("loads authenticated employee profile including location and workMode via requireWorkspacePageAccess", async () => {
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: {
        id: "profile-emp002",
        auth_user_id: "auth-emp002",
        email: "dan@acme.com",
        first_name: "dan",
        last_name: "dan",
        employee_id: "EMP002",
        department: "Operations",
        designation: "Operations Associate",
        location: "Chennai Office",
        work_mode: "office",
        role: "employee",
        employment_status: "active",
        account_status: "active",
      },
      error: null,
    });
    const limitMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const orMock = vi.fn().mockReturnValue({ limit: limitMock });
    const selectMock = vi.fn().mockReturnValue({ or: orMock });
    const fromMock = vi.fn().mockReturnValue({ select: selectMock });

    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "auth-emp002", email: "dan@acme.com" } },
          error: null,
        }),
      },
      from: fromMock,
    });

    const auth = await requireWorkspacePageAccess();
    expect(auth).not.toBeNull();
    expect(auth?.profile).toMatchObject({
      id: "profile-emp002",
      firstName: "dan",
      lastName: "dan",
      employeeId: "EMP002",
      department: "Operations",
      location: "Chennai Office",
      workMode: "office",
      employmentStatus: "active",
    });
  });

  it("removes hardcoded Dhanush, Bengaluru HQ, and currentEmployee from Priority 2 components", () => {
    const filesToCheck = [
      "src/app/(workspace)/workspace/page.tsx",
      "src/components/workspace/greeting-header.tsx",
      "src/components/workspace/attendance-hero.tsx",
      "src/components/layout/quick-action-sheet.tsx",
      "src/components/layout/mobile-nav.tsx",
    ];

    for (const relPath of filesToCheck) {
      const content = readFileSync(path.join(process.cwd(), relPath), "utf8");
      expect(content, `${relPath} should not contain Dhanush`).not.toContain(
        "Dhanush",
      );
      expect(
        content,
        `${relPath} should not contain Bengaluru HQ`,
      ).not.toContain("Bengaluru HQ");
      expect(
        content,
        `${relPath} should not import currentEmployee`,
      ).not.toContain("currentEmployee");
    }
  });
});
