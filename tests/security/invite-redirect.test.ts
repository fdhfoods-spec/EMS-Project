import { describe, expect, it } from "vitest";
import { resolveInviteRedirect } from "@/lib/server/request";

function makeRequest() {
  return new Request("https://app.example.com/api/onboarding/1/invite", {
    method: "POST",
  });
}

describe("resolveInviteRedirect", () => {
  it("allows same-origin /auth/set-password", () => {
    expect(resolveInviteRedirect(makeRequest(), "/auth/set-password").toString()).toBe(
      "https://app.example.com/auth/set-password",
    );
  });

  it("allows same-origin callback with next=/auth/set-password", () => {
    expect(
      resolveInviteRedirect(
        makeRequest(),
        "https://app.example.com/auth/callback?next=%2Fauth%2Fset-password",
      ).toString(),
    ).toBe("https://app.example.com/auth/callback?next=%2Fauth%2Fset-password");
  });

  it("rejects external redirects", () => {
    expect(() => resolveInviteRedirect(makeRequest(), "https://evil.example.com/auth/set-password")).toThrow();
  });
});
