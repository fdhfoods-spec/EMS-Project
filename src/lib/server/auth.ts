import "server-only";

import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ApiError } from "@/lib/server/api";

export type AppRole = "admin" | "manager" | "employee";

export interface AuthenticatedProfile {
  user: User;
  role: AppRole;
  profile: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    employeeId: string | null;
    department: string | null;
    designation: string | null;
    role: AppRole;
  };
}

async function getProfileByUserId(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id,email,first_name,last_name,employee_id,department,designation,role")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return profile;
}

export async function requireAuthenticatedUser(): Promise<User> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new ApiError(401, "Authentication required.");
  }

  return user;
}

export async function requireAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  if (!isSupabaseConfigured()) return null;
  const user = await requireAuthenticatedUser();
  const profile = await getProfileByUserId(user.id);

  if (!profile) {
    throw new ApiError(403, "Profile not found.");
  }

  const role = (profile.role ?? "employee") as AppRole;
  return {
    user,
    role,
    profile: {
      id: profile.id,
      email: profile.email ?? user.email ?? "",
      firstName: profile.first_name ?? "",
      lastName: profile.last_name ?? "",
      employeeId: profile.employee_id ?? null,
      department: profile.department ?? null,
      designation: profile.designation ?? null,
      role,
    },
  };
}

export async function requireAdmin(): Promise<AuthenticatedProfile> {
  const auth = await requireAuthenticatedProfile();
  if (!auth) {
    // Demo mode should not expose admin APIs as live; callers in demo bypass at page level.
    throw new ApiError(503, "Supabase is not configured.");
  }
  if (auth.role !== "admin") {
    throw new ApiError(403, "Admin access required.");
  }
  return auth;
}

export async function requireWorkspacePageAccess() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const profile = await getProfileByUserId(user.id);
  if (!profile) redirect("/login");

  const role = (profile.role ?? "employee") as AppRole;
  return {
    user,
    role,
    profile: {
      id: profile.id,
      email: profile.email ?? user.email ?? "",
      firstName: profile.first_name ?? "",
      lastName: profile.last_name ?? "",
      employeeId: profile.employee_id ?? null,
      department: profile.department ?? null,
      designation: profile.designation ?? null,
      role,
    },
  } satisfies AuthenticatedProfile;
}

export async function requireAdminPageAccess(): Promise<User | null> {
  const auth = await requireWorkspacePageAccess();
  if (!auth) return null;
  if (auth.role !== "admin") redirect("/workspace?error=admin_required");
  return auth.user;
}
