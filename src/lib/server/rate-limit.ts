import "server-only";

import { createHash } from "node:crypto";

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

export function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}
