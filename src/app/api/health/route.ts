import { NextResponse } from "next/server";

import { getServerSupabaseStatus } from "@/lib/server/config";

export function GET() {
  const supabase = getServerSupabaseStatus();

  return NextResponse.json({
    status: "ok",
    service: "orbit-employee-experience",
    phase: "onboarding-phase-2b",
    timestamp: new Date().toISOString(),
    supabase,
  });
}
