import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { IdCard } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { DigitalIdExperience } from "@/components/digital-id/digital-id-experience";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Digital ID",
  description: "Your secure, always-with-you employee identity.",
};

export const dynamic = "force-dynamic";

export default async function DigitalIdPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          eyebrow="Identity"
          title="Digital employee ID"
          description="Your verified employee identity card."
        />
        <EmptyState
          icon={IdCard}
          title="Digital ID unavailable"
          description="Connect Supabase authentication and employee profiles to view your verified digital ID."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/workspace">Back to workspace</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select(
      "id, employee_id, first_name, last_name, email, phone, designation, department, joining_date, work_mode, location, role, employment_status, account_status, avatar_url, bio",
    )
    .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
    .limit(1)
    .maybeSingle();

  if (error || !profile) {
    return (
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          eyebrow="Identity"
          title="Digital employee ID"
          description="Your verified employee identity card."
        />
        <EmptyState
          icon={IdCard}
          title="Employee profile not found"
          description="We could not locate an employee profile linked to your account. Please contact your administrator to verify your employee record."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/workspace">Back to workspace</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const employee = {
    id: profile.id,
    employeeId: profile.employee_id ?? null,
    firstName: profile.first_name ?? "",
    lastName: profile.last_name ?? "",
    email: profile.email ?? user.email ?? "",
    phone: profile.phone ?? "",
    designation: profile.designation ?? "",
    department: profile.department ?? "",
    joiningDate: profile.joining_date ?? null,
    workMode: profile.work_mode ?? "office",
    location: profile.location ?? "",
    role: profile.role ?? "employee",
    status: profile.employment_status ?? "active",
    accountStatus: profile.account_status ?? "pending",
    avatarUrl: profile.avatar_url ?? "",
    bio: profile.bio ?? "",
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Identity"
        title="Digital employee ID"
        description="Your verified employee identity card generated directly from your Orbit profile."
      />
      <DigitalIdExperience employee={employee} />
    </div>
  );
}
