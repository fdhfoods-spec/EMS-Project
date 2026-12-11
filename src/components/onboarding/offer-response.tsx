"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  HeartHandshake,
  Lock,
  Mail,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { companyProfile } from "@/lib/mock-data/onboarding";
import {
  employmentTypeLabels,
  formatDisplayDate,
  getResponseDeadline,
} from "@/lib/onboarding";
import { useOnboarding } from "@/hooks/use-onboarding";
import type { OnboardingMode, PublicOfferEmployee } from "@/types/onboarding";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LogoMark } from "@/components/shared/logo";
import { OfferLetterPreview } from "@/components/onboarding/offer-letter-preview";

const confettiColors = [
  "#4f46e5",
  "#8b5cf6",
  "#06b6d4",
  "#22c55e",
  "#f59e0b",
  "#ec4899",
];

function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[100] overflow-hidden">
      {Array.from({ length: 28 }).map((_, index) => (
        <motion.span
          key={index}
          initial={{ y: -30, opacity: 0, rotate: 0 }}
          animate={{
            y: "105vh",
            x: [0, (index % 2 === 0 ? 1 : -1) * 24, 0],
            opacity: [0, 1, 1, 0],
            rotate: (index * 47) % 360,
          }}
          transition={{
            duration: 2.2 + (index % 5) * 0.16,
            delay: (index % 9) * 0.05,
            ease: "easeIn",
          }}
          style={{
            left: `${(index * 37) % 100}%`,
            width: 5 + (index % 4) * 2,
            height: 8 + (index % 3) * 2,
            backgroundColor: confettiColors[index % confettiColors.length],
          }}
          className="absolute top-0 rounded-sm"
        />
      ))}
    </div>
  );
}

function CandidateHeader() {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <LogoMark className="size-9" />
        <div className="leading-tight">
          <p className="text-[13px] font-bold tracking-tight">
            {companyProfile.name}
          </p>
          <p className="text-[7.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {companyProfile.tagline}
          </p>
        </div>
      </div>
      <Badge variant="outline-muted" size="sm">
        <ShieldCheck className="size-3" />
        Private offer
      </Badge>
    </header>
  );
}

function CandidateFooter() {
  return (
    <footer className="mt-8 flex flex-col items-center gap-1 border-t border-border/50 pt-5 text-center text-[9px] text-muted-foreground">
      <p>
        {companyProfile.legalName} · {companyProfile.address}
      </p>
      <p>
        Questions? Write to{" "}
        <a
          className="font-medium text-primary hover:underline"
          href={`mailto:${companyProfile.email}`}
        >
          {companyProfile.email}
        </a>
      </p>
    </footer>
  );
}

function CandidateShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative pb-24 lg:pb-0">
      <CandidateHeader />
      <div className="mt-6 sm:mt-8">{children}</div>
      <CandidateFooter />
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Briefcase;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/50 bg-secondary/20 p-2.5">
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground shadow-sm">
        <Icon className="size-3" />
      </span>
      <div className="min-w-0">
        <p className="text-[8.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 truncate text-[10.5px] font-semibold">{value}</p>
      </div>
    </div>
  );
}

export function OfferResponse({
  token,
  mode = "demo",
  initialEmployee,
  preview = false,
}: {
  token: string;
  mode?: OnboardingMode;
  initialEmployee?: PublicOfferEmployee | null;
  preview?: boolean;
}) {
  const { onboardings, ready, acceptOffer, declineOffer } = useOnboarding();
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [liveEmployee, setLiveEmployee] = useState<PublicOfferEmployee | null>(
    initialEmployee ?? null,
  );

  const employee =
    mode === "supabase"
      ? liveEmployee
      : onboardings.find((item) => item.token === token);

  if (mode === "demo" && !ready) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 py-10">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    );
  }

  if (!employee) {
    return (
      <CandidateShell>
        <Card className="mx-auto max-w-lg p-6 text-center sm:p-8">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-muted-foreground">
            <Lock className="size-6" />
          </span>
          <h1 className="mt-4 text-[22px] font-bold tracking-tight">
            This link isn&apos;t active
          </h1>
          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            The offer link may have expired or already been used. If you were
            expecting an offer, reach out to our People Experience team and
            we&apos;ll sort it out.
          </p>
          <Button asChild variant="gradient" size="sm" className="mt-5">
            <a href={`mailto:${companyProfile.email}`}>
              <Mail className="size-3.5" />
              Contact People Experience
            </a>
          </Button>
        </Card>
      </CandidateShell>
    );
  }

  const firstName = employee.fullName.split(" ")[0];
  const deadline = formatDisplayDate(getResponseDeadline(employee));
  const managerName = employee.managerName ?? companyProfile.hiringManager;

  const handleAccept = async () => {
    setActionPending(true);
    try {
      const updated = await acceptOffer(token);
      if (mode === "supabase") setLiveEmployee(updated);
      setAcceptOpen(false);
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 3200);
      toast.success("Offer accepted", {
        description: "Welcome aboard. Check your inbox for next steps.",
      });
    } catch (error) {
      toast.error("Could not accept the offer", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setActionPending(false);
    }
  };

  const handleDecline = async () => {
    setActionPending(true);
    try {
      const updated = await declineOffer(token);
      if (mode === "supabase") setLiveEmployee(updated);
      setDeclineOpen(false);
      toast("Response recorded", {
        description:
          "Thank you for letting us know. We wish you the very best.",
      });
    } catch (error) {
      toast.error("Could not record your response", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setActionPending(false);
    }
  };

  if (employee.status === "DRAFT") {
    return (
      <CandidateShell>
        <Card className="mx-auto max-w-lg p-6 text-center sm:p-8">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-info-soft text-info">
            <Sparkles className="size-6" />
          </span>
          <Badge variant="info" size="sm" className="mt-4">
            In preparation
          </Badge>
          <h1 className="mt-2 text-[22px] font-bold tracking-tight">
            Your offer is almost ready
          </h1>
          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            Hi {firstName}, the team is putting the finishing touches on your
            offer. You&apos;ll receive an email the moment it&apos;s ready to
            review.
          </p>
        </Card>
      </CandidateShell>
    );
  }

  if (employee.status === "OFFER_DECLINED") {
    return (
      <CandidateShell>
        <Card className="mx-auto max-w-lg p-6 text-center sm:p-8">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-danger-soft text-danger">
            <HeartHandshake className="size-6" />
          </span>
          <h1 className="mt-4 text-[22px] font-bold tracking-tight">
            We&apos;ll miss you, {firstName}
          </h1>
          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            Your response has been recorded. Thank you for taking the time to
            consider us. If anything changes — or you just want to talk — our
            door is open.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-5">
            <a href={`mailto:${companyProfile.email}`}>
              <Mail className="size-3.5" />
              Talk to People Experience
            </a>
          </Button>
        </Card>
      </CandidateShell>
    );
  }

  if (
    employee.status === "OFFER_ACCEPTED" ||
    employee.status === "WELCOME_SENT" ||
    employee.status === "ACCOUNT_PENDING" ||
    employee.status === "PROFILE_SETUP" ||
    employee.status === "DIGITAL_ID_READY" ||
    employee.status === "ACTIVE"
  ) {
    return (
      <CandidateShell>
        {celebrate ? <Confetti /> : null}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="mx-auto max-w-2xl"
        >
          <Card className="overflow-hidden p-0">
            <div className="relative overflow-hidden bg-[linear-gradient(130deg,#1e1b4b,#312e81_50%,#0e7490)] p-6 text-center text-white sm:p-8">
              <div className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-white/10 blur-3xl" />
              <motion.span
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.12, type: "spring", stiffness: 220 }}
                className="relative mx-auto grid size-16 place-items-center rounded-full bg-white/15 ring-1 ring-white/20"
              >
                <Check className="size-8" />
              </motion.span>
              <p className="relative mt-4 text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">
                Offer accepted
              </p>
              <h1 className="relative mt-1 text-[25px] font-bold tracking-tight sm:text-[30px]">
                Welcome to {companyProfile.name}, {firstName}!
              </h1>
              <p className="relative mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-white/65">
                We&apos;re thrilled you said yes. Your response is in, and the
                team is already getting your first day ready.
              </p>
            </div>

            <div className="p-5 sm:p-6">
              <div className="grid gap-2 sm:grid-cols-2">
                <DetailRow
                  icon={Briefcase}
                  label="Your role"
                  value={employee.designation}
                />
                <DetailRow
                  icon={Building2}
                  label="Team"
                  value={employee.department}
                />
                <DetailRow
                  icon={CalendarDays}
                  label="Start date"
                  value={formatDisplayDate(employee.joiningDate)}
                />
                <DetailRow
                  icon={UserRound}
                  label="Reporting to"
                  value={managerName}
                />
              </div>

              <div className="mt-4 rounded-2xl border border-success/20 bg-success-soft/25 p-3.5">
                <p className="flex items-center gap-2 text-[11px] font-semibold">
                  <CheckCircle2 className="size-3.5 text-success" />
                  What happens next
                </p>
                <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
                  <li className="flex gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-success" />
                    {employee.welcome.sentAt
                      ? "Your welcome email with day-one details has landed in your inbox."
                      : "A welcome email with day-one details is on its way to your inbox."}
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-success" />
                    Your Orbit account and digital employee ID will be
                    provisioned before you start.
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-success" />
                    Your manager and buddy will reach out to say hello.
                  </li>
                </ul>
              </div>

              <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-secondary/40 p-3">
                <PartyPopper className="size-4 shrink-0 text-primary" />
                <p className="text-[10px] leading-relaxed text-muted-foreground">
                  Keep an eye on your inbox. We can&apos;t wait to see what you
                  build with us.
                </p>
              </div>

            </div>
          </Card>
        </motion.div>
      </CandidateShell>
    );
  }

  return (
    <CandidateShell>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-5">
        <div className="space-y-4">
          <Card className="relative overflow-hidden border-transparent bg-[linear-gradient(130deg,#1e1b4b,#312e81_52%,#0e7490)] p-5 text-white sm:p-7">
            <div className="pointer-events-none absolute -right-12 -top-16 size-48 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-1/3 size-40 rounded-full bg-cyan-300/10 blur-3xl" />
            <Badge
              variant="outline"
              size="sm"
              className="relative border-white/20 bg-white/10 text-white"
            >
              <Sparkles className="size-3" />
              Offer ready for you
            </Badge>
            <h1 className="relative mt-3 text-[26px] font-bold leading-tight tracking-tight sm:text-[32px]">
              Hi {firstName}, we&apos;d love you to join us.
            </h1>
            <p className="relative mt-2 max-w-lg text-[12px] leading-relaxed text-white/65">
              After getting to know you, {companyProfile.hiringManager} and the
              team are excited to offer you the role of{" "}
              <span className="font-semibold text-white">
                {employee.designation}
              </span>{" "}
              in {employee.department}.
            </p>
            <div className="relative mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-medium text-white/80 ring-1 ring-white/10">
                <CalendarDays className="size-3" />
                Starts {formatDisplayDate(employee.joiningDate)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-medium text-white/80 ring-1 ring-white/10">
                <Briefcase className="size-3" />
                {employmentTypeLabels[employee.employmentType]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-medium text-white/80 ring-1 ring-white/10">
                <ShieldCheck className="size-3" />
                {companyProfile.legalName}
              </span>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Your offer at a glance
              </h2>
              <Badge variant="info" size="sm">
                <Clock3 className="size-3" />
                Respond by {deadline}
              </Badge>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <DetailRow
                icon={Briefcase}
                label="Role"
                value={employee.designation}
              />
              <DetailRow
                icon={Building2}
                label="Department"
                value={employee.department}
              />
              <DetailRow
                icon={CalendarDays}
                label="Start date"
                value={formatDisplayDate(employee.joiningDate)}
              />
              <DetailRow
                icon={UserRound}
                label="Reporting manager"
                value={managerName}
              />
              <DetailRow
                icon={Clock3}
                label="Response deadline"
                value={deadline}
              />
            </div>
            <p className="mt-3 text-[9.5px] leading-relaxed text-muted-foreground">
              The full offer letter below contains the complete terms. Take your
              time — we&apos;d love an answer by{" "}
              <span className="font-medium text-foreground">{deadline}</span>.
            </p>
          </Card>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Your offer letter
              </h2>
              <Badge variant="soft" size="sm">
                <FileText className="size-3" />
                Full document
              </Badge>
            </div>
            <OfferLetterPreview employee={employee} />
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          {preview ? (
            <Card className="hidden border-info/25 bg-info-soft/25 p-4 lg:block">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Admin preview
              </h2>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                This is exactly what the candidate sees. Response actions are
                disabled here. Copy the private link to share it with them.
              </p>
            </Card>
          ) : (
            <Card className="hidden p-4 lg:block">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Make it official
              </h2>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                Review the details and let us know. Accepting takes one click; declining is just as easy.
              </p>
              <div className="mt-3 space-y-2">
                <Button
                  variant="success"
                  size="lg"
                  className="w-full"
                  onClick={() => setAcceptOpen(true)}
                >
                  <Check className="size-4" />
                  Accept offer
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() => setDeclineOpen(true)}
                >
                  <X className="size-4" />
                  Decline offer
                </Button>
              </div>
              <p className="mt-2.5 text-center text-[9px] text-muted-foreground">
                Please respond by {deadline}
              </p>
            </Card>
          )}

          <Card className="p-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                <Mail className="size-4" />
              </span>
              <div>
                <h2 className="text-[12.5px] font-semibold">
                  Questions? We&apos;re here.
                </h2>
                <p className="text-[9.5px] text-muted-foreground">
                  {companyProfile.hiringManager} ·{" "}
                  {companyProfile.hiringManagerRole}
                </p>
              </div>
            </div>
            <p className="mt-2.5 text-[10px] leading-relaxed text-muted-foreground">
              Curious about the team, the role, or the first week? Reach out
              anytime — no question is too small.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-2.5 w-full">
              <a href={`mailto:${companyProfile.email}`}>
                <Mail className="size-3.5" />
                Email People Experience
              </a>
            </Button>
          </Card>

          <div className="flex items-start gap-2 rounded-xl border border-border/50 bg-card/40 p-3">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
            <p className="text-[9px] leading-relaxed text-muted-foreground">
              This offer is private and secure. Only you can access this page
              with your personal link.
            </p>
          </div>
        </aside>
      </div>

      {!preview ? (
        <>
          <div className="fixed inset-x-3 bottom-3 z-30 flex gap-2 rounded-2xl border border-border/70 bg-card/90 p-2 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.4)] backdrop-blur lg:hidden">
            <Button
          variant="outline"
          className="flex-1"
          onClick={() => setDeclineOpen(true)}
        >
          <X className="size-4" />
          Decline
        </Button>
        <Button
          variant="success"
          className="flex-[1.4]"
          onClick={() => setAcceptOpen(true)}
        >
          <Check className="size-4" />
          Accept offer
        </Button>
      </div>

      <Dialog open={acceptOpen} onOpenChange={setAcceptOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Accept your offer?</DialogTitle>
            <DialogDescription>
              You&apos;re accepting the {employee.designation} role at{" "}
              {companyProfile.name}, starting{" "}
              {formatDisplayDate(employee.joiningDate)}.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl bg-secondary/40 p-3 text-[10.5px] leading-relaxed text-muted-foreground">
            Once accepted, the team will send your welcome email with day-one
            details and begin setting up your Orbit account.
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAcceptOpen(false)}
            >
              Not yet
            </Button>
            <Button
              variant="success"
              size="sm"
              onClick={handleAccept}
              disabled={actionPending}
            >
              <Check className="size-3.5" />
              Yes, accept offer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Decline this offer?</DialogTitle>
            <DialogDescription>
              We&apos;ll let {companyProfile.hiringManager} and the team know.
              You can always reach out if you change your mind.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeclineOpen(false)}
            >
              Keep reviewing
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDecline}
              disabled={actionPending}
            >
              <X className="size-3.5" />
              Decline offer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </>
      ) : null}
    </CandidateShell>
  );
}
