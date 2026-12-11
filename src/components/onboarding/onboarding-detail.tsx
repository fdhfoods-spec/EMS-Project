"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  Mail,
  PartyPopper,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { cn, formatRelativeTime } from "@/lib/utils";
import {
  evaluateOnboardingStages,
  type OnboardingStageEvaluation,
} from "@/lib/onboarding-workflow";
import {
  buildTemplateContext,
  formatDisplayDate,
  formatShortDate,
  getAdvanceAction,
  getOnboardingStatusMeta,
  getOnboardingTimeline,
  renderTemplate,
} from "@/lib/onboarding";
import { useOnboarding } from "@/hooks/use-onboarding";
import type { OnboardingStatus } from "@/types/onboarding";
import { PageHeader } from "@/components/shared/page-header";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OnboardingStatusBadge } from "@/components/onboarding/onboarding-status-badge";
import { OnboardingProgress } from "@/components/onboarding/onboarding-progress";
import { OfferLetterPreview } from "@/components/onboarding/offer-letter-preview";
import { EmailPreview } from "@/components/onboarding/email-preview";

const timelineTone: Record<string, string> = {
  success: "bg-success",
  primary: "bg-primary",
  info: "bg-info",
  warning: "bg-warning",
  danger: "bg-danger",
};

function DetailSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <Skeleton className="h-16 rounded-2xl" />
      <Skeleton className="h-28 rounded-3xl" />
      <Skeleton className="h-48 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-3xl" />
          <Skeleton className="h-56 rounded-3xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-48 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

export function OnboardingDetail({ id }: { id: string }) {
  const {
    onboardings,
    ready,
    sendOffer,
    sendWelcome,
    updateStatus,
    createOfferLink,
    inviteAccount,
  } = useOnboarding();

  const employee = onboardings.find((item) => item.id === id);
  const [actionPending, setActionPending] = useState<string | null>(null);

  const [welcomeSubject, setWelcomeSubject] = useState(
    employee?.welcome.subject ?? "",
  );
  const [welcomeMessage, setWelcomeMessage] = useState(
    employee?.welcome.message ?? "",
  );
  const [letterPreviewOpen, setLetterPreviewOpen] = useState(false);
  const [offerEmailOpen, setOfferEmailOpen] = useState(false);
  const [welcomeEmailOpen, setWelcomeEmailOpen] = useState(false);
  const [detailMeta, setDetailMeta] = useState<{
    stages: OnboardingStageEvaluation;
    events: Array<{
      id: string;
      eventType: string;
      createdAt: string;
      metadata: Record<string, unknown>;
    }>;
  } | null>(null);

  useEffect(() => {
    if (!employee) return;
    setWelcomeSubject(employee.welcome.subject);
    setWelcomeMessage(employee.welcome.message);
  }, [employee]);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      try {
        const res = await fetch(`/api/onboarding/${encodeURIComponent(id)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          stages?: OnboardingStageEvaluation;
          events?: Array<{
            id: string;
            eventType: string;
            createdAt: string;
            metadata: Record<string, unknown>;
          }>;
        };
        if (active && json.stages) {
          setDetailMeta({
            stages: json.stages,
            events: json.events ?? [],
          });
        }
      } catch {
        // Fallback evaluation computed locally below
      }
    }
    void loadHistory();
    return () => {
      active = false;
    };
  }, [id, employee?.updatedAt, employee?.status]);

  const managerName = employee?.managerName || "People Experience";

  const stageEvaluation = useMemo(() => {
    if (detailMeta?.stages) return detailMeta.stages;
    if (!employee) return null;
    return evaluateOnboardingStages({
      fullName: employee.fullName,
      email: employee.personalEmail,
      phone: employee.phone,
      employeeId: employee.employeeId,
      joiningDate: employee.joiningDate,
      employmentType: employee.employmentType,
      role: employee.role,
      department: employee.department,
      designation: employee.designation,
      hasAuthUser: employee.accountInvited,
      onboardingStatus: employee.status,
      offerReady: employee.offer.content.trim().length >= 20,
      completedAt: employee.completedAt,
    });
  }, [detailMeta?.stages, employee]);

  const timeline = useMemo(
    () => (employee ? getOnboardingTimeline(employee) : []),
    [employee],
  );

  if (!ready) return <DetailSkeleton />;

  if (!employee) {
    return (
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          eyebrow="Admin · Onboarding"
          title="Candidate not found"
          description="This onboarding record may have been reset or removed."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/onboarding">
                <ArrowLeft className="size-3.5" />
                Onboarding center
              </Link>
            </Button>
          }
        />
        <EmptyState
          icon={UserRound}
          title="We couldn't find that candidate"
          description="Return to the onboarding center and pick someone from the pipeline."
          action={
            <Button asChild variant="gradient" size="sm">
              <Link href="/admin/onboarding">Back to onboarding</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const meta = getOnboardingStatusMeta(employee.status);
  const advance = getAdvanceAction(employee.status);
  const renderedLetter = renderTemplate(
    employee.offer.content,
    buildTemplateContext(employee),
  );

  const isDraft = employee.status === "DRAFT";
  const isAwaiting = employee.status === "OFFER_SENT";
  const isAccepted = employee.status === "OFFER_ACCEPTED";
  const isActive = employee.status === "ACTIVE";
  const isDeclined = employee.status === "OFFER_DECLINED";
  const welcomeLocked = isDraft || isAwaiting || isDeclined;
  const welcomeCanSend = isAccepted || employee.status === "WELCOME_SENT";
  const welcomeHasSent = Boolean(employee.welcome.sentAt);
  const actionTone =
    isDraft || isAccepted
      ? "gradient"
      : isAwaiting
        ? "info"
        : isActive
          ? "success"
          : isDeclined
            ? "danger"
            : "warning";

  const copyCandidateLink = async () => {
    try {
      const { url } = await createOfferLink(employee.id);
      await navigator.clipboard.writeText(url);
      toast.success("Candidate link copied", { description: url });
    } catch (linkError) {
      toast.error("Could not create the candidate link", {
        description:
          linkError instanceof Error
            ? linkError.message
            : "Please try again.",
      });
    }
  };

  const openCandidatePage = () => {
    const url = employee.token
      ? `${window.location.origin}/onboarding/offer/${employee.token}`
      : `${window.location.origin}/admin/onboarding/${employee.id}/preview`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleSendOffer = async () => {
    setActionPending("offer");
    try {
      const result = await sendOffer(employee.id);
      if (result.email?.status === "sent") {
        toast.success("Offer sent", {
          description: `${employee.fullName} can now review and respond.`,
        });
      } else if (result.email?.status === "failed") {
        toast.warning("Offer saved, email delivery failed", {
          description:
            result.email.error ??
            "Copy the private link and share it directly with the candidate.",
        });
      } else {
        toast.success("Offer ready to share", {
          description:
            result.email?.message ??
            "Copy the private link and share it with the candidate.",
        });
      }
    } catch (offerError) {
      toast.error("Could not send the offer", {
        description:
          offerError instanceof Error
            ? offerError.message
            : "Please try again.",
      });
    } finally {
      setActionPending(null);
    }
  };

  const handleAdvance = async (next: OnboardingStatus) => {
    setActionPending("status");
    try {
      await updateStatus(employee.id, next);
      if (next === "ACTIVE") {
        toast.success(`${employee.fullName} is officially onboarded`, {
          description: "Their Orbit account is active. Time to say welcome.",
        });
        return;
      }
      toast.success("Onboarding advanced", {
        description: getOnboardingStatusMeta(next).description,
      });
    } catch (statusError) {
      toast.error("Could not advance onboarding", {
        description:
          statusError instanceof Error
            ? statusError.message
            : "Please try again.",
      });
    } finally {
      setActionPending(null);
    }
  };

  const handleSendWelcome = async () => {
    if (welcomeSubject.trim().length < 3) {
      toast.error("Add a welcome email subject first.");
      return;
    }
    if (welcomeMessage.trim().length < 20) {
      toast.error("Write a short welcome message first.");
      return;
    }

    setActionPending("welcome");
    try {
      const result = await sendWelcome(employee.id, {
        subject: welcomeSubject,
        message: welcomeMessage,
      });
      if (result.email?.status === "sent") {
        toast.success("Welcome email sent", {
          description: `Day-one details are on their way to ${employee.personalEmail}.`,
        });
      } else if (result.email?.status === "failed") {
        toast.warning("Welcome saved, email delivery failed", {
          description:
            result.email.error ??
            "Check your email provider configuration and try again.",
        });
      } else {
        toast.success("Welcome email saved", {
          description:
            result.email?.message ??
            "The welcome email is ready to be delivered.",
        });
      }
    } catch (welcomeError) {
      toast.error("Could not send the welcome email", {
        description:
          welcomeError instanceof Error
            ? welcomeError.message
            : "Please try again.",
      });
    } finally {
      setActionPending(null);
    }
  };

  const handleInvite = async () => {
    setActionPending("invite");
    try {
      const result = await inviteAccount(employee.id);
      toast.success("Account invitation sent", {
        description:
          result.email?.message ??
          `${employee.personalEmail} can now set up their Orbit account.`,
      });
    } catch (inviteError) {
      toast.error("Could not invite the account", {
        description:
          inviteError instanceof Error
            ? inviteError.message
            : "Please try again.",
      });
    } finally {
      setActionPending(null);
    }
  };

  const handleReopen = async () => {
    setActionPending("reopen");
    try {
      await updateStatus(employee.id, "DRAFT");
      toast("Offer reopened as draft", {
        description: "Review the details and send again when ready.",
      });
    } catch (reopenError) {
      toast.error("Could not reopen the offer", {
        description:
          reopenError instanceof Error
            ? reopenError.message
            : "Please try again.",
      });
    } finally {
      setActionPending(null);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow={`Onboarding · ${employee.employeeId}`}
        title={employee.fullName}
        description={`${employee.designation} · ${employee.department} · Joining ${formatDisplayDate(employee.joiningDate)}`}
        actions={
          <>
            <OnboardingStatusBadge status={employee.status} />
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/onboarding">
                <ArrowLeft className="size-3.5" />
                All candidates
              </Link>
            </Button>
          </>
        }
      />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <EmployeeAvatar name={employee.fullName} size="3xl" ring />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[18px] font-semibold tracking-tight">
                {employee.fullName}
              </h2>
              <OnboardingStatusBadge status={employee.status} size="sm" />
            </div>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {meta.description}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[10.5px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-3 text-muted-foreground/60" />
                {employee.personalEmail}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3 text-muted-foreground/60" />
                {employee.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3 text-muted-foreground/60" />
                {formatDisplayDate(employee.joiningDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="size-3 text-muted-foreground/60" />
                Reports to {managerName}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={copyCandidateLink}
            >
              <Copy className="size-3.5" />
              Copy link
            </Button>
            {!isDraft ? (
              <Button
                variant="gradient"
                size="sm"
                onClick={openCandidatePage}
              >
                <ExternalLink className="size-3.5" />
                Candidate page
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <OnboardingProgress
          status={employee.status}
          accountActivated={employee.accountActivated}
          accountInvited={employee.accountInvited}
          accountStatus={employee.accountStatus}
        />
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:gap-5">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 p-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <FileText className="size-4" />
                </span>
                <div>
                  <h2 className="text-[14px] font-semibold tracking-tight">
                    Offer letter
                  </h2>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    {employee.offer.sentAt
                      ? `Sent ${formatRelativeTime(employee.offer.sentAt)}`
                      : "Saved draft · not sent yet"}
                  </p>
                </div>
              </div>
              <Badge variant="soft" size="sm">
                {employee.offer.templateId} template
              </Badge>
            </div>
            <div className="p-4">
              <div className="line-clamp-6 whitespace-pre-wrap rounded-2xl border border-border/50 bg-secondary/20 p-3 font-serif text-[11px] leading-relaxed text-muted-foreground">
                {renderedLetter}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setLetterPreviewOpen(true)}
                >
                  <ExternalLink className="size-3.5" />
                  Preview full letter
                </Button>
                {isDraft ? (
                  <Button
                    variant="gradient"
                    size="sm"
                    onClick={handleSendOffer}
                  >
                    <Send className="size-3.5" />
                    Send offer
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 p-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-info-soft text-info">
                  <Mail className="size-4" />
                </span>
                <div>
                  <h2 className="text-[14px] font-semibold tracking-tight">
                    Offer email
                  </h2>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    {employee.offer.sentAt
                      ? `Delivered to ${employee.personalEmail}`
                      : `Will be delivered to ${employee.personalEmail}`}
                  </p>
                </div>
              </div>
              <Badge
                variant={employee.offer.sentAt ? "success" : "muted"}
                size="sm"
              >
                {employee.offer.sentAt ? "Delivered" : "Draft"}
              </Badge>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] font-semibold">
                {employee.offer.emailSubject}
              </p>
              <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[10.5px] leading-relaxed text-muted-foreground">
                {employee.offer.emailMessage}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOfferEmailOpen(true)}
                >
                  <ExternalLink className="size-3.5" />
                  Preview email
                </Button>
                {isAwaiting ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSendOffer}
                  >
                    <Send className="size-3.5" />
                    Resend offer
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 p-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning">
                  <Sparkles className="size-4" />
                </span>
                <div>
                  <h2 className="text-[14px] font-semibold tracking-tight">
                    Welcome email
                  </h2>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    {welcomeHasSent
                      ? `Sent ${formatRelativeTime(employee.welcome.sentAt!)}`
                      : "Make day one feel effortless"}
                  </p>
                </div>
              </div>
              <Badge
                variant={
                  welcomeHasSent
                    ? "success"
                    : welcomeLocked
                      ? "muted"
                      : "warning"
                }
                size="sm"
              >
                {welcomeHasSent
                  ? "Sent"
                  : welcomeLocked
                    ? "Locked"
                    : "Ready to send"}
              </Badge>
            </div>
            <div className="p-4">
              {welcomeLocked ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-secondary/20 px-4 py-8 text-center">
                  <span className="grid size-10 place-items-center rounded-2xl bg-muted text-muted-foreground">
                    <Lock className="size-4" />
                  </span>
                  <p className="mt-3 text-[11.5px] font-semibold">
                    {isDeclined
                      ? "This offer was declined"
                      : "Available once the offer is accepted"}
                  </p>
                  <p className="mt-1 max-w-sm text-[10px] leading-relaxed text-muted-foreground">
                    {isDeclined
                      ? "You can start a new onboarding for this role from the onboarding center."
                      : "We'll unlock the welcome email editor the moment the candidate says yes."}
                  </p>
                </div>
              ) : welcomeCanSend ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="welcome-subject"
                      className="text-[11px]"
                    >
                      Subject
                    </Label>
                    <Input
                      id="welcome-subject"
                      value={welcomeSubject}
                      onChange={(event) =>
                        setWelcomeSubject(event.target.value)
                      }
                      className="h-10 text-[12px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="welcome-message"
                      className="text-[11px]"
                    >
                      Message
                    </Label>
                    <Textarea
                      id="welcome-message"
                      value={welcomeMessage}
                      onChange={(event) =>
                        setWelcomeMessage(event.target.value)
                      }
                      className="min-h-[170px] text-[12px] leading-relaxed"
                    />
                    <p className="text-[9.5px] text-muted-foreground">
                      Variables like {"{{first_name}}"} and{" "}
                      {"{{joining_date}}"} are personalized automatically.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setWelcomeEmailOpen(true)}
                    >
                      <ExternalLink className="size-3.5" />
                      Preview email
                    </Button>
                    <Button
                      variant="gradient"
                      size="sm"
                      onClick={handleSendWelcome}
                    >
                      <Send className="size-3.5" />
                      {welcomeHasSent ? "Resend welcome" : "Send welcome email"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <EmailPreview
                    employee={employee}
                    subject={employee.welcome.subject}
                    message={employee.welcome.message}
                    ctaLabel="Explore your Orbit workspace"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setWelcomeEmailOpen(true)}
                  >
                    <ExternalLink className="size-3.5" />
                    View sent email
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card
            className={cn(
              "relative overflow-hidden border-transparent p-4 sm:p-5",
              actionTone === "gradient" &&
                "bg-[linear-gradient(130deg,#312e81,#4f46e5_55%,#7c3aed)] text-white",
              actionTone === "info" &&
                "border-info/20 bg-info-soft/40",
              actionTone === "warning" &&
                "border-warning/25 bg-warning-soft/40",
              actionTone === "success" &&
                "border-success/20 bg-success-soft/30",
              actionTone === "danger" &&
                "border-danger/20 bg-danger-soft/30",
            )}
          >
            {actionTone === "gradient" ? (
              <div className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-white/10 blur-2xl" />
            ) : null}
            <p
              className={cn(
                "text-[9px] font-bold uppercase tracking-[0.16em]",
                actionTone === "gradient"
                  ? "text-white/50"
                  : "text-muted-foreground",
              )}
            >
              Next step
            </p>

            {isDraft ? (
              <>
                <h3 className="relative mt-1.5 text-[16px] font-semibold tracking-tight">
                  Ready when you are
                </h3>
                <p className="relative mt-1 text-[11px] leading-relaxed text-white/65">
                  Send the offer letter and email to start {employee.fullName}
                  &apos;s journey.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="relative mt-3 w-full bg-white text-slate-900 hover:bg-white/90"
                  onClick={handleSendOffer}
                >
                  <Send className="size-3.5" />
                  Send offer now
                </Button>
              </>
            ) : null}

            {isAwaiting ? (
              <>
                <h3 className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                  Awaiting {employee.fullName.split(" ")[0]}&apos;s response
                  <span className="size-1.5 animate-pulse rounded-full bg-info" />
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Offer sent{" "}
                  {employee.offer.sentAt
                    ? formatRelativeTime(employee.offer.sentAt)
                    : "recently"}
                  . Share the private link if they need a nudge.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[10px]"
                    onClick={copyCandidateLink}
                  >
                    <Copy className="size-3" />
                    Copy link
                  </Button>
                  <Button
                    variant="gradient"
                    size="sm"
                    className="text-[10px]"
                    onClick={handleSendOffer}
                  >
                    <Send className="size-3" />
                    Resend
                  </Button>
                </div>
              </>
            ) : null}

            {isAccepted ? (
              <>
                <h3 className="relative mt-1.5 flex items-center gap-2 text-[16px] font-semibold tracking-tight">
                  <PartyPopper className="size-4 text-white/80" />
                  {employee.fullName.split(" ")[0]} said yes!
                </h3>
                <p className="relative mt-1 text-[11px] leading-relaxed text-white/65">
                  Momentum is high. Send the welcome email to make day one feel
                  effortless.
                </p>
                <div className="relative mt-3 grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="bg-white text-slate-900 hover:bg-white/90"
                    onClick={handleSendWelcome}
                  >
                    <Send className="size-3.5" />
                    Send welcome
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    onClick={() => setWelcomeEmailOpen(true)}
                  >
                    Preview
                  </Button>
                </div>
              </>
            ) : null}

            {employee.status === "WELCOME_SENT" &&
            !employee.accountInvited ? (
              <div className="mt-3 rounded-xl border border-border/60 bg-card/60 p-3">
                <p className="text-[10.5px] font-semibold">
                  Invite {employee.fullName.split(" ")[0]} to Orbit
                </p>
                <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted-foreground">
                  Send a secure account invitation so they can set a password
                  and complete their profile.
                </p>
                <Button
                  variant="gradient"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={handleInvite}
                  disabled={actionPending === "invite"}
                >
                  <Mail className="size-3.5" />
                  Send account invite
                </Button>
              </div>
            ) : null}

            {advance ? (
              <>
                <h3 className="mt-1.5 text-[15px] font-semibold tracking-tight">
                  {advance.label}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {advance.description}
                </p>
                <Button
                  variant="gradient"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => handleAdvance(advance.next)}
                >
                  <ArrowRight className="size-3.5" />
                  {advance.label}
                </Button>
              </>
            ) : null}

            {isActive ? (
              <>
                <h3 className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                  <CheckCircle2 className="size-4 text-success" />
                  Fully onboarded
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {employee.fullName} has everything they need for a confident
                  first day.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/team">
                      <UserRound className="size-3" />
                      View team
                    </Link>
                  </Button>
                  <Button asChild variant="gradient" size="sm">
                    <Link href="/admin/onboarding">
                      Onboarding
                      <ArrowRight className="size-3" />
                    </Link>
                  </Button>
                </div>
              </>
            ) : null}

            {isDeclined ? (
              <>
                <h3 className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                  <XCircle className="size-4 text-danger" />
                  Offer declined
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {employee.fullName} declined this offer. You can start fresh
                  for the role whenever you&apos;re ready.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[10px]"
                    onClick={handleReopen}
                    disabled={actionPending === "reopen"}
                  >
                    <RotateCcw className="size-3" />
                    Reopen
                  </Button>
                  <Button asChild variant="gradient" size="sm">
                    <Link href="/admin/onboarding/new">
                      Start new
                      <ArrowRight className="size-3" />
                    </Link>
                  </Button>
                </div>
              </>
            ) : null}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold tracking-tight">
                Candidate link
              </h2>
              <Badge variant="outline-muted" size="sm">
                Private
              </Badge>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Send this link directly to {employee.fullName.split(" ")[0]}. It
              opens their branded offer page.
            </p>
            <div className="mt-2.5 break-all rounded-xl border border-border/60 bg-secondary/40 px-2.5 py-2 font-mono text-[9px] text-muted-foreground">
              {employee.token
                ? `/onboarding/offer/${employee.token}`
                : "Secure link generated on demand"}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-[10px]"
                onClick={copyCandidateLink}
              >
                <Copy className="size-3" />
                Copy link
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-[10px]"
                onClick={openCandidatePage}
              >
                <ExternalLink className="size-3" />
                Open
              </Button>
            </div>
          </Card>

          {stageEvaluation ? (
            <Card className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold tracking-tight">
                  Stage checklist
                </h2>
                <Badge
                  variant={stageEvaluation.isComplete ? "success" : "soft"}
                  size="sm"
                >
                  {stageEvaluation.completedCount}/{stageEvaluation.totalCount} (
                  {stageEvaluation.percentComplete}%)
                </Badge>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${stageEvaluation.percentComplete}%` }}
                />
              </div>
              <ul className="mt-3 space-y-2">
                {stageEvaluation.stages.map((stage) => (
                  <li
                    key={stage.key}
                    className="flex items-start justify-between gap-2 rounded-xl border border-border/50 bg-secondary/20 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold">
                        {stage.label}
                      </p>
                      {!stage.completed && stage.missingFields.length > 0 ? (
                        <p className="mt-0.5 text-[9px] text-warning">
                          Missing: {stage.missingFields.join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <Badge
                      variant={stage.completed ? "success" : "outline-muted"}
                      size="sm"
                    >
                      {stage.completed ? "Done" : "Pending"}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold tracking-tight">
                Journey timeline
              </h2>
              <Badge variant="soft" size="sm">
                <Clock3 className="size-3" />
                {detailMeta?.events.length
                  ? `${detailMeta.events.length} logged`
                  : `${timeline.filter((item) => item.at).length} events`}
              </Badge>
            </div>
            <ol className="mt-3 space-y-3">
              {timeline.map((item, index) => (
                <li key={item.label} className="flex gap-2.5">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "mt-1 size-2 shrink-0 rounded-full",
                        item.at
                          ? timelineTone[item.tone]
                          : "bg-border",
                      )}
                    />
                    {index < timeline.length - 1 ? (
                      <span className="my-1 w-px flex-1 bg-border/70" />
                    ) : null}
                  </div>
                  <div className="min-w-0 pb-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p
                        className={cn(
                          "text-[10.5px] font-semibold",
                          !item.at && "text-muted-foreground",
                        )}
                      >
                        {item.label}
                      </p>
                      {!item.at ? (
                        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-wider text-muted-foreground">
                          Pending
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                    {item.at ? (
                      <p className="mt-0.5 text-[8.5px] font-medium text-muted-foreground/60">
                        {formatShortDate(item.at)}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
            {detailMeta && detailMeta.events.length > 0 ? (
              <div className="mt-4 border-t border-border/60 pt-3">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Audit history
                </p>
                <ul className="mt-2 space-y-1.5">
                  {detailMeta.events.slice(0, 8).map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-2 text-[9.5px]"
                    >
                      <span className="truncate font-medium text-foreground">
                        {ev.eventType.replaceAll(".", " · ").replaceAll("_", " ")}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatRelativeTime(ev.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Card>
        </aside>
      </div>

      <Dialog open={letterPreviewOpen} onOpenChange={setLetterPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Offer letter</DialogTitle>
            <DialogDescription>
              The letter attached to {employee.fullName}&apos;s offer.
            </DialogDescription>
          </DialogHeader>
          <OfferLetterPreview employee={employee} />
        </DialogContent>
      </Dialog>

      <Dialog open={offerEmailOpen} onOpenChange={setOfferEmailOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Offer email</DialogTitle>
            <DialogDescription>
              Delivered to {employee.personalEmail}.
            </DialogDescription>
          </DialogHeader>
          <EmailPreview
            employee={employee}
            subject={employee.offer.emailSubject}
            message={employee.offer.emailMessage}
            ctaLabel="Review & accept your offer"
            attachmentLabel="Offer-Letter.pdf"
          />
        </DialogContent>
      </Dialog>

      <Dialog open={welcomeEmailOpen} onOpenChange={setWelcomeEmailOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Welcome email</DialogTitle>
            <DialogDescription>
              {welcomeHasSent
                ? `Sent to ${employee.personalEmail}.`
                : `Ready for ${employee.personalEmail}.`}
            </DialogDescription>
          </DialogHeader>
          <EmailPreview
            employee={employee}
            subject={welcomeSubject || employee.welcome.subject}
            message={welcomeMessage || employee.welcome.message}
            ctaLabel="Explore your Orbit workspace"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
