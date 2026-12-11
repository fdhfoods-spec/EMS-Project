import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LifeBuoy } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { SettingsExperience } from "@/components/settings/settings-experience";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SelfProfileRecord } from "@/lib/validation/profile";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your profile, appearance, notifications, and security.",
};

export const dynamic = "force-dynamic";

interface SettingsProfileRow {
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

const SETTINGS_PROFILE_COLUMNS =
  "id, employee_id, first_name, last_name, email, phone, designation, department, location, bio, employment_status, account_status, avatar_url, work_mode, role";

export default async function SettingsPage() {
  let initialProfile: SelfProfileRecord | null = null;
  let profileLoadError: string | null = null;

  if (!isSupabaseConfigured()) {
    profileLoadError =
      "Supabase is not configured in this environment, so your employee profile cannot be loaded.";
  } else {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      redirect("/login");
    }

    const { data, error } = await supabase
      .from("profiles")
      .select(SETTINGS_PROFILE_COLUMNS)
      .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
      .limit(1)
      .maybeSingle();

    if (error) {
      profileLoadError =
        "We could not load your profile right now. Please refresh the page or try again shortly.";
    } else if (!data) {
      profileLoadError =
        "No employee profile is linked to your account yet. Contact People Operations or your workspace administrator.";
    } else {
      const row = data as SettingsProfileRow;
      initialProfile = {
        id: row.id,
        employeeId: row.employee_id ?? null,
        firstName: row.first_name ?? "",
        lastName: row.last_name ?? "",
        email: row.email ?? user.email ?? "",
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
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Make Orbit feel like yours — profile, appearance, alerts, and security."
        actions={
          <ActionButton
            variant="outline"
            size="sm"
            message="Help center"
            description="Guides and FAQs arrive in the next release."
          >
            <LifeBuoy className="size-4" />
            Help center
          </ActionButton>
        }
      />
      <SettingsExperience
        initialProfile={initialProfile}
        profileLoadError={profileLoadError}
      />
    </div>
  );
}
