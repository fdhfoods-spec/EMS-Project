import type { Metadata } from "next";

import { OfferResponse } from "@/components/onboarding/offer-response";
import type { PublicOfferEmployee } from "@/types/onboarding";
import { getPublicOfferByToken } from "@/lib/server/onboarding-service";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Your offer",
  description: "Review and respond to your offer from Orbit.",
};

export const dynamic = "force-dynamic";

export default async function OfferResponsePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const configured = isSupabaseConfigured();
  let initialEmployee: PublicOfferEmployee | null = null;

  if (configured) {
    try {
      initialEmployee = await getPublicOfferByToken(token);
    } catch (error) {
      console.error("[offer-page] Could not load the offer", error);
    }
  }

  return (
    <OfferResponse
      token={token}
      mode={configured ? "supabase" : "demo"}
      initialEmployee={initialEmployee}
    />
  );
}
