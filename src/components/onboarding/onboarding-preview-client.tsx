"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";

import { useOnboarding } from "@/hooks/use-onboarding";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OfferResponse } from "@/components/onboarding/offer-response";

export function OnboardingPreviewClient() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { onboardings, ready, isDemo } = useOnboarding();
  const employee = onboardings.find((item) => item.id === id);

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 py-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="p-6 text-center sm:p-8">
          <span className="mx-auto grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-muted-foreground">
            <Lock className="size-6" />
          </span>
          <h1 className="mt-4 text-[22px] font-bold tracking-tight">
            Onboarding record not found
          </h1>
          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            It may have been removed, or you may not have access to it.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-5">
            <Link href="/admin/onboarding">
              <ArrowLeft className="size-3.5" />
              Back to onboarding
            </Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl py-4 sm:py-6">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm" className="text-[10px]">
          <Link href={`/admin/onboarding/${employee.id}`}>
            <ArrowLeft className="size-3.5" />
            Back to {employee.fullName}
          </Link>
        </Button>
      </div>
      <OfferResponse
        token={employee.token || "preview"}
        mode={isDemo ? "demo" : "supabase"}
        initialEmployee={employee}
        preview
      />
    </div>
  );
}
