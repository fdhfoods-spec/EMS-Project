import { cn } from "@/lib/utils";
import {
  buildTemplateContext,
  formatDisplayDate,
  renderTemplate,
} from "@/lib/onboarding";
import { companyProfile } from "@/lib/mock-data/onboarding";
import type { OfferLetterEmployee } from "@/types/onboarding";
import { LogoMark } from "@/components/shared/logo";

export function OfferLetterPreview({
  employee,
  content,
  className,
}: {
  employee: OfferLetterEmployee;
  content?: string;
  className?: string;
}) {
  const context = buildTemplateContext(employee);
  const letter = renderTemplate(content ?? employee.offer.content, context);
  const letterDate = formatDisplayDate(
    employee.offer.sentAt ?? employee.createdAt,
  );

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-white p-6 text-slate-900 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.45)] ring-1 ring-black/5 sm:p-9",
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-16 top-24 -rotate-12 text-[86px] font-black tracking-[-0.06em] text-slate-900/[0.03]">
        ORBIT
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#4f46e5,#8b5cf6,#06b6d4)]" />

      <header className="relative flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-2.5">
          <LogoMark className="size-9" />
          <div className="leading-tight">
            <p className="text-[14px] font-bold tracking-tight text-slate-900">
              {companyProfile.name}
            </p>
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              {companyProfile.legalName}
            </p>
          </div>
        </div>
        <div className="text-right text-[8.5px] leading-relaxed text-slate-400">
          <p>{companyProfile.address}</p>
          <p>{companyProfile.email}</p>
          <p>{companyProfile.website}</p>
        </div>
      </header>

      <div className="relative mt-5 flex flex-wrap items-start justify-between gap-3 text-[9px]">
        <div>
          <p className="font-bold uppercase tracking-[0.16em] text-slate-400">
            Prepared for
          </p>
          <p className="mt-1 text-[11.5px] font-semibold text-slate-800">
            {employee.fullName}
          </p>
          {employee.personalEmail ? (
            <p className="text-slate-500">{employee.personalEmail}</p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="font-bold uppercase tracking-[0.16em] text-slate-400">
            Offer reference
          </p>
          {employee.employeeId ? (
            <p className="mt-1 text-[11.5px] font-semibold text-slate-800">
              {employee.employeeId}
            </p>
          ) : null}
          <p className="text-slate-500">{letterDate}</p>
        </div>
      </div>

      <div className="relative mt-6 text-center">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-indigo-500">
          Private & confidential
        </p>
        <h2 className="mt-1.5 font-serif text-[24px] font-bold tracking-tight text-slate-900">
          Offer of Employment
        </h2>
        <div className="mx-auto mt-2 h-px w-12 bg-slate-300" />
      </div>

      <div className="relative mt-5 whitespace-pre-wrap font-serif text-[12px] leading-[1.85] text-slate-600">
        {letter}
      </div>

      <div className="relative mt-7">
        <p className="font-serif text-[20px] italic text-slate-400">
          {companyProfile.hiringManager}
        </p>
        <div className="mt-1 h-px w-40 bg-slate-200" />
        <p className="mt-1.5 text-[10px] font-semibold text-slate-700">
          {companyProfile.hiringManager}
        </p>
        <p className="text-[9px] text-slate-400">
          {companyProfile.hiringManagerRole}, {companyProfile.name}
        </p>
      </div>

      <footer className="relative mt-7 border-t border-slate-200 pt-3 text-[8px] leading-relaxed text-slate-400">
        This offer is confidential and intended solely for {employee.fullName}.
        It is subject to the company&apos;s standard background verification and
        employment policies. {companyProfile.legalName} · {companyProfile.address}
      </footer>
    </div>
  );
}
