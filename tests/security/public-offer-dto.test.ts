import { describe, expect, it } from "vitest";
import { toPublicOfferEmployee } from "@/lib/onboarding";

describe("public offer DTO", () => {
  it("contains only public-safe fields", () => {
    const dto = toPublicOfferEmployee({
      id: "ob-1",
      token: "secret-token",
      fullName: "Jane Doe",
      personalEmail: "jane@example.com",
      phone: "123",
      department: "Engineering",
      designation: "Engineer",
      joiningDate: "2026-12-10",
      employeeId: "EMP-001",
      role: "employee",
      employmentType: "full-time",
      managerId: "mgr-1",
      managerName: "Manager",
      status: "OFFER_SENT",
      offer: { templateId: "t1", content: "offer", emailSubject: "s", emailMessage: "m" },
      welcome: { sentAt: null },
      createdAt: "2026-12-01T00:00:00.000Z",
    } as any);

    expect(dto).toEqual({
      fullName: "Jane Doe",
      designation: "Engineer",
      department: "Engineering",
      joiningDate: "2026-12-10",
      employmentType: "full-time",
      status: "OFFER_SENT",
      managerName: "Manager",
      offer: { templateId: "t1", content: "offer", emailSubject: "s", emailMessage: "m" },
      welcome: { sentAt: null },
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    expect((dto as any).personalEmail).toBeUndefined();
    expect((dto as any).employeeId).toBeUndefined();
    expect((dto as any).token).toBeUndefined();
  });
});
