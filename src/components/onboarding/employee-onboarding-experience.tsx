"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  IdCard,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import type { OnboardingStageEvaluation } from "@/lib/onboarding-workflow";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

interface EmployeeOnboardingResponse {
  onboardingState: "linked" | "not_required";
  profile: {
    id: string;
    employeeId: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
    phone: string;
    location: string;
    bio: string;
    department: string;
    designation: string;
    role: string;
    employmentType: string;
    employmentStatus: string;
    accountStatus: string;
    joiningDate: string;
  };
  onboarding: {
    id: string;
    status: string;
    completedAt?: string;
    updatedAt: string;
  } | null;
  stages: OnboardingStageEvaluation | null;
  events: Array<{
    id: string;
    eventType: string;
    createdAt: string;
  }>;
}

export function EmployeeOnboardingExperience() {
  const [data, setData] = useState<EmployeeOnboardingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const hydrateForm = useCallback((payload: EmployeeOnboardingResponse) => {
    setData(payload);
    setFirstName(payload.profile.firstName);
    setLastName(payload.profile.lastName);
    setPhone(payload.profile.phone);
    setLocation(payload.profile.location);
    setBio(payload.profile.bio);
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/me", { cache: "no-store" });
      const json = (await response.json()) as EmployeeOnboardingResponse & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(json.error || "Could not load your onboarding status.");
      }
      hydrateForm(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load your onboarding status.",
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateForm]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFieldError(null);

    if (firstName.trim().length < 1 || lastName.trim().length < 1) {
      setFieldError("First name and last name are required.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 7) {
      setFieldError("Enter a valid phone number with at least 7 digits.");
      return;
    }
    if (location.trim().length < 2) {
      setFieldError("Enter your work location.");
      return;
    }
    if (bio.trim().length < 5) {
      setFieldError("Add a short bio (at least 5 characters).");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/onboarding/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          location: location.trim(),
          bio: bio.trim(),
        }),
      });
      const json = (await response.json()) as EmployeeOnboardingResponse & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(json.error || "Could not save your onboarding details.");
      }
      hydrateForm(json);
      toast.success("Onboarding details saved", {
        description: "Your personal onboarding checklist has been updated.",
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not save your onboarding details.";
      setFieldError(message);
      toast.error("Could not save details", { description: message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 rounded-3xl" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="My Workspace"
          title="My onboarding"
          description="Track your onboarding checklist and complete your personal details."
        />
        <Card className="flex flex-col gap-3 border-danger/25 bg-danger-soft/25 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
            <div>
              <p className="text-[13px] font-semibold">
                Unable to load your onboarding record
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {error ?? "Please try refreshing the page."}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadState()}>
            <RefreshCw className="size-3.5" />
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  const { onboardingState, profile, onboarding, stages, events } = data;

  // Existing active employee created outside the onboarding workflow (no linked onboarding record)
  if (onboardingState === "not_required" || !onboarding || !stages) {
    return (
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          eyebrow="My Workspace"
          title="My onboarding"
          description="Your Orbit account is already active — no separate onboarding checklist is required."
          actions={
            <Button variant="outline" size="sm" onClick={() => void loadState()}>
              <RefreshCw className="size-3.5" />
              Refresh
            </Button>
          }
        />

        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-success-soft text-success">
                <CheckCircle2 className="size-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-semibold tracking-tight">
                    Onboarding is already handled
                  </h2>
                  <Badge variant="success" size="sm">
                    Active employee
                  </Badge>
                </div>
                <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
                  Your profile ({profile.employeeId || profile.email}) was
                  provisioned directly by HR and your account is active. You do
                  not have any pending onboarding tasks to complete.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/settings">
                  <Settings2 className="size-3.5" />
                  Profile settings
                </Link>
              </Button>
              <Button asChild variant="gradient" size="sm">
                <Link href="/workspace">
                  Open workspace
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-muted-foreground" />
              <h2 className="text-[14px] font-semibold tracking-tight">
                Your employee record
              </h2>
            </div>
            <Badge variant="outline-muted" size="sm">
              <Lock className="size-3" />
              HR managed
            </Badge>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            HR-controlled employment fields are read-only. You can update your
            personal contact details anytime in Profile settings.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-[11.5px] sm:grid-cols-3 lg:grid-cols-4">
            {[
              { label: "Full name", value: profile.fullName || "—" },
              { label: "Employee ID", value: profile.employeeId || "—" },
              { label: "Work email", value: profile.email || "—" },
              { label: "Role", value: profile.role },
              { label: "Department", value: profile.department || "—" },
              { label: "Designation", value: profile.designation || "—" },
              { label: "Employment status", value: profile.employmentStatus },
              { label: "Account status", value: profile.accountStatus },
              { label: "Phone", value: profile.phone || "—" },
              { label: "Location", value: profile.location || "—" },
              { label: "Joining date", value: profile.joiningDate || "—" },
              { label: "Employment type", value: profile.employmentType || "—" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-border/50 bg-secondary/25 px-3 py-2"
              >
                <dt className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {item.label}
                </dt>
                <dd className="mt-0.5 truncate font-semibold text-foreground">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="My Workspace"
        title="My onboarding"
        description="Complete your personal details and review each stage of your Orbit onboarding."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadState()}>
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon={<ClipboardCheck className="size-4" />}
          label="Completion"
          value={`${stages.percentComplete}%`}
          description={`${stages.completedCount} of ${stages.totalCount} stages done`}
          tone={stages.isComplete ? "success" : "info"}
        />
        <StatCard
          icon={<Clock3 className="size-4" />}
          label="Remaining steps"
          value={stages.outstandingStages.length}
          description={
            stages.outstandingStages.length === 0
              ? "All onboarding steps finished"
              : "Items still awaiting completion"
          }
          tone={stages.outstandingStages.length === 0 ? "success" : "warning"}
        />
        <StatCard
          icon={<IdCard className="size-4" />}
          label="Employee ID"
          value={profile.employeeId || "Assigned by HR"}
          description={profile.designation || "Role pending"}
        />
        <StatCard
          icon={<UserCheck className="size-4" />}
          label="Status"
          value={
            stages.isComplete
              ? "Completed"
              : onboarding?.status
                ? onboarding.status.replaceAll("_", " ")
                : "In progress"
          }
          description={`Account: ${profile.accountStatus}`}
          tone={stages.isComplete ? "success" : "info"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div>
                <h2 className="text-[14px] font-semibold tracking-tight">
                  Personal & contact details
                </h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Update your permitted personal information to complete your
                  employee onboarding steps.
                </p>
              </div>
              <Badge variant="soft" size="sm">
                Self-service
              </Badge>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {fieldError ? (
                <div className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft/30 px-3 py-2.5 text-[11.5px] text-danger">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{fieldError}</span>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="onb-first-name" className="text-[11px]">
                    First name
                  </Label>
                  <Input
                    id="onb-first-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-last-name" className="text-[11px]">
                    Last name
                  </Label>
                  <Input
                    id="onb-last-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="onb-phone" className="text-[11px]">
                    Phone number
                  </Label>
                  <Input
                    id="onb-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 010 9900"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-location" className="text-[11px]">
                    Work location
                  </Label>
                  <Input
                    id="onb-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Bengaluru / Remote"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="onb-bio" className="text-[11px]">
                  Short introduction / bio
                </Label>
                <Textarea
                  id="onb-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share a quick intro for your teammates..."
                  className="min-h-[96px]"
                  required
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[10.5px] text-muted-foreground">
                  Changes sync directly to your Orbit profile and onboarding
                  checklist.
                </p>
                <Button type="submit" variant="gradient" size="sm" disabled={saving}>
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  {saving ? "Saving..." : "Submit details"}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="size-4 text-muted-foreground" />
                <h2 className="text-[14px] font-semibold tracking-tight">
                  HR-managed employment record
                </h2>
              </div>
              <Badge variant="outline-muted" size="sm">
                <Lock className="size-3" />
                Read only
              </Badge>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              These fields are managed by HR and cannot be edited from
              self-service.
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-[11.5px] sm:grid-cols-3">
              {[
                { label: "Employee ID", value: profile.employeeId || "—" },
                { label: "Work email", value: profile.email || "—" },
                { label: "Role", value: profile.role },
                { label: "Department", value: profile.department || "—" },
                { label: "Designation", value: profile.designation || "—" },
                {
                  label: "Employment status",
                  value: profile.employmentStatus,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-border/50 bg-secondary/25 px-3 py-2"
                >
                  <dt className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 truncate font-semibold text-foreground">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Onboarding checklist
              </h2>
              <Badge
                variant={stages.isComplete ? "success" : "soft"}
                size="sm"
              >
                {stages.completedCount}/{stages.totalCount}
              </Badge>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${stages.percentComplete}%` }}
              />
            </div>

            <ol className="mt-4 space-y-2.5">
              {stages.stages.map((stage) => (
                <li
                  key={stage.key}
                  className="flex items-start justify-between gap-2.5 rounded-2xl border border-border/50 bg-secondary/20 p-3"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {stage.completed ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    ) : (
                      <Clock3 className="mt-0.5 size-4 shrink-0 text-warning" />
                    )}
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-semibold">
                        {stage.label}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {stage.description}
                      </p>
                      {!stage.completed && stage.missingFields.length > 0 ? (
                        <p className="mt-1 text-[9.5px] font-medium text-warning">
                          Remaining: {stage.missingFields.join(", ")}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <Badge
                    variant={stage.completed ? "success" : "outline-muted"}
                    size="sm"
                  >
                    {stage.completed ? "Done" : "Pending"}
                  </Badge>
                </li>
              ))}
            </ol>
          </Card>

          {events.length > 0 ? (
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                <h2 className="text-[13px] font-semibold tracking-tight">
                  Recent onboarding activity
                </h2>
              </div>
              <ul className="mt-3 space-y-2">
                {events.slice(0, 6).map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-2 text-[10.5px]"
                  >
                    <span className="truncate font-medium">
                      {ev.eventType.replaceAll(".", " · ").replaceAll("_", " ")}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatRelativeTime(ev.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
