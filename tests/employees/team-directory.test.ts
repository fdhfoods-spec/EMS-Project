import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildDepartmentFilterOptions,
  canInviteTeammate,
  computeTeamStats,
  filterTeamMembers,
  formatDepartment,
  formatDesignation,
  formatEmployeeId,
  formatJoinDate,
  formatLocation,
  formatTeamEmploymentStatus,
  formatTeamMemberName,
  formatTeamWorkMode,
  type TeamDirectoryRecord,
} from "@/lib/team-directory";

const { requireAuthenticatedProfileMock, listTeamDirectoryMock } = vi.hoisted(
  () => ({
    requireAuthenticatedProfileMock: vi.fn(),
    listTeamDirectoryMock: vi.fn(),
  }),
);

vi.mock("@/lib/server/auth", () => ({
  requireAuthenticatedProfile: requireAuthenticatedProfileMock,
}));

vi.mock("@/lib/server/employees", () => ({
  listTeamDirectory: listTeamDirectoryMock,
}));

import { ApiError } from "@/lib/server/api";
import { GET } from "@/app/api/team/route";

const sampleMembers: TeamDirectoryRecord[] = [
  {
    id: "emp-1",
    employeeId: "EMP001",
    firstName: "Asha",
    lastName: "Verma",
    designation: "Operations Lead",
    department: "Operations",
    role: "admin",
    employmentStatus: "active",
    location: "Mumbai Hub",
    workMode: "hybrid",
    skills: [],
    joinDate: "2025-02-10",
    avatarUrl: "",
  },
  {
    id: "emp-2",
    employeeId: "EMP002",
    firstName: "dan",
    lastName: "dan",
    designation: "Logistics Coordinator",
    department: "Supply Chain",
    role: "employee",
    employmentStatus: "active",
    location: "Chennai Office",
    workMode: "office",
    skills: [],
    joinDate: "2026-01-15",
    avatarUrl: "",
  },
  {
    id: "emp-3",
    employeeId: "",
    firstName: "Riya",
    lastName: "",
    designation: "",
    department: "Unassigned",
    role: "employee",
    employmentStatus: "on_leave",
    location: "",
    workMode: "",
    skills: [],
    joinDate: "",
    avatarUrl: "",
  },
];

describe("Team Directory (Priority 3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("computes real team statistics from actual employee records", () => {
    const stats = computeTeamStats(sampleMembers);

    expect(stats.totalCount).toBe(3);
    expect(stats.departmentCount).toBe(2);
    expect(stats.departments).toEqual(["Operations", "Supply Chain"]);
    expect(stats.uniqueLocations).toEqual(["Chennai Office", "Mumbai Hub"]);
    expect(stats.activeCount).toBe(2);
  });

  it("builds dynamic department filter options without hardcoded department names", () => {
    const options = buildDepartmentFilterOptions(sampleMembers);
    expect(options).toEqual(["All", "Operations", "Supply Chain", "Unassigned"]);
    expect(options).not.toContain("Engineering");
    expect(options).not.toContain("Marketing");
  });

  it("filters team members by department, name, employee ID, designation, and location", () => {
    expect(
      filterTeamMembers(sampleMembers, { query: "", department: "Operations" }),
    ).toHaveLength(1);

    expect(
      filterTeamMembers(sampleMembers, { query: "EMP002", department: "All" }),
    ).toEqual([sampleMembers[1]]);

    expect(
      filterTeamMembers(sampleMembers, { query: "chennai", department: "All" }),
    ).toEqual([sampleMembers[1]]);

    expect(
      filterTeamMembers(sampleMembers, {
        query: "logistics",
        department: "Supply Chain",
      }),
    ).toEqual([sampleMembers[1]]);

    expect(
      filterTeamMembers(sampleMembers, {
        query: "logistics",
        department: "Operations",
      }),
    ).toHaveLength(0);
  });

  it("handles missing optional fields gracefully", () => {
    const sparse = sampleMembers[2];
    expect(formatTeamMemberName(sparse)).toBe("Riya");
    expect(formatTeamMemberName({ id: "x" })).toBe("Team member");
    expect(formatEmployeeId(sparse.employeeId)).toBe("ID pending");
    expect(formatDesignation(sparse.designation)).toBe("Team member");
    expect(formatDepartment(sparse.department)).toBe("Unassigned");
    expect(formatLocation(sparse.location)).toBe("Location not set");
    expect(formatTeamWorkMode(sparse.workMode)).toBe("Not specified");
    expect(formatTeamWorkMode("office")).toBe("In office");
    expect(formatTeamEmploymentStatus(sparse.employmentStatus)).toBe("On leave");
    expect(formatJoinDate(sparse.joinDate)).toBe("Not specified");
  });

  it("restricts Invite Teammate visibility strictly to admins", () => {
    expect(canInviteTeammate("admin")).toBe(true);
    expect(canInviteTeammate("manager")).toBe(false);
    expect(canInviteTeammate("employee")).toBe(false);
    expect(canInviteTeammate(null)).toBe(false);
    expect(canInviteTeammate(undefined)).toBe(false);
  });

  it("GET /api/team rejects unauthenticated requests with 401", async () => {
    requireAuthenticatedProfileMock.mockRejectedValue(
      new ApiError(401, "Authentication required."),
    );

    const res = await GET();
    expect(res.status).toBe(401);
    expect(listTeamDirectoryMock).not.toHaveBeenCalled();
  });

  it("GET /api/team returns safe employee directory records for authenticated users", async () => {
    requireAuthenticatedProfileMock.mockResolvedValue({
      user: { id: "auth-1" },
      role: "employee",
      profile: { id: "emp-2", role: "employee" },
    });
    listTeamDirectoryMock.mockResolvedValue(sampleMembers);

    const res = await GET();
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      employees: Array<Record<string, unknown>>;
      count: number;
    };
    expect(json.count).toBe(3);
    expect(json.employees[0]).not.toHaveProperty("email");
    expect(json.employees[0]).not.toHaveProperty("phone");
    expect(json.employees[0]).not.toHaveProperty("auth_user_id");
  });

  it("removes mock data imports and placeholder toasts from Team Directory pages", () => {
    const teamPage = readFileSync(
      path.join(process.cwd(), "src/app/(workspace)/team/page.tsx"),
      "utf8",
    );
    const teamDirectory = readFileSync(
      path.join(process.cwd(), "src/components/team/team-directory.tsx"),
      "utf8",
    );

    expect(teamPage).not.toContain("@/lib/mock-data");
    expect(teamPage).not.toContain("Invites are coming soon");
    expect(teamDirectory).not.toContain("@/lib/mock-data");
    expect(teamDirectory).not.toContain("Deep profiles arrive");
    expect(teamDirectory).not.toContain("Bengaluru · Mumbai · Remote");
  });
});
