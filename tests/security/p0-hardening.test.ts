import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getClientIp } from "@/lib/server/rate-limit";
import {
  buildDigitalIdBarcodeLabel,
  buildDigitalIdQrValue,
  formatRoleLabel,
} from "@/lib/digital-id";
import nextConfig from "../../next.config";

const originalTrustedProxyCount = process.env.TRUSTED_PROXY_COUNT;

afterEach(() => {
  if (originalTrustedProxyCount === undefined) {
    delete process.env.TRUSTED_PROXY_COUNT;
  } else {
    process.env.TRUSTED_PROXY_COUNT = originalTrustedProxyCount;
  }
});

describe("getClientIp rate-limit IP hardening", () => {
  it("ignores spoofed left-side X-Forwarded-For entries and selects the rightmost proxy-appended IP", () => {
    const req = new Request("https://app.example.com/api/onboarding/offer/t", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 10.0.0.99, 203.0.113.55",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.55");
  });

  it("respects TRUSTED_PROXY_COUNT when multiple trusted reverse proxies sit in front", () => {
    process.env.TRUSTED_PROXY_COUNT = "2";
    const req = new Request("https://app.example.com/api/onboarding/offer/t", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.20, 203.0.113.55",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.20");
  });

  it("prefers edge-verified headers (cf-connecting-ip / x-vercel-forwarded-for) over x-forwarded-for", () => {
    const req = new Request("https://app.example.com/api/onboarding/offer/t", {
      headers: {
        "cf-connecting-ip": "198.51.100.42",
        "x-forwarded-for": "1.2.3.4, 203.0.113.99",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.42");
  });

  it("normalizes IPv4 with port, bracketed IPv6, and IPv4-mapped IPv6 addresses", () => {
    expect(
      getClientIp(
        new Request("https://app.example.com", {
          headers: { "x-real-ip": "203.0.113.10:54321" },
        }),
      ),
    ).toBe("203.0.113.10");

    expect(
      getClientIp(
        new Request("https://app.example.com", {
          headers: { "x-real-ip": "[2001:DB8::1]:443" },
        }),
      ),
    ).toBe("2001:db8::1");

    expect(
      getClientIp(
        new Request("https://app.example.com", {
          headers: { "x-forwarded-for": "::ffff:198.51.100.7" },
        }),
      ),
    ).toBe("198.51.100.7");
  });

  it("returns unknown for missing or malformed non-IP header values", () => {
    const req = new Request("https://app.example.com", {
      headers: {
        "x-forwarded-for": "not-an-ip, <script>alert(1)</script>",
        "x-real-ip": "spoofed-value",
      },
    });
    expect(getClientIp(req)).toBe("unknown");
  });
});

describe("Digital ID data integrity helpers", () => {
  it("generates QR and barcode values strictly from the authenticated employee record", () => {
    const emp = {
      id: "86f9828a-f625-41f0-9f8b-334b52925ca2",
      employeeId: "EMP002",
    };

    const primaryQr = buildDigitalIdQrValue(emp, "primary");
    const verifyQr = buildDigitalIdQrValue(emp, "verify");
    const barcode = buildDigitalIdBarcodeLabel(emp);

    expect(primaryQr).toBe(
      "orbit:id:emp002:86f9828a-f625-41f0-9f8b-334b52925ca2",
    );
    expect(verifyQr).toBe(
      "orbit:id:emp002:86f9828a-f625-41f0-9f8b-334b52925ca2:verify",
    );
    expect(barcode).toBe("ORBIT-EMP002");

    expect(primaryQr).not.toContain("emp-001");
    expect(primaryQr).not.toContain("dhanush");
    expect(barcode).not.toBe("ORBIT-EMP001");
  });

  it("falls back safely to profile UUID when employeeId is null", () => {
    const emp = {
      id: "86f9828a-f625-41f0-9f8b-334b52925ca2",
      employeeId: null,
    };

    expect(buildDigitalIdBarcodeLabel(emp)).toBe("ORBIT-86F9828A");
    expect(buildDigitalIdQrValue(emp)).toBe(
      "orbit:id:86f9828a-f625-41f0-9f8b-334b52925ca2:86f9828a-f625-41f0-9f8b-334b52925ca2",
    );
    expect(formatRoleLabel("admin")).toBe("Administrator");
    expect(formatRoleLabel("employee")).toBe("Employee");
  });
});

describe("HTTP security headers in next.config.ts", () => {
  it("configures essential security headers for all routes", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();
    expect(rules.length).toBeGreaterThan(0);

    const catchAll = rules.find((rule) => rule.source === "/(.*)");
    expect(catchAll).toBeDefined();

    const headerMap = new Map(
      (catchAll?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]),
    );

    expect(headerMap.get("x-frame-options")).toBe("DENY");
    expect(headerMap.get("x-content-type-options")).toBe("nosniff");
    expect(headerMap.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headerMap.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(headerMap.get("permissions-policy")).toContain("camera=()");
    expect(headerMap.get("strict-transport-security")).toContain(
      "max-age=31536000",
    );

    const csp = headerMap.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
});
