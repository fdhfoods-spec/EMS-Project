import { describe, expect, it } from "vitest";
import {
  hasProtectedProfileFields,
  sanitizeProfileSelfServiceUpdate,
} from "@/lib/server/profile-security";

describe("profile self-service allowlist", () => {
  it("allows only allowlisted fields", () => {
    expect(
      sanitizeProfileSelfServiceUpdate({
        first_name: " Jane ",
        last_name: "Doe",
        phone: "123",
        role: "admin",
        employee_id: "EMP999",
      }),
    ).toEqual({ first_name: "Jane", last_name: "Doe", phone: "123" });
  });

  it("detects protected fields", () => {
    expect(hasProtectedProfileFields({ first_name: "Jane" })).toBe(false);
    expect(hasProtectedProfileFields({ role: "admin" })).toBe(true);
  });
});
