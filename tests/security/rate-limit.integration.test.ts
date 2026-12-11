import { describe, expect, it } from "vitest";

const hasDb = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasDb)("db rate limiting", () => {
  it("enforces limits across requests", async () => {
    const { consumeRateLimit } = await import("@/lib/server/rate-limit");
    const key = `test:rate:${Date.now()}`;
    const a = await consumeRateLimit({ key, limit: 2, windowSeconds: 60 });
    const b = await consumeRateLimit({ key, limit: 2, windowSeconds: 60 });
    const c = await consumeRateLimit({ key, limit: 2, windowSeconds: 60 });
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
    expect(c.allowed).toBe(false);
  });
});
