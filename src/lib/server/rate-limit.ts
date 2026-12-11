import "server-only";

import { createHash } from "node:crypto";
import { isIP } from "node:net";

import { ApiError } from "@/lib/server/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/server/logging";

interface RateLimitInput {
  key: string;
  limit: number;
  windowSeconds: number;
}

export async function consumeRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitInput) {
  const admin = createSupabaseAdminClient();
  const hashedKey = createHash("sha256").update(key).digest("hex");

  const { data, error } = await admin.rpc("consume_rate_limit", {
    p_key: hashedKey,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    logServerError("rateLimit.consume", error, { scope: "public" });
    throw new ApiError(503, "Service temporarily unavailable.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    allowed: Boolean(row?.allowed),
    remaining: Number(row?.remaining ?? 0),
    resetAt: typeof row?.reset_at === "string" ? row.reset_at : null,
  };
}

function normalizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let candidate = raw.trim();
  if (!candidate || candidate.length > 64) return null;

  // Handle bracketed IPv6 with optional port: [2001:db8::1]:12345
  if (candidate.startsWith("[")) {
    const closeIdx = candidate.indexOf("]");
    if (closeIdx === -1) return null;
    candidate = candidate.slice(1, closeIdx);
  } else {
    // Handle IPv4 with optional port: 203.0.113.10:54321
    const colonParts = candidate.split(":");
    if (colonParts.length === 2 && /^\d+$/.test(colonParts[1] ?? "")) {
      candidate = colonParts[0] ?? "";
    }
  }

  // Strip IPv6 zone identifier if present
  const zoneIdx = candidate.indexOf("%");
  if (zoneIdx !== -1) {
    candidate = candidate.slice(0, zoneIdx);
  }

  // Normalize IPv4-mapped IPv6 addresses (::ffff:203.0.113.10)
  const lower = candidate.toLowerCase();
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice(7);
    if (isIP(mapped) === 4) return mapped;
  }

  return isIP(candidate) !== 0 ? lower : null;
}

const TRUSTED_SINGLE_IP_HEADERS = [
  "cf-connecting-ip",
  "x-vercel-forwarded-for",
  "fly-client-ip",
  "true-client-ip",
  "x-real-ip",
] as const;

export function getClientIp(request: Request): string {
  // 1. Prefer platform-overwritten single-IP headers first (not client-appendable).
  for (const header of TRUSTED_SINGLE_IP_HEADERS) {
    const value = request.headers.get(header);
    if (!value) continue;
    // Some providers (e.g., x-vercel-forwarded-for) may contain a comma list; take rightmost valid IP.
    const parts = value.split(",");
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const normalized = normalizeIpCandidate(parts[i]);
      if (normalized) return normalized;
    }
  }

  // 2. For X-Forwarded-For, reverse proxies append the actual peer IP on the right.
  //    Selecting the rightmost valid IP prevents trivial spoofing via client-supplied left entries.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",");
    const validIps: string[] = [];
    for (const part of parts) {
      const normalized = normalizeIpCandidate(part);
      if (normalized) validIps.push(normalized);
    }

    if (validIps.length > 0) {
      const trustedHopsRaw = Number.parseInt(
        process.env.TRUSTED_PROXY_COUNT ?? "1",
        10,
      );
      const trustedHops =
        Number.isFinite(trustedHopsRaw) && trustedHopsRaw >= 1
          ? trustedHopsRaw
          : 1;
      const targetIndex = Math.max(0, validIps.length - trustedHops);
      return validIps[targetIndex] ?? "unknown";
    }
  }

  return "unknown";
}
