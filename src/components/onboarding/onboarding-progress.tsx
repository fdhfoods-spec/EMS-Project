import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  getOnboardingProgress,
  onboardingProgressSteps,
} from "@/lib/onboarding";
import type { OnboardingStatus } from "@/types/onboarding";

export function OnboardingProgress({
  status,
  accountActivated,
  accountInvited,
  accountStatus,
  className,
}: {
  status: OnboardingStatus;
  accountActivated?: boolean;
  accountInvited?: boolean;
  accountStatus?: "pending" | "invited" | "active" | "disabled" | "unprovisioned";
  className?: string;
}) {
  const progress = getOnboardingProgress(status, {
    accountActivated,
    accountInvited,
    accountStatus,
  });

  return (
    <div className={cn("w-full", className)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Onboarding progress
          </p>
          <p className="mt-1 text-[13px] font-semibold">
            {status === "ACTIVE"
              ? "Fully onboarded — ready for day one"
              : progress.currentLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            {progress.completed} of {progress.total} steps
          </span>
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">
            {progress.percent}%
          </span>
        </div>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            "h-full rounded-full bg-[linear-gradient(90deg,hsl(var(--primary)),hsl(258_85%_66%))] transition-[width] duration-700 ease-out",
            progress.terminal &&
              "bg-[linear-gradient(90deg,hsl(var(--danger)),hsl(0_84%_66%))]",
          )}
          style={{ width: `${progress.percent}%` }}
        />
      </div>

      <ol className="mt-5 hidden items-start md:flex">
        {onboardingProgressSteps.map((step, index) => {
          const complete = index < progress.completed;
          const current = index === progress.activeIndex && !complete;
          const declined = progress.terminal && index === 2;
          return (
            <li
              key={step.key}
              className="relative flex flex-1 flex-col items-center text-center"
            >
              {index < onboardingProgressSteps.length - 1 ? (
                <span
                  className={cn(
                    "absolute left-[calc(50%+16px)] top-[13px] h-px w-[calc(100%-32px)]",
                    index < progress.completed - 1
                      ? "bg-success/60"
                      : "bg-border",
                  )}
                />
              ) : null}
              <span
                className={cn(
                  "relative z-10 grid size-7 place-items-center rounded-full border text-[10px] font-bold transition-colors",
                  complete &&
                    "border-success bg-success text-success-foreground",
                  current &&
                    "border-primary bg-primary-soft text-primary ring-4 ring-primary/10",
                  declined && "border-danger bg-danger text-white",
                  !complete &&
                    !current &&
                    !declined &&
                    "border-border bg-card text-muted-foreground",
                )}
              >
                {declined ? (
                  <X className="size-3.5" />
                ) : complete ? (
                  <Check className="size-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <p
                className={cn(
                  "mt-2 max-w-[92px] text-[10px] font-semibold leading-tight",
                  complete || current
                    ? "text-foreground"
                    : "text-muted-foreground/70",
                  declined && "text-danger",
                )}
              >
                {declined ? "Offer declined" : step.label}
              </p>
              <p className="mt-0.5 hidden max-w-[100px] text-[8.5px] leading-tight text-muted-foreground/60 xl:block">
                {step.description}
              </p>
            </li>
          );
        })}
      </ol>

      <ol className="mt-4 space-y-0 md:hidden">
        {onboardingProgressSteps.map((step, index) => {
          const complete = index < progress.completed;
          const current = index === progress.activeIndex && !complete;
          const declined = progress.terminal && index === 2;
          return (
            <li key={step.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                    complete &&
                      "border-success bg-success text-success-foreground",
                    current &&
                      "border-primary bg-primary-soft text-primary ring-4 ring-primary/10",
                    declined && "border-danger bg-danger text-white",
                    !complete &&
                      !current &&
                      !declined &&
                      "border-border bg-card text-muted-foreground",
                  )}
                >
                  {declined ? (
                    <X className="size-3.5" />
                  ) : complete ? (
                    <Check className="size-3.5" />
                  ) : (
                    index + 1
                  )}
                </span>
                {index < onboardingProgressSteps.length - 1 ? (
                  <span
                    className={cn(
                      "my-1 w-px flex-1",
                      index < progress.completed - 1
                        ? "bg-success/50"
                        : "bg-border",
                    )}
                  />
                ) : null}
              </div>
              <div className="min-w-0 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={cn(
                      "text-[11.5px] font-semibold",
                      declined && "text-danger",
                      !complete && !current && !declined && "text-muted-foreground",
                    )}
                  >
                    {declined ? "Offer declined" : step.label}
                  </p>
                  {current ? (
                    <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-primary">
                      Current
                    </span>
                  ) : null}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function OnboardingMiniProgress({
  status,
  accountActivated,
  accountInvited,
  accountStatus,
  className,
}: {
  status: OnboardingStatus;
  accountActivated?: boolean;
  accountInvited?: boolean;
  accountStatus?: "pending" | "invited" | "active" | "disabled" | "unprovisioned";
  className?: string;
}) {
  const progress = getOnboardingProgress(status, {
    accountActivated,
    accountInvited,
    accountStatus,
  });

  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        <span>{progress.completed} of {progress.total}</span>
        <span>{progress.percent}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            "h-full rounded-full bg-[linear-gradient(90deg,hsl(var(--primary)),hsl(258_85%_66%))] transition-[width] duration-500",
            progress.terminal &&
              "bg-[linear-gradient(90deg,hsl(var(--danger)),hsl(0_84%_66%))]",
          )}
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <p className="mt-1 truncate text-[9.5px] font-medium text-muted-foreground">
        {progress.currentLabel}
      </p>
    </div>
  );
}
