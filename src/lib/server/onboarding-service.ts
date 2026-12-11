import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type {
  EmailDispatchResult,
  OnboardingActionResult,
  OnboardingDraftInput,
  OnboardingEmployee,
  OnboardingManagerOption,
  OnboardingStatus,
  OfferLinkResult,
  PublicOfferEmployee,
} from "@/types/onboarding";
import type { Department, EmployeeRole } from "@/types";
import {
  buildTemplateContext,
  renderTemplate,
} from "@/lib/onboarding";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/server/api";
import { logServerError } from "@/lib/server/logging";
import { recordAuditLog } from "@/lib/server/audit";
import { sendOnboardingEmail } from "@/lib/server/email";

interface OnboardingRow {
  id: string;
  employee_id: string;
  full_name: string;
  personal_email: string;
  phone: string;
  department: Department;
  designation: string;
  joining_date: string;
  role: EmployeeRole;
  employment_type: OnboardingEmployee["employmentType"];
  manager_id: string | null;
  manager_name: string | null;
  status: OnboardingStatus;
  offer_template_id: OnboardingEmployee["offer"]["templateId"];
  offer_letter_content: string;
  offer_email_subject: string;
  offer_email_message: string;
  offer_sent_at: string | null;
  welcome_subject: string;
  welcome_message: string;
  welcome_sent_at: string | null;
  accepted_at: string | null;
  declined_at: string | null;
  completed_at: string | null;
  auth_user_id: string | null;
  created_at: string;
  updated_at: string;
}

interface OfferTokenRow {
  id: string;
  onboarding_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  used_at: string | null;
}

const OFFER_TOKEN_TTL_DAYS = 7;

function getAdmin() {
  return createSupabaseAdminClient();
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function mapRow(row: OnboardingRow): OnboardingEmployee {
  return {
    id: row.id,
    token: "",
    fullName: row.full_name,
    personalEmail: row.personal_email,
    phone: row.phone,
    department: row.department,
    designation: row.designation,
    joiningDate: row.joining_date,
    employeeId: row.employee_id,
    role: row.role,
    employmentType: row.employment_type,
    managerId: row.manager_id ?? "",
    managerName: row.manager_name ?? undefined,
    accountInvited: Boolean(row.auth_user_id),
    status: row.status,
    offer: {
      templateId: row.offer_template_id,
      content: row.offer_letter_content,
      emailSubject: row.offer_email_subject,
      emailMessage: row.offer_email_message,
      sentAt: row.offer_sent_at,
    },
    welcome: {
      subject: row.welcome_subject,
      message: row.welcome_message,
      sentAt: row.welcome_sent_at,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    acceptedAt: row.accepted_at,
    declinedAt: row.declined_at,
    completedAt: row.completed_at,
  };
}

function mapPublicOffer(
  row: OnboardingRow,
  managerNameOverride?: string,
): PublicOfferEmployee {
  return {
    fullName: row.full_name,
    designation: row.designation,
    department: row.department,
    joiningDate: row.joining_date,
    employmentType: row.employment_type,
    status: row.status,
    managerName: managerNameOverride ?? row.manager_name ?? undefined,
    offer: {
      templateId: row.offer_template_id,
      content: row.offer_letter_content,
      emailSubject: row.offer_email_subject,
      emailMessage: row.offer_email_message,
      sentAt: row.offer_sent_at,
    },
    welcome: { sentAt: row.welcome_sent_at },
    createdAt: row.created_at,
  };
}

function isUniqueViolation(error: { code?: string } | null) {
  return error?.code === "23505";
}

function sanitizeAuditMetadata(metadata: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(metadata).filter(
      ([key, value]) =>
        !/token|pass(word)?|secret|email|phone|recipient|key/i.test(key) &&
        typeof value !== "object",
    ),
  );
}

async function recordEvent(
  onboardingId: string,
  eventType: string,
  actorId: string | null,
  metadata: Record<string, unknown> = {},
) {
  try {
    const admin = getAdmin();
    const { error } = await admin.from("onboarding_events").insert({
      onboarding_id: onboardingId,
      event_type: eventType,
      actor_id: actorId,
      metadata: sanitizeAuditMetadata(metadata),
    });

    if (error) {
      logServerError("onboarding.recordEvent", error, { event_type: eventType });
    }
  } catch (error) {
    logServerError("onboarding.recordEvent", error, { event_type: eventType });
  }
}

async function getRow(id: string) {
  const admin = getAdmin();
  const { data, error } = await admin
    .from("onboarding_records")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new ApiError(404, "Onboarding record not found.");
  return data as OnboardingRow;
}

async function resolveManagerName(row: OnboardingRow) {
  if (!row.manager_id) return row.manager_name ?? undefined;

  const { data, error } = await getAdmin()
    .from("profiles")
    .select("first_name,last_name")
    .eq("id", row.manager_id)
    .maybeSingle();

  if (error) {
    logServerError("onboarding.resolveManager", error, {
      onboarding_id: row.id,
    });
    return row.manager_name ?? undefined;
  }

  const profileName = [data?.first_name, data?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return profileName || row.manager_name || undefined;
}

async function getNextEmployeeId() {
  const admin = getAdmin();
  const { data, error } = await admin.rpc("next_onboarding_employee_id");

  if (!error && typeof data === "string" && data.trim()) {
    return data;
  }

  if (error) {
    logServerError("onboarding.nextEmployeeId", error, {
      source: "sequence_rpc",
    });
  }

  const {
    data: rows,
    error: rowsError,
  } = await admin
    .from("onboarding_records")
    .select("employee_id");

  if (rowsError) throw rowsError;

  const highest = ((rows ?? []) as Array<{ employee_id: string }>).reduce(
    (maximum, row) => {
      const numeric = Number.parseInt(row.employee_id.replace(/\D/g, ""), 10);
      return Number.isFinite(numeric) ? Math.max(maximum, numeric) : maximum;
    },
    0,
  );

  return `EMP${String(highest + 1).padStart(3, "0")}`;
}

async function reserveEmployeeId(employeeId: string) {
  const { error } = await getAdmin().rpc("reserve_onboarding_employee_id", {
    p_employee_id: employeeId,
  });

  if (error) {
    logServerError("onboarding.reserveEmployeeId", error, {
      source: "reservation_rpc",
    });
  }
}

async function createOfferToken(
  record: OnboardingRow,
  actorId: string,
): Promise<{ token: string; expiresAt: string }> {
  if (record.status !== "DRAFT" && record.status !== "OFFER_SENT") {
    throw new ApiError(
      409,
      "A new offer link can only be generated while the offer is a draft or awaiting a response.",
    );
  }

  const admin = getAdmin();
  const now = new Date().toISOString();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(
    Date.now() + OFFER_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { error: revokeError } = await admin
    .from("onboarding_offer_tokens")
    .update({ revoked_at: now })
    .eq("onboarding_id", record.id)
    .is("revoked_at", null)
    .is("used_at", null);

  if (revokeError) throw revokeError;

  const { error } = await admin.from("onboarding_offer_tokens").insert({
    onboarding_id: record.id,
    token_hash: tokenHash,
    expires_at: expiresAt,
    created_by: actorId,
  });

  if (error) throw error;

  return { token, expiresAt };
}

function buildOfferUrl(appUrl: string, token: string) {
  return `${appUrl.replace(/\/$/, "")}/onboarding/offer/${token}`;
}

function assertOfferReady(record: OnboardingRow) {
  const missing: string[] = [];

  if (record.full_name.trim().length < 2) missing.push("candidate name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.personal_email.trim())) {
    missing.push("personal email");
  }
  if (record.phone.replace(/\D/g, "").length < 7) missing.push("phone number");
  if (record.designation.trim().length < 2) missing.push("designation");
  if (record.offer_letter_content.trim().length < 20) {
    missing.push("offer letter");
  }
  if (record.offer_email_subject.trim().length < 3) {
    missing.push("offer email subject");
  }
  if (record.offer_email_message.trim().length < 10) {
    missing.push("offer email message");
  }

  if (missing.length > 0) {
    throw new ApiError(
      400,
      `Complete these before sending the offer: ${missing.join(", ")}.`,
    );
  }
}

export async function listOnboardingRecords() {
  const admin = getAdmin();
  const { data, error } = await admin
    .from("onboarding_records")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return ((data ?? []) as OnboardingRow[]).map(mapRow);
}

export async function createOnboardingRecord(
  input: OnboardingDraftInput,
  actorId: string,
) {
  const admin = getAdmin();
  const customEmployeeId = input.employeeId.trim();
  const employeeId = customEmployeeId || (await getNextEmployeeId());

  if (customEmployeeId) {
    await reserveEmployeeId(customEmployeeId);
  }

  const { data, error } = await admin
    .from("onboarding_records")
    .insert({
      employee_id: employeeId,
      full_name: input.fullName.trim(),
      personal_email: input.personalEmail.trim(),
      phone: input.phone.trim(),
      department: input.department,
      designation: input.designation.trim(),
      joining_date: input.joiningDate,
      role: input.role,
      employment_type: input.employmentType,
      manager_id: input.managerId || null,
      manager_name: input.managerName?.trim() || null,
      status: "DRAFT",
      offer_template_id: input.offerTemplateId,
      offer_letter_content: input.offerLetterContent,
      offer_email_subject: input.offerEmailSubject,
      offer_email_message: input.offerEmailMessage,
      welcome_subject: input.welcomeEmailSubject,
      welcome_message: input.welcomeEmailMessage,
      created_by: actorId,
    })
    .select("*")
    .single();

  if (isUniqueViolation(error)) {
    throw new ApiError(
      409,
      "That employee ID is already in use. Refresh and try again.",
    );
  }
  if (error) throw error;

  const record = data as OnboardingRow;
  await recordEvent(record.id, "onboarding.created", actorId, {
    employee_id: record.employee_id,
  });

  return mapRow(record);
}

export async function updateOnboardingRecord(
  id: string,
  input: OnboardingDraftInput,
  actorId: string,
) {
  const admin = getAdmin();
  const employeeId = input.employeeId.trim();

  const { data, error } = await admin
    .from("onboarding_records")
    .update({
      employee_id: employeeId || undefined,
      full_name: input.fullName.trim(),
      personal_email: input.personalEmail.trim(),
      phone: input.phone.trim(),
      department: input.department,
      designation: input.designation.trim(),
      joining_date: input.joiningDate,
      role: input.role,
      employment_type: input.employmentType,
      manager_id: input.managerId || null,
      manager_name: input.managerName?.trim() || null,
      offer_template_id: input.offerTemplateId,
      offer_letter_content: input.offerLetterContent,
      offer_email_subject: input.offerEmailSubject,
      offer_email_message: input.offerEmailMessage,
      welcome_subject: input.welcomeEmailSubject,
      welcome_message: input.welcomeEmailMessage,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (isUniqueViolation(error)) {
    throw new ApiError(
      409,
      "That employee ID is already in use. Refresh and try again.",
    );
  }
  if (error) throw error;
  if (!data) throw new ApiError(404, "Onboarding record not found.");

  const record = data as OnboardingRow;
  await recordEvent(record.id, "onboarding.updated", actorId);

  return mapRow(record);
}

export async function sendOfferEmail(
  id: string,
  actorId: string,
  appUrl: string,
): Promise<OnboardingActionResult> {
  const record = await getRow(id);

  if (record.status !== "DRAFT" && record.status !== "OFFER_SENT") {
    throw new ApiError(409, "This offer is no longer awaiting a response.");
  }

  assertOfferReady(record);

  const admin = getAdmin();
  const { token } = await createOfferToken(record, actorId);
  const offerUrl = buildOfferUrl(appUrl, token);
  const employee = mapRow(record);
  const managerName = await resolveManagerName(record);
  const context = buildTemplateContext(employee, managerName);
  const subject = renderTemplate(record.offer_email_subject, context);
  const message = renderTemplate(record.offer_email_message, context);
  const text = `${message}\n\nReview and respond to your offer:\n${offerUrl}`;

  const sentAt = new Date().toISOString();
  const { data, error } = await admin
    .from("onboarding_records")
    .update({
      status: "OFFER_SENT",
      offer_sent_at: sentAt,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  const updated = mapRow(data as OnboardingRow);

  const email = await sendOnboardingEmail({
    onboardingId: record.id,
    kind: "offer",
    to: record.personal_email,
    subject,
    text,
  });

  await recordEvent(updated.id, "offer.sent", actorId, {
    email_status: email.status,
  });

  return { onboarding: updated, email };
}

export async function generateOfferLink(
  id: string,
  actorId: string,
  appUrl: string,
): Promise<OfferLinkResult> {
  const record = await getRow(id);
  const { token, expiresAt } = await createOfferToken(record, actorId);
  const url = buildOfferUrl(appUrl, token);

  await recordEvent(id, "offer.link_generated", actorId, { expires_at: expiresAt });

  return { url, expiresAt };
}

export async function sendWelcomeEmail(
  id: string,
  emailInput: { subject: string; message: string },
  actorId: string,
  appUrl: string,
): Promise<OnboardingActionResult> {
  const record = await getRow(id);

  if (
    record.status !== "OFFER_ACCEPTED" &&
    record.status !== "WELCOME_SENT"
  ) {
    throw new ApiError(
      409,
      "The welcome email can only be sent after the offer is accepted.",
    );
  }

  const admin = getAdmin();
  const employee = mapRow(record);
  const managerName = await resolveManagerName(record);
  const context = buildTemplateContext(employee, managerName);
  const subject = renderTemplate(emailInput.subject, context);
  const message = renderTemplate(emailInput.message, context);
  const workspaceUrl = `${appUrl.replace(/\/$/, "")}/workspace`;
  const text = `${message}\n\nOpen your Orbit workspace:\n${workspaceUrl}`;

  const sentAt = new Date().toISOString();
  const { data, error } = await admin
    .from("onboarding_records")
    .update({
      status: "WELCOME_SENT",
      welcome_subject: emailInput.subject,
      welcome_message: emailInput.message,
      welcome_sent_at: sentAt,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  const updated = mapRow(data as OnboardingRow);

  const email = await sendOnboardingEmail({
    onboardingId: record.id,
    kind: "welcome",
    to: record.personal_email,
    subject,
    text,
  });

  await recordEvent(updated.id, "welcome.sent", actorId, {
    email_status: email.status,
  });

  return { onboarding: updated, email };
}

const allowedTransitions: Partial<Record<OnboardingStatus, OnboardingStatus[]>> =
  {
    WELCOME_SENT: ["PROFILE_SETUP"],
    ACCOUNT_PENDING: ["PROFILE_SETUP"],
    PROFILE_SETUP: ["DIGITAL_ID_READY"],
    DIGITAL_ID_READY: ["ACTIVE"],
    OFFER_DECLINED: ["DRAFT"],
  };

export async function updateOnboardingStatus(
  id: string,
  status: OnboardingStatus,
  actorId: string,
) {
  const record = await getRow(id);
  const allowed = allowedTransitions[record.status] ?? [];

  if (!allowed.includes(status)) {
    throw new ApiError(
      409,
      `Cannot move this onboarding from ${record.status} to ${status}.`,
    );
  }

  const admin = getAdmin();
  const { data, error } = await admin
    .from("onboarding_records")
    .update({
      status,
      declined_at: status === "DRAFT" ? null : record.declined_at,
      completed_at:
        status === "ACTIVE" ? new Date().toISOString() : record.completed_at,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  const updated = mapRow(data as OnboardingRow);
  await recordEvent(updated.id, "onboarding.status_changed", actorId, {
    from: record.status,
    to: status,
  });
  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "onboarding.status_changed",
    targetType: "onboarding_record",
    targetId: updated.id,
    metadata: { from: record.status, to: status },
  });

  return updated;
}

export async function getPublicOfferByToken(
  token: string,
): Promise<PublicOfferEmployee | null> {
  const admin = getAdmin();
  const tokenHash = hashToken(token);
  const { data: tokenRow, error: tokenError } = await admin
    .from("onboarding_offer_tokens")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (tokenError) throw tokenError;
  if (!tokenRow) return null;

  const row = tokenRow as OfferTokenRow;
  if (row.revoked_at || row.used_at) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return null;
  }

  const { data, error } = await admin
    .from("onboarding_records")
    .select("*")
    .eq("id", row.onboarding_id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const record = data as OnboardingRow;
  const managerName = await resolveManagerName(record);
  return mapPublicOffer(record, managerName);
}
function mapPublicOfferDto(data: unknown): PublicOfferEmployee {
  const row = data as Record<string, unknown>;
  const offer = (row.offer ?? {}) as Record<string, unknown>;
  const welcome = (row.welcome ?? {}) as Record<string, unknown>;

  return {
    fullName: String(row.fullName ?? ""),
    designation: String(row.designation ?? ""),
    department: String(row.department ?? "") as PublicOfferEmployee["department"],
    joiningDate: String(row.joiningDate ?? ""),
    employmentType: String(
      row.employmentType ?? "full-time",
    ) as PublicOfferEmployee["employmentType"],
    status: String(row.status ?? "DRAFT") as PublicOfferEmployee["status"],
    managerName:
      typeof row.managerName === "string" && row.managerName.trim()
        ? row.managerName
        : undefined,
    offer: {
      templateId: String(
        offer.templateId ?? "classic",
      ) as PublicOfferEmployee["offer"]["templateId"],
      content: String(offer.content ?? ""),
      emailSubject: String(offer.emailSubject ?? ""),
      emailMessage: String(offer.emailMessage ?? ""),
      sentAt: typeof offer.sentAt === "string" ? offer.sentAt : null,
    },
    welcome: {
      sentAt: typeof welcome.sentAt === "string" ? welcome.sentAt : null,
    },
    createdAt: String(row.createdAt ?? ""),
  };
}

export async function acceptPublicOffer(
  token: string,
): Promise<PublicOfferEmployee> {
  const admin = getAdmin();
  const { data, error } = await admin.rpc("accept_onboarding_offer", {
    p_token: token,
  });

  if (error) throw new Error(error.message);
  if (!data) throw new ApiError(404, "This offer link is not active.");

  return mapPublicOfferDto(data);
}

export async function declinePublicOffer(
  token: string,
): Promise<PublicOfferEmployee> {
  const admin = getAdmin();
  const { data, error } = await admin.rpc("decline_onboarding_offer", {
    p_token: token,
  });

  if (error) throw new Error(error.message);
  if (!data) throw new ApiError(404, "This offer link is not active.");

  return mapPublicOfferDto(data);
}
export async function inviteOnboardingAccount(
  id: string,
  actorId: string,
  appUrl: string,
  redirectTo?: string,
) {
  const record = await getRow(id);

  if (
    record.status === "DRAFT" ||
    record.status === "OFFER_SENT" ||
    record.status === "OFFER_DECLINED" ||
    record.status === "ACTIVE"
  ) {
    throw new ApiError(
      409,
      "The candidate must accept the offer before an account invitation can be sent.",
    );
  }

  if (record.auth_user_id) {
    throw new ApiError(409, "An Orbit account has already been invited.");
  }

  const admin = getAdmin();
  const [firstName, ...rest] = record.full_name.trim().split(/\s+/);
  const redirect =
    redirectTo ?? `${appUrl.replace(/\/$/, "")}/auth/set-password`;

  const { data: inviteData, error } = await admin.auth.admin.inviteUserByEmail(
    record.personal_email,
    {
      redirectTo: redirect,
      data: {
        first_name: firstName ?? "",
        last_name: rest.join(" "),
        onboarding_id: record.id,
      },
    },
  );

  if (error) {
    const { error: logError } = await admin.from("email_logs").insert({
      onboarding_id: record.id,
      kind: "invite",
      recipient: record.personal_email,
      subject: "Your Orbit account invitation",
      status: "failed",
      error: error.message,
    });
    if (logError) {
      logServerError("onboarding.inviteEmailLog", logError, {
        onboarding_id: record.id,
        status: "failed",
      });
    }
    throw new ApiError(502, "Could not send account invitation.");
  }

  if (inviteData.user?.id) {
    const { error: profileError } = await admin.from("profiles").upsert(
      {
        id: inviteData.user.id,
        email: record.personal_email,
        first_name: firstName ?? "",
        last_name: rest.join(" "),
        employee_id: record.employee_id,
        department: record.department,
        designation: record.designation,
        role: record.role,
      },
      { onConflict: "id" },
    );

    if (profileError) {
      logServerError("onboarding.inviteProfile", profileError, {
        onboarding_id: record.id,
      });
      throw new ApiError(500, "Account invitation created but profile setup failed.");
    }
  } else {
    throw new ApiError(502, "Could not create account invitation.");
  }

  const nextStatus =
    record.status === "OFFER_ACCEPTED" || record.status === "WELCOME_SENT"
      ? "ACCOUNT_PENDING"
      : record.status;

  const { data, error: updateError } = await admin
    .from("onboarding_records")
    .update({
      auth_user_id: inviteData.user.id,
      status: nextStatus,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateError) throw updateError;

  const { error: logError } = await admin.from("email_logs").insert({
    onboarding_id: record.id,
    kind: "invite",
    recipient: record.personal_email,
    subject: "Your Orbit account invitation",
    status: "sent",
  });
  if (logError) {
    logServerError("onboarding.inviteEmailLog", logError, {
      onboarding_id: record.id,
      status: "sent",
    });
  }

  const updated = mapRow(data as OnboardingRow);
  await recordEvent(updated.id, "account.invited", actorId, {
    onboarding_id: record.id,
    status: updated.status,
  });
  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "employee.invited",
    targetType: "onboarding_record",
    targetId: updated.id,
    metadata: { status: updated.status },
  });

  const email: EmailDispatchResult = {
    status: "sent",
    message: `Account invitation sent to ${record.personal_email}.`,
  };

  return { onboarding: updated, email };
}

export async function listOnboardingOptions() {
  const admin = getAdmin();
  const [{ data: departments, error: departmentError }, { data: managers, error: managerError }] =
    await Promise.all([
      admin.from("departments").select("name").order("name"),
      admin
        .from("profiles")
        .select("id, first_name, last_name, designation, department, role")
        .in("role", ["admin", "manager"])
        .order("first_name"),
    ]);

  if (departmentError) throw departmentError;
  if (managerError) throw managerError;

  const managerOptions: OnboardingManagerOption[] = (
    (managers ?? []) as Array<{
      id: string;
      first_name: string;
      last_name: string;
      designation: string | null;
      department: string | null;
    }>
  ).map((manager) => ({
    id: manager.id,
    name: `${manager.first_name} ${manager.last_name}`.trim() || manager.id,
    designation: manager.designation ?? "Manager",
    department: manager.department ?? "People",
  }));

  return {
    departments: ((departments ?? []) as Array<{ name: string }>).map(
      (department) => department.name,
    ),
    managers: managerOptions,
  };
}
