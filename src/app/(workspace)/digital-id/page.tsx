import type { Metadata } from "next";
import { Share2 } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { ActionButton } from "@/components/shared/action-button";
import { DigitalIdExperience } from "@/components/digital-id/digital-id-experience";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Digital ID",
  description: "Your secure, always-with-you employee identity.",
};

export default async function DigitalIdPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) return null;

  const employee = {
    id: profile.id,
    employeeId: profile.employee_id ?? null,
    firstName: profile.first_name ?? "",
    lastName: profile.last_name ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    designation: profile.designation ?? "",
    department: profile.department ?? "",
    joiningDate: profile.joining_date ?? null,
    workMode: profile.work_mode ?? "office",
    location: profile.location ?? "",
    role: profile.role ?? "employee",
    status: profile.employment_status ?? "active",
    avatarUrl: profile.avatar_url ?? "",
    bio: profile.bio ?? "",
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Identity"
        title="Digital employee ID"
        description="One beautiful card for office access, events, and secure verification. Always in your pocket."
        actions={
          <ActionButton
            variant="outline"
            size="sm"
            message="Share link copied"
            description="Secure, expiring ID links arrive with Supabase in phase 2."
          >
            <Share2 className="size-4" />
            Share ID
          </ActionButton>
        }
      />
      <DigitalIdExperience employee={employee} />
    </div>
  );
}
