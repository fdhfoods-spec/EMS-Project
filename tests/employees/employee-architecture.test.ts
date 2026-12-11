import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  departmentUpdateSchema,
  designationUpdateSchema,
  employeeCreateSchema,
  employeeListQuerySchema,
  employeeUpdateSchema,
} from "@/lib/validation/employee";
import {
  mapEmploymentToPresenceStatus,
  mapProfile,
  mapTeamDirectoryMember,
} from "@/lib/server/employees";

describe("employee validation schemas", () => {
  it("normalizes email and converts empty optional UUID/date strings to null on create", () => {
    const parsed = employeeCreateSchema.parse({
      firstName: "  Aanya ",
      lastName: " Verma ",
      email: "  Aanya.Verma@Orbit.Team ",
      department: "Engineering",
      designation: "Software Engineer",
      managerId: "",
      joiningDate: "",
    });

    expect(parsed.firstName).toBe("Aanya");
    expect(parsed.lastName).toBe("Verma");
    expect(parsed.email).toBe("aanya.verma@orbit.team");
    expect(parsed.managerId).toBeNull();
    expect(parsed.joiningDate).toBeNull();
    expect(parsed.accountStatus).toBe("pending");
    expect(parsed.employmentStatus).toBe("active");
  });

  it("rejects non-UUID manager IDs such as mock IDs", () => {
    expect(() =>
      employeeCreateSchema.parse({
        firstName: "John",
        lastName: "Doe",
        email: "john@orbit.team",
        managerId: "emp-003",
      }),
    ).toThrow();
  });

  it("does not inject default values for omitted fields on PATCH update", () => {
    const parsed = employeeUpdateSchema.parse({
      firstName: "Updated",
    });

    expect(parsed).toEqual({ firstName: "Updated" });
    expect("role" in parsed).toBe(false);
    expect("department" in parsed).toBe(false);
    expect("designation" in parsed).toBe(false);
    expect("accountStatus" in parsed).toBe(false);
    expect("employmentStatus" in parsed).toBe(false);
  });

  it("rejects unknown fields on strict employee/department/designation PATCH schemas", () => {
    expect(() =>
      employeeUpdateSchema.parse({ firstName: "Jane", unknownField: "x" }),
    ).toThrow();
    expect(() =>
      departmentUpdateSchema.parse({ isActive: false, extra: true }),
    ).toThrow();
    expect(() =>
      designationUpdateSchema.parse({ isActive: false, extra: true }),
    ).toThrow();
  });

  it("validates list query parameters safely", () => {
    const parsed = employeeListQuerySchema.parse({
      q: "aanya",
      includeArchived: "true",
      limit: "50",
      offset: "10",
    });

    expect(parsed).toEqual({
      q: "aanya",
      includeArchived: true,
      limit: 50,
      offset: 10,
    });

    expect(() =>
      employeeListQuerySchema.parse({ departmentId: "not-a-uuid" }),
    ).toThrow();
  });
});

describe("employee and team directory DTO mappers", () => {
  it("maps decoupled profile rows with authUserId, onboardingId, archivedAt, and bio", () => {
    const mapped = mapProfile({
      id: "11111111-1111-4111-8111-111111111111",
      auth_user_id: null,
      employee_id: "EMP012",
      first_name: "Meera",
      last_name: "Nair",
      email: "meera@orbit.team",
      phone: "+91 98450 66778",
      role: "manager",
      department: "Product",
      designation: "Product Manager",
      department_id: "22222222-2222-4222-8222-222222222222",
      designation_id: "33333333-3333-4333-8333-333333333333",
      manager_id: null,
      onboarding_id: null,
      joining_date: "2026-12-01",
      employment_type: "full-time",
      employment_status: "active",
      account_status: "pending",
      archived_at: null,
      avatar_url: "",
      location: "Bengaluru",
      work_mode: "hybrid",
      bio: "Product leader",
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    });

    expect(mapped.id).toBe("11111111-1111-4111-8111-111111111111");
    expect(mapped.authUserId).toBeNull();
    expect(mapped.employeeId).toBe("EMP012");
    expect(mapped.bio).toBe("Product leader");
    expect(mapped.accountStatus).toBe("pending");
  });

  it("maps team directory rows into the camelCase contract expected by TeamDirectory", () => {
    expect(mapEmploymentToPresenceStatus("active", "active")).toBe("online");
    expect(mapEmploymentToPresenceStatus("active", "pending")).toBe("away");
    expect(mapEmploymentToPresenceStatus("on_leave", "active")).toBe(
      "on-leave",
    );
    expect(mapEmploymentToPresenceStatus("inactive", "disabled")).toBe(
      "offline",
    );

    const member = mapTeamDirectoryMember({
      id: "11111111-1111-4111-8111-111111111111",
      employee_id: "EMP012",
      first_name: "Meera",
      last_name: "Nair",
      designation: "Product Manager",
      department: "Product",
      role: "manager",
      employment_status: "active",
      account_status: "active",
      location: "Bengaluru",
      work_mode: "hybrid",
      joining_date: "2026-12-01",
      avatar_url: "",
    });

    expect(member).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      employeeId: "EMP012",
      firstName: "Meera",
      lastName: "Nair",
      designation: "Product Manager",
      department: "Product",
      role: "manager",
      status: "online",
      employmentStatus: "active",
      location: "Bengaluru",
      workMode: "hybrid",
      skills: [],
      joinDate: "2026-12-01",
      avatarUrl: "",
    });
  });
});
