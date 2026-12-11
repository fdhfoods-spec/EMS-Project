"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  FileText,
  Loader2,
  Mail,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { cn, daysFromNow, formatRelativeTime } from "@/lib/utils";
import {
  defaultOfferEmail,
  defaultWelcomeEmail,
  offerTemplates,
} from "@/lib/mock-data/onboarding";
import {
  buildTemplateContext,
  employeeRoleLabels,
  employmentTypeLabels,
  formatDisplayDate,
  renderTemplate,
  toDateInputValue,
} from "@/lib/onboarding";
import { useOnboarding } from "@/hooks/use-onboarding";
import type { Department, EmployeeRole } from "@/types";
import type {
  EmploymentType,
  OnboardingDraftInput,
  OnboardingEmployee,
} from "@/types/onboarding";
import { PageHeader } from "@/components/shared/page-header";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OfferLetterEditor } from "@/components/onboarding/offer-letter-editor";
import { OfferLetterPreview } from "@/components/onboarding/offer-letter-preview";
import { EmailPreview } from "@/components/onboarding/email-preview";
import { OnboardingStatusBadge } from "@/components/onboarding/onboarding-status-badge";

type WizardForm = OnboardingDraftInput;
type FormErrors = Partial<Record<keyof WizardForm, string>>;

const wizardSteps = [
  {
    label: "Personal",
    description: "Who is joining",
    icon: UserRound,
    title: "Personal details",
    subtitle: "Start with the basics. This is how your new teammate will appear in Orbit.",
  },
  {
    label: "Employment",
    description: "Role and start date",
    icon: Briefcase,
    title: "Employment details",
    subtitle: "Set the role, reporting line, and the day they officially join.",
  },
  {
    label: "Offer",
    description: "Craft the moment",
    icon: FileText,
    title: "Offer letter & email",
    subtitle: "Pick a tone, personalize the letter, and preview exactly what lands in their inbox.",
  },
  {
    label: "Review",
    description: "Final check",
    icon: Send,
    title: "Review & send",
    subtitle: "One last look before the offer heads out the door.",
  },
];

function createInitialForm(
  employeeId: string,
  managerId = "",
  managerName = "",
): WizardForm {
  return {
    fullName: "",
    personalEmail: "",
    phone: "",
    department: "Engineering",
    designation: "",
    joiningDate: toDateInputValue(daysFromNow(14)),
    employeeId,
    role: "employee",
    employmentType: "full-time",
    managerId,
    managerName,
    offerTemplateId: "classic",
    offerLetterContent: offerTemplates[0].content,
    offerEmailSubject: defaultOfferEmail.subject,
    offerEmailMessage: defaultOfferEmail.message,
    welcomeEmailSubject: defaultWelcomeEmail.subject,
    welcomeEmailMessage: defaultWelcomeEmail.message,
  };
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[11px]">
        {label}
      </Label>
      {children}
      {error ? (
        <p className="text-[9.5px] font-medium text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[9.5px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function SelectField({
  id,
  value,
  onChange,
  invalid,
  children,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "flex h-10 w-full appearance-none rounded-xl border border-input bg-card/60 px-3.5 pr-9 text-[12px] text-foreground shadow-sm transition-colors hover:border-border focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10",
          invalid && "border-danger/60",
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 truncate text-[11px] font-medium">{value}</p>
    </div>
  );
}

export function OnboardingForm() {
  const router = useRouter();
  const {
    ready,
    nextEmployeeId,
    departments,
    managers,
    saveDraft,
    sendOffer,
  } = useOnboarding();

  const [form, setForm] = useState<WizardForm>(() =>
    createInitialForm(
      nextEmployeeId,
      managers[0]?.id ?? "",
      managers[0]?.name ?? "",
    ),
  );
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [errors, setErrors] = useState<FormErrors>({});
  const [draftId, setDraftId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [letterPreviewOpen, setLetterPreviewOpen] = useState(false);
  const [emailPreviewOpen, setEmailPreviewOpen] = useState(false);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = useRef<Promise<void> | null>(null);
  const draftIdRef = useRef<string | null>(null);
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!ready || draftId) return;
    setForm((previous) =>
      previous.employeeId === nextEmployeeId
        ? previous
        : { ...previous, employeeId: nextEmployeeId },
    );
  }, [ready, nextEmployeeId, draftId]);

  useEffect(() => {
    if (managers.length === 0) return;
    setForm((previous) => {
      const current = managers.find(
        (manager) => manager.id === previous.managerId,
      );
      if (current) {
        return previous.managerName === current.name
          ? previous
          : { ...previous, managerName: current.name };
      }
      return {
        ...previous,
        managerId: managers[0].id,
        managerName: managers[0].name,
      };
    });
  }, [managers]);

  useEffect(() => {
    if (!ready || submittedRef.current) return;

    const hasData =
      Boolean(draftId) ||
      form.fullName.trim().length > 0 ||
      form.personalEmail.trim().length > 0 ||
      form.designation.trim().length > 0;

    if (!hasData) return;

    autosaveTimerRef.current = setTimeout(() => {
      const runAutosave = async () => {
        setSaving(true);
        try {
          const saved = await saveDraft(
            form,
            draftIdRef.current ?? undefined,
          );
          draftIdRef.current = saved.id;
          setDraftId(saved.id);
          setLastSavedAt(new Date());
        } catch (saveError) {
          toast.error("Draft could not be saved", {
            description:
              saveError instanceof Error
                ? saveError.message
                : "Please check your connection and try again.",
          });
        } finally {
          setSaving(false);
          saveInFlightRef.current = null;
        }
      };

      saveInFlightRef.current = runAutosave();
    }, 900);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [form, ready, draftId, saveDraft]);

  const manager = useMemo(
    () => managers.find((employee) => employee.id === form.managerId),
    [form.managerId, managers],
  );

  const template = useMemo(
    () => offerTemplates.find((item) => item.id === form.offerTemplateId),
    [form.offerTemplateId],
  );

  const previewEmployee = useMemo<OnboardingEmployee>(() => {
    const now = new Date().toISOString();
    return {
      id: draftId ?? "preview",
      token: "preview",
      fullName: form.fullName.trim() || "Your new teammate",
      personalEmail: form.personalEmail.trim() || "candidate@email.com",
      phone: form.phone.trim(),
      department: form.department,
      designation: form.designation.trim() || "New role",
      joiningDate: form.joiningDate,
      employeeId: form.employeeId || nextEmployeeId,
      role: form.role,
      employmentType: form.employmentType,
      managerId: form.managerId,
      managerName: manager?.name ?? form.managerName,
      status: "DRAFT",
      offer: {
        templateId: form.offerTemplateId,
        content: form.offerLetterContent,
        emailSubject: form.offerEmailSubject,
        emailMessage: form.offerEmailMessage,
        sentAt: null,
      },
      welcome: {
        subject: form.welcomeEmailSubject,
        message: form.welcomeEmailMessage,
        sentAt: null,
      },
      createdAt: now,
      updatedAt: now,
      acceptedAt: null,
      declinedAt: null,
      completedAt: null,
    };
  }, [draftId, form, manager?.name, nextEmployeeId]);

  const renderedLetter = renderTemplate(
    form.offerLetterContent,
    buildTemplateContext(previewEmployee),
  );

  function update<K extends keyof WizardForm>(key: K, value: WizardForm[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function collectErrors(maxStep: number): FormErrors {
    const next: FormErrors = {};

    if (maxStep >= 0) {
      if (form.fullName.trim().length < 2) {
        next.fullName = "Please enter the candidate's full name.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.personalEmail.trim())) {
        next.personalEmail = "Enter a valid personal email address.";
      }
      if (form.phone.replace(/\D/g, "").length < 7) {
        next.phone = "Enter a reachable phone number.";
      }
    }

    if (maxStep >= 1) {
      if (form.designation.trim().length < 2) {
        next.designation = "Add the job title.";
      }
      if (!form.joiningDate) {
        next.joiningDate = "Pick a joining date.";
      }
      if (!form.employeeId) {
        next.employeeId = "Employee ID is required.";
      }
    }

    if (maxStep >= 2) {
      if (form.offerLetterContent.trim().length < 80) {
        next.offerLetterContent = "Write a short offer letter before sending.";
      }
      if (form.offerEmailSubject.trim().length < 3) {
        next.offerEmailSubject = "Add an email subject.";
      }
      if (form.offerEmailMessage.trim().length < 20) {
        next.offerEmailMessage = "Write a short email message.";
      }
    }

    return next;
  }

  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  const goToStep = (index: number) => {
    setDirection(index > step ? 1 : -1);
    setStep(index);
    scrollTop();
  };

  const handleNext = () => {
    const nextErrors = collectErrors(step);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("A few details need attention", {
        description: "Check the highlighted fields before continuing.",
      });
      return;
    }
    setErrors({});
    goToStep(Math.min(wizardSteps.length - 1, step + 1));
  };

  const handleSendOffer = async () => {
    const nextErrors = collectErrors(2);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstStep =
        nextErrors.fullName ||
        nextErrors.personalEmail ||
        nextErrors.phone
          ? 0
          : nextErrors.designation ||
              nextErrors.joiningDate ||
              nextErrors.employeeId
            ? 1
            : 2;
      setDirection(-1);
      setStep(firstStep);
      scrollTop();
      toast.error("Almost there", {
        description: "Complete the highlighted fields to send the offer.",
      });
      return;
    }

    submittedRef.current = true;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setErrors({});
    setIsSubmitting(true);

    try {
      if (saveInFlightRef.current) await saveInFlightRef.current;

      const saved = await saveDraft(
        form,
        draftIdRef.current ?? draftId ?? undefined,
      );
      draftIdRef.current = saved.id;
      setDraftId(saved.id);
      const result = await sendOffer(saved.id);

      if (result.email?.status === "sent") {
        toast.success(`Offer sent to ${saved.fullName}`, {
          description: "We'll track their response in the onboarding center.",
        });
      } else if (result.email?.status === "failed") {
        toast.warning("Offer saved, email delivery failed", {
          description:
            result.email.error ??
            "Copy the private link from the candidate page and share it directly.",
        });
      } else {
        toast.success("Offer ready to share", {
          description:
            result.email?.message ??
            "Copy the private link from the candidate page and share it with the candidate.",
        });
      }

      router.push(`/admin/onboarding/${saved.id}`);
    } catch (submitError) {
      submittedRef.current = false;
      toast.error("Could not send the offer", {
        description:
          submitError instanceof Error
            ? submitError.message
            : "Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStep = wizardSteps[step];

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin · Onboarding"
        title="Onboard a new teammate"
        description="Build a branded offer, preview every touchpoint, and send a first day they'll remember."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/onboarding">
              <ArrowLeft className="size-3.5" />
              Onboarding center
            </Link>
          </Button>
        }
      />

      <Card className="p-0">
        <div className="border-b border-border/60 p-4 sm:p-5">
          <div className="relative">
            <div className="absolute left-[12.5%] right-[12.5%] top-4 h-px bg-border" />
            <div
              className="absolute left-[12.5%] top-4 h-px bg-primary transition-all duration-300"
              style={{ width: `${(step / (wizardSteps.length - 1)) * 75}%` }}
            />
            <div className="relative grid grid-cols-4">
              {wizardSteps.map((item, index) => {
                const Icon = item.icon;
                const complete = index < step;
                const active = index === step;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (index < step) goToStep(index);
                    }}
                    disabled={index >= step}
                    aria-current={active ? "step" : undefined}
                    className="flex flex-col items-center gap-1.5 disabled:cursor-default"
                  >
                    <span
                      className={cn(
                        "grid size-8 place-items-center rounded-full border-2 bg-card text-[10px] font-bold transition-all",
                        complete && "border-primary bg-primary text-white",
                        active &&
                          "border-primary text-primary ring-4 ring-primary/10",
                        !complete &&
                          !active &&
                          "border-border text-muted-foreground",
                      )}
                    >
                      {complete ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Icon className="size-3.5" />
                      )}
                    </span>
                    <span
                      className={cn(
                        "text-[9px] font-semibold uppercase tracking-[0.06em] sm:text-[9.5px]",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 px-4 py-3 sm:px-5">
          <div>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Step {step + 1} of {wizardSteps.length} · {currentStep.description}
            </p>
            <h2 className="mt-0.5 text-[15px] font-semibold tracking-tight">
              {currentStep.title}
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {currentStep.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[9.5px] font-medium text-muted-foreground">
            {saving ? (
              <>
                <Loader2 className="size-3 animate-spin" />
                Saving draft…
              </>
            ) : lastSavedAt ? (
              <>
                <CheckCircle2 className="size-3 text-success" />
                Draft saved {formatRelativeTime(lastSavedAt.toISOString())}
              </>
            ) : (
              <>
                <Clock3 className="size-3" />
                Autosave on
              </>
            )}
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (step === wizardSteps.length - 1) {
              void handleSendOffer();
            } else {
              handleNext();
            }
          }}
        >
          <div className="p-4 sm:p-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={{ opacity: 0, x: direction * 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -28 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                {step === 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-secondary/30 p-3">
                      <EmployeeAvatar
                        name={form.fullName || "New Teammate"}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold">
                          {form.fullName || "New teammate"}
                        </p>
                        <p className="truncate text-[10.5px] text-muted-foreground">
                          {form.designation || "Role not set yet"} ·{" "}
                          {form.department}
                        </p>
                      </div>
                      <Badge variant="soft" size="sm">
                        Draft
                      </Badge>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field
                        label="Full name"
                        htmlFor="fullName"
                        error={errors.fullName}
                        className="sm:col-span-2"
                      >
                        <Input
                          id="fullName"
                          value={form.fullName}
                          onChange={(event) =>
                            update("fullName", event.target.value)
                          }
                          placeholder="e.g. Riya Kapoor"
                          className="h-10 text-[12px]"
                          autoFocus
                        />
                      </Field>
                      <Field
                        label="Personal email"
                        htmlFor="personalEmail"
                        error={errors.personalEmail}
                        hint="The offer and welcome email will be delivered here."
                      >
                        <Input
                          id="personalEmail"
                          type="email"
                          value={form.personalEmail}
                          onChange={(event) =>
                            update("personalEmail", event.target.value)
                          }
                          placeholder="riya@email.com"
                          className="h-10 text-[12px]"
                        />
                      </Field>
                      <Field
                        label="Phone number"
                        htmlFor="phone"
                        error={errors.phone}
                      >
                        <Input
                          id="phone"
                          value={form.phone}
                          onChange={(event) =>
                            update("phone", event.target.value)
                          }
                          placeholder="+91 98765 43210"
                          className="h-10 text-[12px]"
                        />
                      </Field>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-2xl border border-primary/15 bg-primary-soft/30 p-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                        <Sparkles className="size-3.5" />
                      </span>
                      <p className="text-[10px] leading-relaxed text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          First impressions start here.
                        </span>{" "}
                        The candidate receives a private, branded offer page with
                        your letter, role details, and a one-click response.
                      </p>
                    </div>
                  </div>
                ) : null}

                {step === 1 ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Job title"
                      htmlFor="designation"
                      error={errors.designation}
                    >
                      <Input
                        id="designation"
                        value={form.designation}
                        onChange={(event) =>
                          update("designation", event.target.value)
                        }
                        placeholder="e.g. Product Designer"
                        className="h-10 text-[12px]"
                      />
                    </Field>
                    <Field label="Department" htmlFor="department">
                      <SelectField
                        id="department"
                        value={form.department}
                        onChange={(value) =>
                          update("department", value as Department)
                        }
                      >
                        {departments.map((department) => (
                          <option key={department} value={department}>
                            {department}
                          </option>
                        ))}
                      </SelectField>
                    </Field>
                    <Field label="Employment type" htmlFor="employmentType">
                      <SelectField
                        id="employmentType"
                        value={form.employmentType}
                        onChange={(value) =>
                          update("employmentType", value as EmploymentType)
                        }
                      >
                        {(
                          Object.entries(employmentTypeLabels) as Array<
                            [EmploymentType, string]
                          >
                        ).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </SelectField>
                    </Field>
                    <Field label="System role" htmlFor="role">
                      <SelectField
                        id="role"
                        value={form.role}
                        onChange={(value) =>
                          update("role", value as EmployeeRole)
                        }
                      >
                        {(
                          Object.entries(employeeRoleLabels) as Array<
                            [EmployeeRole, string]
                          >
                        ).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </SelectField>
                    </Field>
                    <Field
                      label="Reporting manager"
                      htmlFor="managerId"
                      hint={
                        manager
                          ? `${manager.name} · ${manager.designation}`
                          : undefined
                      }
                    >
                      <SelectField
                        id="managerId"
                        value={form.managerId}
                        onChange={(value) => {
                          const selected = managers.find(
                            (managerOption) => managerOption.id === value,
                          );
                          setForm((previous) => ({
                            ...previous,
                            managerId: value,
                            managerName: selected?.name ?? "",
                          }));
                        }}
                      >
                        <option value="">Unassigned</option>
                        {managers.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name} · {employee.designation}
                          </option>
                        ))}
                      </SelectField>
                    </Field>
                    <Field
                      label="Joining date"
                      htmlFor="joiningDate"
                      error={errors.joiningDate}
                    >
                      <Input
                        id="joiningDate"
                        type="date"
                        value={form.joiningDate}
                        onChange={(event) =>
                          update("joiningDate", event.target.value)
                        }
                        className="h-10 text-[12px]"
                      />
                    </Field>
                    <Field
                      label="Employee ID"
                      htmlFor="employeeId"
                      error={errors.employeeId}
                      hint="Auto-generated from the employee directory."
                      className="sm:col-span-2"
                    >
                      <Input
                        id="employeeId"
                        value={form.employeeId}
                        readOnly
                        className="h-10 max-w-[180px] font-mono text-[12px]"
                      />
                    </Field>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                    <div className="space-y-4">
                      <OfferLetterEditor
                        value={{
                          templateId: form.offerTemplateId,
                          content: form.offerLetterContent,
                        }}
                        onChange={(next) => {
                          setForm((previous) => ({
                            ...previous,
                            offerTemplateId: next.templateId,
                            offerLetterContent: next.content,
                          }));
                          setErrors((previous) => {
                            if (!previous.offerLetterContent) return previous;
                            const copy = { ...previous };
                            delete copy.offerLetterContent;
                            return copy;
                          });
                        }}
                      />

                      <div className="rounded-2xl border border-border/60 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h3 className="text-[12.5px] font-semibold">
                              Offer email
                            </h3>
                            <p className="text-[10px] text-muted-foreground">
                              The note that carries the moment.
                            </p>
                          </div>
                          <Badge variant="soft" size="sm">
                            <Mail className="size-3" />
                            Branded
                          </Badge>
                        </div>
                        <div className="mt-3 space-y-3">
                          <Field
                            label="Subject line"
                            htmlFor="offerEmailSubject"
                            error={errors.offerEmailSubject}
                          >
                            <Input
                              id="offerEmailSubject"
                              value={form.offerEmailSubject}
                              onChange={(event) =>
                                update(
                                  "offerEmailSubject",
                                  event.target.value,
                                )
                              }
                              className="h-10 text-[12px]"
                            />
                          </Field>
                          <Field
                            label="Message"
                            htmlFor="offerEmailMessage"
                            error={errors.offerEmailMessage}
                            hint="Variables like {{first_name}} are filled in automatically."
                          >
                            <Textarea
                              id="offerEmailMessage"
                              value={form.offerEmailMessage}
                              onChange={(event) =>
                                update(
                                  "offerEmailMessage",
                                  event.target.value,
                                )
                              }
                              className="min-h-[150px] text-[12px] leading-relaxed"
                            />
                          </Field>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 xl:sticky xl:top-6 xl:self-start">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[12.5px] font-semibold">
                          Candidate inbox preview
                        </h3>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-[9.5px]"
                          onClick={() => setLetterPreviewOpen(true)}
                        >
                          <Eye className="size-3" />
                          Letter
                        </Button>
                      </div>
                      <EmailPreview
                        employee={previewEmployee}
                        subject={form.offerEmailSubject}
                        message={form.offerEmailMessage}
                        ctaLabel="Review & accept your offer"
                        attachmentLabel="Offer-Letter.pdf"
                      />
                      <p className="text-[9.5px] leading-relaxed text-muted-foreground">
                        This is exactly how the email renders on desktop and
                        mobile. The button opens the candidate&apos;s private offer
                        page.
                      </p>
                    </div>
                  </div>
                ) : null}

                {step === 3 ? (
                  <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-border/60 p-4">
                        <div className="flex items-center gap-3">
                          <EmployeeAvatar
                            name={form.fullName}
                            size="lg"
                            ring
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-[13px] font-semibold">
                                {form.fullName}
                              </p>
                              <OnboardingStatusBadge
                                status="DRAFT"
                                size="sm"
                              />
                            </div>
                            <p className="truncate text-[10.5px] text-muted-foreground">
                              {form.personalEmail} · {form.phone}
                            </p>
                          </div>
                          <Badge variant="gradient" size="sm">
                            Ready to send
                          </Badge>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/60 pt-4 sm:grid-cols-3">
                          <SummaryItem
                            label="Role"
                            value={form.designation}
                          />
                          <SummaryItem
                            label="Department"
                            value={form.department}
                          />
                          <SummaryItem
                            label="Employment"
                            value={employmentTypeLabels[form.employmentType]}
                          />
                          <SummaryItem
                            label="Joining"
                            value={formatDisplayDate(form.joiningDate)}
                          />
                          <SummaryItem
                            label="Manager"
                            value={manager?.name ?? "People Experience"}
                          />
                          <SummaryItem
                            label="Employee ID"
                            value={form.employeeId}
                          />
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-[9.5px]"
                            onClick={() => goToStep(0)}
                          >
                            Edit personal details
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-[9.5px]"
                            onClick={() => goToStep(1)}
                          >
                            Edit role
                          </Button>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-border/60 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h3 className="text-[12.5px] font-semibold">
                              Offer letter
                            </h3>
                            <p className="text-[10px] text-muted-foreground">
                              {template?.name ?? "Classic"} template
                            </p>
                          </div>
                          <Badge variant="soft" size="sm">
                            <FileText className="size-3" />
                            PDF attached
                          </Badge>
                        </div>
                        <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-[10.5px] leading-relaxed text-muted-foreground">
                          {renderedLetter}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-[9.5px]"
                            onClick={() => setLetterPreviewOpen(true)}
                          >
                            <Eye className="size-3" />
                            Preview letter
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[9.5px]"
                            onClick={() => goToStep(2)}
                          >
                            Edit letter
                          </Button>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-border/60 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[12.5px] font-semibold">
                            Offer email
                          </h3>
                          <Badge variant="info" size="sm">
                            <Mail className="size-3" />
                            Email
                          </Badge>
                        </div>
                        <p className="mt-2 text-[10.5px] font-semibold">
                          {form.offerEmailSubject}
                        </p>
                        <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[10px] leading-relaxed text-muted-foreground">
                          {form.offerEmailMessage}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-[9.5px]"
                            onClick={() => setEmailPreviewOpen(true)}
                          >
                            <Eye className="size-3" />
                            Preview email
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[9.5px]"
                            onClick={() => goToStep(2)}
                          >
                            Edit email
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-2xl border border-success/20 bg-success-soft/20 p-4">
                        <h3 className="flex items-center gap-2 text-[12.5px] font-semibold">
                          <Sparkles className="size-3.5 text-success" />
                          What happens next
                        </h3>
                        <ol className="mt-3 space-y-3">
                          {[
                            {
                              icon: Send,
                              title: "Offer delivered",
                              description:
                                "The candidate receives a private, branded link.",
                              tone: "bg-primary-soft text-primary",
                            },
                            {
                              icon: CheckCircle2,
                              title: "They respond",
                              description:
                                "Accept or decline in one thoughtful click.",
                              tone: "bg-success-soft text-success",
                            },
                            {
                              icon: Mail,
                              title: "You send the welcome",
                              description:
                                "Day-one details, first-week plan, and a warm hello.",
                              tone: "bg-warning-soft text-warning",
                            },
                            {
                              icon: Sparkles,
                              title: "Account activated",
                              description:
                                "Profile, digital ID, and Orbit access go live.",
                              tone: "bg-info-soft text-info",
                            },
                          ].map((item) => {
                            const Icon = item.icon;
                            return (
                              <li
                                key={item.title}
                                className="flex items-start gap-2.5"
                              >
                                <span
                                  className={cn(
                                    "grid size-7 shrink-0 place-items-center rounded-lg",
                                    item.tone,
                                  )}
                                >
                                  <Icon className="size-3.5" />
                                </span>
                                <div>
                                  <p className="text-[10.5px] font-semibold">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted-foreground">
                                    {item.description}
                                  </p>
                                </div>
                              </li>
                            );
                          })}
                        </ol>
                      </div>

                      <div className="rounded-2xl border border-border/60 bg-secondary/30 p-3">
                        <p className="text-[10px] font-semibold">
                          Before you send
                        </p>
                        <p className="mt-1 text-[9.5px] leading-relaxed text-muted-foreground">
                          You can resend the offer or fine-tune the welcome email
                          anytime from the candidate&apos;s detail page. Their
                          private link stays active until they respond.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="sticky bottom-20 z-20 -mx-0 mt-1 flex items-center justify-between gap-2 border-t border-border/60 bg-card/90 px-4 py-3 backdrop-blur sm:px-5 lg:static lg:border-t lg:bg-transparent lg:px-5 lg:py-4 lg:backdrop-blur-none">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => goToStep(Math.max(0, step - 1))}
              disabled={step === 0 || isSubmitting}
            >
              <ArrowLeft className="size-3.5" />
              Back
            </Button>

            <div className="flex items-center gap-2">
              <span className="hidden text-[9.5px] text-muted-foreground sm:block">
                {step === 3
                  ? "Review once, then send with confidence."
                  : "Your progress saves automatically."}
              </span>
              {step === wizardSteps.length - 1 ? (
                <Button
                  type="submit"
                  variant="gradient"
                  size="sm"
                  loading={isSubmitting}
                  disabled={!ready || isSubmitting}
                >
                  <Send className="size-3.5" />
                  Send offer
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="gradient"
                  size="sm"
                  disabled={!ready}
                >
                  Continue
                  <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </form>
      </Card>

      <Dialog open={letterPreviewOpen} onOpenChange={setLetterPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Offer letter preview</DialogTitle>
            <DialogDescription>
              A live preview of the letter {form.fullName || "your candidate"}{" "}
              will receive.
            </DialogDescription>
          </DialogHeader>
          <OfferLetterPreview
            employee={previewEmployee}
            content={form.offerLetterContent}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={emailPreviewOpen} onOpenChange={setEmailPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Offer email preview</DialogTitle>
            <DialogDescription>
              The note that lands in {form.personalEmail || "the candidate's inbox"}.
            </DialogDescription>
          </DialogHeader>
          <EmailPreview
            employee={previewEmployee}
            subject={form.offerEmailSubject}
            message={form.offerEmailMessage}
            recipient={form.personalEmail}
            ctaLabel="Review & accept your offer"
            attachmentLabel="Offer-Letter.pdf"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
