"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePenLine,
  Mail,
  PartyPopper,
  RotateCcw,
  Search,
  SearchX,
  Send,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { cn, formatRelativeTime } from "@/lib/utils";
import { useOnboarding } from "@/hooks/use-onboarding";
import { formatShortDate } from "@/lib/onboarding";
import type {
  OnboardingEmployee,
  OnboardingStatus,
} from "@/types/onboarding";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { OnboardingStatusBadge } from "@/components/onboarding/onboarding-status-badge";
import { OnboardingMiniProgress } from "@/components/onboarding/onboarding-progress";

type FilterKey = "all" | "draft" | "progress" | "completed" | "closed";

const filters: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "progress", label: "In progress" },
  { key: "completed", label: "Completed" },
  { key: "closed", label: "Closed" },
];

const inProgressStatuses: OnboardingStatus[] = [
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "WELCOME_SENT",
  "ACCOUNT_PENDING",
  "PROFILE_SETUP",
  "DIGITAL_ID_READY",
];

const acceptedStatuses: OnboardingStatus[] = [
  "OFFER_ACCEPTED",
  "WELCOME_SENT",
  "ACCOUNT_PENDING",
  "PROFILE_SETUP",
  "DIGITAL_ID_READY",
  "ACTIVE",
];

const activatedStatuses: OnboardingStatus[] = [
  "PROFILE_SETUP",
  "DIGITAL_ID_READY",
  "ACTIVE",
];

const statusRank: Record<OnboardingStatus, number> = {
  DRAFT: 0,
  OFFER_SENT: 1,
  OFFER_ACCEPTED: 2,
  WELCOME_SENT: 3,
  ACCOUNT_PENDING: 4,
  PROFILE_SETUP: 5,
  DIGITAL_ID_READY: 6,
  ACTIVE: 7,
  OFFER_DECLINED: 8,
};

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[124px] rounded-3xl" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-20 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Skeleton className="h-[520px] rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

function CandidateRow({ employee }: { employee: OnboardingEmployee }) {
  return (
    <Link
      href={`/admin/onboarding/${employee.id}`}
      className="group block rounded-2xl border border-border/50 bg-card/40 p-3 transition-all hover:border-primary/25 hover:bg-secondary/30 sm:p-3.5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <EmployeeAvatar name={employee.fullName} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-[13px] font-semibold">
                {employee.fullName}
              </p>
              <OnboardingStatusBadge status={employee.status} size="sm" />
            </div>
            <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
              {employee.designation} · {employee.department}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9.5px] text-muted-foreground/70">
              <span>{employee.employeeId}</span>
              <span>·</span>
              <span>Joins {formatShortDate(employee.joiningDate)}</span>
              <span>·</span>
              <span className="truncate">{employee.personalEmail}</span>
            </div>
          </div>
        </div>

        <div className="sm:w-44 sm:shrink-0">
          <OnboardingMiniProgress status={employee.status} />
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <span className="text-[9.5px] text-muted-foreground/70">
            {formatRelativeTime(employee.updatedAt)}
          </span>
          <span className="grid size-8 place-items-center rounded-full bg-secondary/70 text-muted-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowRight className="size-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function OnboardingDashboard() {
  const {
    onboardings,
    ready,
    error,
    isDemo,
    resetDemo,
    refresh,
    createOfferLink,
  } = useOnboarding();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  const counts = useMemo(() => {
    const total = onboardings.length;
    const draft = onboardings.filter(
      (employee) => employee.status === "DRAFT",
    ).length;
    const offerSent = onboardings.filter(
      (employee) => employee.status === "OFFER_SENT",
    ).length;
    const accepted = onboardings.filter((employee) =>
      acceptedStatuses.includes(employee.status),
    ).length;
    const welcomePending = onboardings.filter(
      (employee) => employee.status === "OFFER_ACCEPTED",
    ).length;
    const activated = onboardings.filter((employee) =>
      activatedStatuses.includes(employee.status),
    ).length;
    const completed = onboardings.filter(
      (employee) => employee.status === "ACTIVE",
    ).length;
    const pipeline = onboardings.filter(
      (employee) =>
        employee.status !== "ACTIVE" &&
        employee.status !== "OFFER_DECLINED",
    ).length;

    return {
      total,
      draft,
      offerSent,
      accepted,
      welcomePending,
      activated,
      completed,
      pipeline,
    };
  }, [onboardings]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return onboardings
      .filter((employee) => {
        if (filter === "draft") return employee.status === "DRAFT";
        if (filter === "progress")
          return inProgressStatuses.includes(employee.status);
        if (filter === "completed") return employee.status === "ACTIVE";
        if (filter === "closed") return employee.status === "OFFER_DECLINED";
        return true;
      })
      .filter((employee) => {
        if (!normalized) return true;
        return [
          employee.fullName,
          employee.personalEmail,
          employee.designation,
          employee.department,
          employee.employeeId,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      })
      .sort((a, b) => {
        const rank = statusRank[a.status] - statusRank[b.status];
        if (rank !== 0) return rank;
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
  }, [onboardings, filter, query]);

  const recentCompleted = useMemo(
    () =>
      onboardings
        .filter((employee) => employee.status === "ACTIVE")
        .sort(
          (a, b) =>
            new Date(b.completedAt ?? b.updatedAt).getTime() -
            new Date(a.completedAt ?? a.updatedAt).getTime(),
        )
        .slice(0, 3),
    [onboardings],
  );

  const pendingCandidate = useMemo(
    () =>
      onboardings.find((employee) => employee.status === "OFFER_SENT") ??
      onboardings.find((employee) => employee.status === "OFFER_ACCEPTED"),
    [onboardings],
  );

  const copyOfferLink = async (id: string) => {
    try {
      const { url } = await createOfferLink(id);
      await navigator.clipboard.writeText(url);
      toast.success("Offer link copied", { description: url });
    } catch (linkError) {
      toast.error("Could not create the offer link", {
        description:
          linkError instanceof Error
            ? linkError.message
            : "Please try again.",
      });
    }
  };

  const openOfferPage = (id: string, token: string) => {
    const url = token
      ? `${window.location.origin}/onboarding/offer/${token}`
      : `${window.location.origin}/admin/onboarding/${id}/preview`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin · People"
        title="Onboarding center"
        description="Turn new hires into teammates with a warm, guided journey from offer to day one."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (isDemo) {
                  resetDemo();
                  toast("Demo data restored", {
                    description:
                      "All onboarding records are back to their original state.",
                  });
                  return;
                }
                void refresh().then(() => {
                  toast.success("Onboarding refreshed", {
                    description: "The latest records are now in view.",
                  });
                });
              }}
            >
              <RotateCcw className="size-3.5" />
              {isDemo ? "Reset demo" : "Refresh"}
            </Button>
            <Button asChild variant="gradient" size="sm">
              <Link href="/admin/onboarding/new">
                <UserPlus className="size-4" />
                Onboard New Employee
              </Link>
            </Button>
          </>
        }
      />

      {error ? (
        <Card className="flex flex-col gap-3 border-danger/25 bg-danger-soft/25 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
            <div>
              <p className="text-[12px] font-semibold">
                Could not load onboarding records
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                {error}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            className="shrink-0"
          >
            Try again
          </Button>
        </Card>
      ) : null}

      {!ready ? (
        <DashboardSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              icon={<Users className="size-4" />}
              label="Total onboarding"
              value={counts.total}
              description={`${counts.pipeline} in the active pipeline`}
              trailing={
                <Badge variant="soft" size="sm">
                  Live
                </Badge>
              }
            />
            <StatCard
              icon={<Send className="size-4" />}
              label="Offer letters sent"
              value={counts.offerSent}
              description="Awaiting a candidate response"
              tone="info"
              trailing={
                <Badge variant="info" size="sm">
                  {counts.offerSent} pending
                </Badge>
              }
            />
            <StatCard
              icon={<CheckCircle2 className="size-4" />}
              label="Offers accepted"
              value={counts.accepted}
              description="Cumulative candidate yeses"
              tone="success"
            />
            <StatCard
              icon={<UserCheck className="size-4" />}
              label="Accounts activated"
              value={counts.activated}
              description="Orbit access provisioned"
              tone="warning"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {[
              {
                label: "Drafts",
                value: counts.draft,
                icon: FilePenLine,
                tone: "bg-muted text-muted-foreground",
              },
              {
                label: "Welcome pending",
                value: counts.welcomePending,
                icon: Mail,
                tone: "bg-warning-soft text-warning",
              },
              {
                label: "Recently completed",
                value: counts.completed,
                icon: PartyPopper,
                tone: "bg-success-soft text-success",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} className="p-3 sm:p-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-lg",
                        item.tone,
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <span className="text-[18px] font-bold leading-none">
                      {item.value}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {item.label}
                  </p>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] xl:gap-5">
            <Card className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight">
                    Onboarding pipeline
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                    {filtered.length} candidate{filtered.length === 1 ? "" : "s"}{" "}
                    in view
                  </p>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search people, roles, IDs…"
                    className="h-9 w-full pl-9 text-[12px] sm:w-60"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {filters.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors",
                      filter === item.key
                        ? "border-primary/30 bg-primary-soft text-primary"
                        : "border-border/60 bg-card/40 text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 space-y-2">
                {filtered.map((employee) => (
                  <CandidateRow key={employee.id} employee={employee} />
                ))}
              </div>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  title="No candidates found"
                  description="Try a different search or clear the filters to see the full pipeline."
                  className="mt-3 border-0 bg-transparent"
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      Clear filters
                    </Button>
                  }
                />
              ) : null}
            </Card>

            <aside className="space-y-4">
              {pendingCandidate ? (
                <Card className="relative overflow-hidden border-primary/15 bg-[linear-gradient(135deg,hsl(var(--primary)/0.08),hsl(var(--card))_58%,hsl(var(--info)/0.06))]">
                  <div className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-primary/10 blur-2xl" />
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-[15px] font-semibold tracking-tight">
                          Candidate experience
                        </h2>
                        <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                          See the offer exactly as they do
                        </p>
                      </div>
                      <span className="grid size-8 place-items-center rounded-xl bg-primary-soft text-primary">
                        <Sparkles className="size-4" />
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="relative">
                    <div className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-card/70 p-2.5">
                      <EmployeeAvatar
                        name={pendingCandidate.fullName}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold">
                          {pendingCandidate.fullName}
                        </p>
                        <p className="truncate text-[9.5px] text-muted-foreground">
                          {pendingCandidate.designation}
                        </p>
                      </div>
                      <OnboardingStatusBadge
                        status={pendingCandidate.status}
                        size="sm"
                      />
                    </div>
                    <div className="mt-2.5 truncate rounded-lg bg-secondary/50 px-2.5 py-1.5 font-mono text-[9px] text-muted-foreground">
                      {pendingCandidate.token
                        ? `/onboarding/offer/${pendingCandidate.token}`
                        : "Secure link generated on demand"}
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-[10.5px]"
                        onClick={() => copyOfferLink(pendingCandidate.id)}
                      >
                        <Copy className="size-3" />
                        Copy link
                      </Button>
                      <Button
                        variant="gradient"
                        size="sm"
                        className="text-[10.5px]"
                        onClick={() =>
                          openOfferPage(
                            pendingCandidate.id,
                            pendingCandidate.token,
                          )
                        }
                      >
                        <ExternalLink className="size-3" />
                        Preview
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-tight">
                      Recently completed
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                      Fresh faces, fully onboarded
                    </p>
                  </div>
                  <Badge variant="success" size="sm">
                    {counts.completed}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-2">
                  {recentCompleted.map((employee) => (
                    <Link
                      key={employee.id}
                      href={`/admin/onboarding/${employee.id}`}
                      className="group flex items-center gap-2.5 rounded-xl border border-border/50 bg-secondary/20 p-2.5 transition-colors hover:bg-secondary/50"
                    >
                      <EmployeeAvatar name={employee.fullName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold">
                          {employee.fullName}
                        </p>
                        <p className="truncate text-[9.5px] text-muted-foreground">
                          {employee.designation}
                        </p>
                      </div>
                      <div className="text-right">
                        <CheckCircle2 className="ml-auto size-3.5 text-success" />
                        <p className="mt-0.5 text-[8.5px] text-muted-foreground">
                          {formatRelativeTime(
                            employee.completedAt ?? employee.updatedAt,
                          )}
                        </p>
                      </div>
                    </Link>
                  ))}
                  {recentCompleted.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-muted-foreground">
                      No completed onboarding yet.
                    </p>
                  ) : null}
                </CardContent>
              </Card>

              <Card className="border-dashed">
                <CardContent className="flex items-start gap-2.5 pt-4">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-info-soft text-info">
                    <Sparkles className="size-3.5" />
                  </span>
                  <p className="text-[10px] leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Demo workflow.
                    </span>{" "}
                    Every action persists in your browser. Use the candidate link
                    to accept the offer, then return here to send the welcome email
                    and activate the account.
                  </p>
                </CardContent>
              </Card>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
