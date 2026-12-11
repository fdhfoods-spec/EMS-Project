import "server-only";

import type { EmailDispatchResult } from "@/types/onboarding";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logServerError, logStructured } from "@/lib/server/logging";

interface SendEmailInput {
  onboardingId: string;
  kind: "offer" | "welcome" | "invite";
  to: string;
  subject: string;
  text: string;
}

export async function sendOnboardingEmail({
  onboardingId,
  kind,
  to,
  subject,
  text,
}: SendEmailInput): Promise<EmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.ONBOARDING_EMAIL_FROM?.trim() ||
    "Orbit People Experience <people@orbit.team>";

  let result: EmailDispatchResult;
  let providerMessageId: string | null = null;

  if (!apiKey) {
    result = {
      status: "preview",
      message:
        "Email provider is not configured. The message was recorded as a preview; copy the private offer link to share it manually.",
    };
  } else {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          text,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { id?: string; message?: string }
        | null;

      if (typeof payload?.id === "string" && payload.id.trim()) {
        providerMessageId = payload.id;
      }

      if (!response.ok) {
        result = {
          status: "failed",
          message: "The email provider rejected the message.",
          error: payload?.message ?? `Email provider returned ${response.status}.`,
        };
      } else {
        result = {
          status: "sent",
          message: "Email sent.",
        };
      }
    } catch (error) {
      result = {
        status: "failed",
        message: "The email provider could not be reached.",
        error: error instanceof Error ? error.message : "Unknown email error.",
      };
    }
  }

  if (result.status === "failed") {
    logStructured("error", "email.dispatch", "Email dispatch failed", {
      kind,
      onboarding_id: onboardingId,
      status: result.status,
    });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { error: logError } = await admin.from("email_logs").insert({
      onboarding_id: onboardingId,
      kind,
      recipient: to,
      subject,
      status: result.status,
      error: result.error ?? null,
      provider_message_id: providerMessageId,
    });
    if (logError) {
      logServerError("email.log", logError, {
        kind,
        onboarding_id: onboardingId,
        status: result.status,
      });
    }
  } catch (error) {
    logServerError("email.log", error, {
      kind,
      onboarding_id: onboardingId,
      status: result.status,
    });
  }

  return result;
}
