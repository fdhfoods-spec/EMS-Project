import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
const hasDb = Boolean(url && anon);

describe.skipIf(!hasDb)("public rpc permissions", () => {
  it("denies anon execution of restricted RPCs", async () => {
    const client = createClient(url!, anon!);
    const { error } = await client.rpc("accept_onboarding_offer", { p_token: "invalid" });
    expect(error).toBeTruthy();
  });
});
