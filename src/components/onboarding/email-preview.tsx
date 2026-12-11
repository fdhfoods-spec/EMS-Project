"use client";

import { useState } from "react";
import {
  Mail,
  Monitor,
  Paperclip,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { buildTemplateContext, renderTemplate } from "@/lib/onboarding";
import { companyProfile } from "@/lib/mock-data/onboarding";
import type { OnboardingEmployee } from "@/types/onboarding";
import { LogoMark } from "@/components/shared/logo";

export function EmailPreview({
  employee,
  subject,
  message,
  recipient,
  ctaLabel,
  attachmentLabel,
  className,
}: {
  employee: OnboardingEmployee;
  subject: string;
  message: string;
  recipient?: string;
  ctaLabel?: string;
  attachmentLabel?: string;
  className?: string;
}) {
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const context = buildTemplateContext(employee);
  const renderedSubject = renderTemplate(subject, context);
  const renderedMessage = renderTemplate(message, context);
  const paragraphs = renderedMessage.split(/\n{2,}/);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/70 bg-secondary/30",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-card/60 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-danger/70" />
          <span className="size-2 rounded-full bg-warning/70" />
          <span className="size-2 rounded-full bg-success/70" />
          <span className="ml-2 hidden items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:inline-flex">
            <Mail className="size-3" />
            Inbox preview
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-secondary/80 p-0.5">
          <button
            type="button"
            onClick={() => setView("desktop")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold transition-colors",
              view === "desktop"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            <Monitor className="size-3" />
            Desktop
          </button>
          <button
            type="button"
            onClick={() => setView("mobile")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold transition-colors",
              view === "mobile"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            <Smartphone className="size-3" />
            Mobile
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-5">
        <div
          className={cn(
            "mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] transition-[max-width] duration-300",
            view === "mobile" ? "max-w-[330px]" : "max-w-full",
          )}
        >
          <div className="border-b border-slate-100 bg-[#f8f8fc] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-[linear-gradient(135deg,#4f46e5,#8b5cf6)] text-[9px] font-bold text-white">
                O
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold text-slate-800">
                  {companyProfile.name} People Experience
                </p>
                <p className="truncate text-[8.5px] text-slate-400">
                  people@orbit.team
                </p>
              </div>
              <span className="ml-auto text-[8px] font-medium text-slate-400">
                just now
              </span>
            </div>
            <div className="mt-2 space-y-0.5 text-[8.5px] text-slate-500">
              <p>
                <span className="font-semibold text-slate-400">To:</span>{" "}
                {recipient ?? employee.personalEmail}
              </p>
              <p className="truncate">
                <span className="font-semibold text-slate-400">Subject:</span>{" "}
                <span className="font-semibold text-slate-800">
                  {renderedSubject}
                </span>
              </p>
            </div>
          </div>

          <div className="bg-[linear-gradient(120deg,#1e1b4b,#312e81_55%,#0e7490)] px-5 py-4 text-white">
            <div className="flex items-center gap-2">
              <LogoMark className="size-7" />
              <div className="leading-none">
                <p className="text-[12px] font-bold">Orbit</p>
                <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.2em] text-white/45">
                  Experience OS
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 py-5">
            <h3 className="text-[15px] font-bold leading-snug tracking-tight text-slate-900">
              {renderedSubject}
            </h3>
            <div className="mt-3 space-y-2.5 text-[10.5px] leading-relaxed text-slate-600">
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-wrap">
                  {paragraph}
                </p>
              ))}
            </div>

            {ctaLabel ? (
              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[linear-gradient(110deg,#4f46e5,#7c3aed)] px-3.5 py-2 text-[10px] font-semibold text-white shadow-sm">
                  {ctaLabel}
                </span>
                {attachmentLabel ? (
                  <div className="mt-3 inline-flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[9px] text-slate-500">
                    <Paperclip className="size-3 text-slate-400" />
                    <span className="truncate font-medium text-slate-700">
                      {attachmentLabel}
                    </span>
                    <span className="ml-auto text-[8px] text-slate-400">PDF</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 border-t border-slate-100 pt-3 text-[8px] leading-relaxed text-slate-400">
              <p className="flex items-center gap-1 font-semibold text-slate-500">
                <ShieldCheck className="size-2.5 text-emerald-500" />
                Sent securely via Orbit
              </p>
              <p className="mt-1">
                {companyProfile.legalName} · {companyProfile.address}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
