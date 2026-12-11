import { NextResponse } from "next/server";

import { ApiError, handleRouteError } from "@/lib/server/api";
import { requireAuthenticatedProfile } from "@/lib/server/auth";
import {
  hasProtectedProfileFields,
  sanitizeProfileSelfServiceUpdate,
} from "@/lib/server/profile-security";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  selfProfileUpdateSchema,
  type SelfProfileRecord,
} from "@/lib/validation/profile";

interface SelfProfileRow {
  id: string;
  employee_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  department?: string | null;
  location?: string | null;
  bio?: string | null;
  employment_status?: string | null;
  account_status?: string | null;
  avatar_url?: string | null;
  work_mode?: string | null;
  role?: string | null;
}

const SELF_PROFILE_COLUMNS =
  "id, employee_id, first_name, last_name, email, phone, designation, department, location, bio, employment_status, account_status, avatar_url, work_mode, role";

function mapSelfProfile(
  row: SelfProfileRow,
  fallbackEmail: string,
): SelfProfileRecord {
  return {
    id: row.id,
    employeeId: row.employee_id ?? null,
    firstName: row.first_name ?? "",
    lastName: row.last_name ?? "",
    email: row.email ?? fallbackEmail,
    phone: row.phone ?? "",
    designation: row.designation ?? "",
    department: row.department ?? "",
    location: row.location ?? "",
    bio: row.bio ?? "",
    employmentStatus: row.employment_status ?? "active",
    accountStatus: row.account_status ?? "active",
    avatarUrl: row.avatar_url ?? "",
    workMode: row.work_mode ?? "office",
    role: row.role ?? "employee",
  };
}

const EDITABLE_KEY_ALIASES: Record<string, string> = {
  firstName: "first_name",
  lastName: "last_name",
  avatarUrl: "avatar_url",
};

function normalizePayloadKeys(raw: Record<string, unknown>) {
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    const mappedKey = EDITABLE_KEY_ALIASES[key] ?? key;
    normalized[mappedKey] = value;
  }
  return normalized;
}

export async function GET() {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select(SELF_PROFILE_COLUMNS)
      .eq("id", auth.profile.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "Profile not found.");

    return NextResponse.json({
      profile: mapSelfProfile(data as SelfProfileRow, auth.user.email ?? ""),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAuthenticatedProfile();
    if (!auth) {
      throw new ApiError(503, "Supabase is not configured.");
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ApiError(400, "Invalid JSON payload.");
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      throw new ApiError(400, "Request body must be a JSON object.");
    }

    const normalized = normalizePayloadKeys(rawBody as Record<string, unknown>);

    if (hasProtectedProfileFields(normalized)) {
      throw new ApiError(
        403,
        "Protected profile fields cannot be modified through self-service settings.",
      );
    }

    const sanitized = sanitizeProfileSelfServiceUpdate(normalized);
    const validated = selfProfileUpdateSchema.parse(sanitized);

    if (Object.keys(validated).length === 0) {
      throw new ApiError(400, "No valid profile fields provided to update.");
    }

    // Use the user-scoped Supabase client so RLS policies and DB triggers
    // (profiles self update + prevent_profile_protected_field_changes) are enforced.
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .update(validated)
      .eq("id", auth.profile.id)
      .select(SELF_PROFILE_COLUMNS)
      .single();

    if (error) {
      const code = (error as { code?: string }).code;
      if (code === "42501") {
        throw new ApiError(
          403,
          "You do not have permission to modify one or more of these fields.",
        );
      }
      throw error;
    }

    if (!data) {
      throw new ApiError(404, "Profile not found.");
    }

    return NextResponse.json({
      profile: mapSelfProfile(data as SelfProfileRow, auth.user.email ?? ""),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
