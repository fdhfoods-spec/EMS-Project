import "server-only";

import { ApiError } from "@/lib/server/api";
import { isSupabaseConfigured, supabaseConfig } from "@/lib/supabase/config";

function isValidServiceRoleKey(value: string) {
  if (!value || /\s/.test(value)) return false;
  if (value.startsWith("sb_publishable_")) return false;
  if (value === supabaseConfig.anonKey) return false;
  return value.startsWith("sb_secret_") || value.length >= 40;
}

export function getServerSupabaseStatus() {
  const publicConfigured = isSupabaseConfigured();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const serviceRoleConfigured = isValidServiceRoleKey(serviceRoleKey);
  const serverConfigured = publicConfigured && serviceRoleConfigured;
  const missing: string[] = [];

  if (!publicConfigured) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  if (!serviceRoleConfigured) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }

  return {
    publicConfigured,
    serverConfigured,
    missing,
    message: serverConfigured
      ? null
      : `Supabase server configuration is incomplete: ${missing.join(", ")}.`,
  };
}

export function requireServerSupabaseConfig() {
  const status = getServerSupabaseStatus();

  if (!status.publicConfigured) {
    throw new ApiError(
      503,
      "Supabase public configuration is missing or invalid.",
    );
  }

  if (!status.serverConfigured) {
    throw new ApiError(
      503,
      "SUPABASE_SERVICE_ROLE_KEY is missing or invalid on the server.",
    );
  }
}
