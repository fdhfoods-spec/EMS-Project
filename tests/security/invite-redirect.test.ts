import { describe, expect, it } from "vitest";
import { resolveInviteRedirect } from "@/lib/server/request";

function makeRequest() {
  return new Request("https://app.example.com/api/employees/1/invite", {
    method: "POST",
  });
}

describe("resolveInviteRedirect", () => {
  it("defaults to same-origin /auth/callback?next=/set-password", () => {
    expect(resolveInviteRedirect(makeRequest()).toString()).toBe(
      "https://app.example.com/auth/callback?next=/set-password",
    );
  });

  it("allows same-origin /set-password", () => {
    expect(
      resolveInviteRedirect(makeRequest(), "/set-password").toString(),
    ).toBe("https://app.example.com/set-password");
  });

  it("allows same-origin callback with next=/set-password", () => {
    expect(
      resolveInviteRedirect(
        makeRequest(),
        "https://app.example.com/auth/callback?next=%2Fset-password",
      ).toString(),
    ).toBe("https://app.example.com/auth/callback?next=%2Fset-password");
  });

  it("rejects callback with unapproved next parameter", () => {
    expect(() =>
      resolveInviteRedirect(
        makeRequest(),
        "https://app.example.com/auth/callback?next=/admin",
      ),
    ).toThrow();
  });

  it("rejects legacy non-existent /auth/set-password path", () => {
    expect(() =>
      resolveInviteRedirect(makeRequest(), "/auth/set-password"),
    ).toThrow();
  });

  it("rejects external redirects", () => {
    expect(() =>
      resolveInviteRedirect(
        makeRequest(),
        "https://evil.example.com/auth/callback?next=/set-password",
      ),
    ).toThrow();
  });
});
