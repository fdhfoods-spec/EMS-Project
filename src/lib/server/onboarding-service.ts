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
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  evaluateOnboardingStages,
  type OnboardingStageEvaluation,
} from "@/lib/onboarding-workflow";
import type { EmployeeOnboardingSelfUpdateInput } from "@/lib/validation/onboarding";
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeIlikeExact(value: string) {
  return value.trim().replace(/[\\%_]/g, "\\$&");
}

async function getNextEmployeeId() {
  const admin = getAdmin();
  const { data, error } = await admin.rpc("next_employee_id");

  if (!error && typeof data === "string" && data.trim()) {
    return data;
  }

  if (error) {
    logServerError("onboarding.nextEmployeeId", error, {
      source: "sequence_rpc",
    });
  }

  const [{ data: onboardingRows, error: onbError }, { data: profileRows, error: profError }] =
    await Promise.all([
      admin.from("onboarding_records").select("employee_id"),
      admin.from("profiles").select("employee_id"),
    ]);

  if (onbError) throw onbError;
  if (profError) throw profError;

  const allRows = [
    ...((onboardingRows ?? []) as Array<{ employee_id: string | null }>),
    ...((profileRows ?? []) as Array<{ employee_id: string | null }>),
  ];

  const highest = allRows.reduce((maximum, row) => {
    const numeric = Number.parseInt(
      (row.employee_id ?? "").replace(/\D/g, ""),
      10,
    );
    return Number.isFinite(numeric) ? Math.max(maximum, numeric) : maximum;
  }, 0);

  return `EMP${String(highest + 1).padStart(3, "0")}`;
}

async function reserveEmployeeId(employeeId: string) {
  const { error } = await getAdmin().rpc("reserve_employee_id", {
    p_employee_id: employeeId,
  });

  if (error) {
    logServerError("onboarding.reserveEmployeeId", error, {
      source: "reservation_rpc",
    });
  }
}

async function assertOnboardingEmployeeIdAvailable(
  employeeId: string,
  excludeOnboardingId?: string,
) {
  const admin = getAdmin();
  let profileQuery = admin
    .from("profiles")
    .select("id,onboarding_id")
    .eq("employee_id", employeeId)
    .limit(1);
  if (excludeOnboardingId) {
    profileQuery = profileQuery.or(
      `onboarding_id.is.null,onboarding_id.neq.${excludeOnboardingId}`,
    );
  }
  const { data: existingProfile, error: profileError } =
    await profileQuery.maybeSingle();
  if (profileError) throw profileError;
  if (existingProfile) {
    throw new ApiError(
      409,
      "That employee ID is already assigned to an existing employee.",
    );
  }
}

async function assertOnboardingEmailAvailable(
  personalEmail: string,
  excludeOnboardingId?: string,
) {
  const normalized = personalEmail.trim().toLowerCase();
  if (!normalized) return;

  const admin = getAdmin();
  let query = admin
    .from("onboarding_records")
    .select("id,status")
    .ilike("personal_email", escapeIlikeExact(normalized))
    .neq("status", "OFFER_DECLINED")
    .limit(1);

  if (excludeOnboardingId) {
    query = query.neq("id", excludeOnboardingId);
  }

  const { data: existing, error } = await query.maybeSingle();
  if (error) throw error;
  if (existing) {
    throw new ApiError(
      409,
      "An active onboarding record already exists for that email address.",
    );
  }
}

async function resolveActiveDepartmentName(name: string) {
  const trimmed = name.trim();
  const { data, error } = await getAdmin()
    .from("departments")
    .select("id,name,is_active")
    .ilike("name", escapeIlikeExact(trimmed))
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new ApiError(400, "Department not found.");
  if (data.is_active === false) {
    throw new ApiError(400, "Department is inactive.");
  }
  return { id: data.id as string, name: data.name as string };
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

interface LinkedProfileSummary {
  id: string;
  onboarding_id: string | null;
  auth_user_id: string | null;
  employee_id: string | null;
  account_status: string | null;
  employment_status: string | null;
}

interface EmailLogSummary {
  onboarding_id: string;
  kind: string;
  status: string;
  created_at: string;
}

async function enrichOnboardingRows(
  rows: OnboardingRow[],
): Promise<OnboardingEmployee[]> {
  if (rows.length === 0) return [];
  const admin = getAdmin();
  const ids = rows.map((r) => r.id);

  const [{ data: profileRows }, { data: emailLogRows }] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id,onboarding_id,auth_user_id,employee_id,account_status,employment_status",
      ),
    admin
      .from("email_logs")
      .select("onboarding_id,kind,status,created_at")
      .in("onboarding_id", ids)
      .order("created_at", { ascending: false }),
  ]);

  const profiles = (profileRows ?? []) as LinkedProfileSummary[];
  const logs = (emailLogRows ?? []) as EmailLogSummary[];

  const latestLogByKey = new Map<string, "sent" | "failed" | "preview">();
  for (const log of logs) {
    const key = `${log.onboarding_id}:${log.kind}`;
    if (!latestLogByKey.has(key)) {
      if (
        log.status === "sent" ||
        log.status === "failed" ||
        log.status === "preview"
      ) {
        latestLogByKey.set(key, log.status);
      }
    }
  }

  return rows.map((row) => {
    const base = mapRow(row);
    // Strict profile linkage order:
    // 1. Explicit profiles.onboarding_id === row.id
    // 2. Explicit row.auth_user_id === profiles.auth_user_id
    // 3. Unclaimed non-archived profile with matching employee_id
    const linked =
      profiles.find((p) => p.onboarding_id === row.id) ??
      (row.auth_user_id
        ? profiles.find((p) => p.auth_user_id === row.auth_user_id)
        : undefined) ??
      (row.employee_id
        ? profiles.find(
            (p) =>
              p.employee_id === row.employee_id &&
              p.onboarding_id === null &&
              p.employment_status !== "archived",
          )
        : undefined);

    const rawAccountStatus = linked?.account_status ?? null;
    const accountStatus: NonNullable<OnboardingEmployee["accountStatus"]> =
      rawAccountStatus === "active" ||
      rawAccountStatus === "invited" ||
      rawAccountStatus === "pending" ||
      rawAccountStatus === "disabled"
        ? rawAccountStatus
        : "unprovisioned";

    // Account activation strictly requires a real linked non-archived profile,
    // a non-null auth_user_id, and account_status === "active".
    const accountActivated =
      Boolean(linked) &&
      Boolean(linked?.auth_user_id) &&
      linked?.employment_status !== "archived" &&
      accountStatus === "active";

    const accountInvited =
      Boolean(linked?.auth_user_id) ||
      accountStatus === "invited" ||
      accountActivated;

    return {
      ...base,
      accountStatus,
      accountInvited,
      accountActivated,
      offerEmailStatus: latestLogByKey.get(`${row.id}:offer`) ?? null,
      welcomeEmailStatus: latestLogByKey.get(`${row.id}:welcome`) ?? null,
      inviteEmailStatus: latestLogByKey.get(`${row.id}:invite`) ?? null,
    };
  });
}

export async function listOnboardingRecords() {
  const admin = getAdmin();
  const { data, error } = await admin
    .from("onboarding_records")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return enrichOnboardingRows((data ?? []) as OnboardingRow[]);
}

type OnboardingDraftWriteInput = Omit<OnboardingDraftInput, "department"> & {
  department: string;
};

export async function createOnboardingRecord(
  input: OnboardingDraftWriteInput,
  actorId: string,
) {
  const admin = getAdmin();
  const resolvedDept = await resolveActiveDepartmentName(input.department);
  const customEmployeeId = input.employeeId.trim();
  const employeeId = customEmployeeId || (await getNextEmployeeId());
  const normalizedEmail = input.personalEmail.trim().toLowerCase();

  await assertOnboardingEmailAvailable(normalizedEmail);

  if (customEmployeeId) {
    await assertOnboardingEmployeeIdAvailable(customEmployeeId);
    await reserveEmployeeId(customEmployeeId);
  }

  const { data, error } = await admin
    .from("onboarding_records")
    .insert({
      employee_id: employeeId,
      full_name: input.fullName.trim(),
      personal_email: normalizedEmail,
      phone: input.phone.trim(),
      department: resolvedDept.name,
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
      "An onboarding record with that employee ID or email already exists.",
    );
  }
  if (error) throw error;

  const record = data as OnboardingRow;
  await recordEvent(record.id, "onboarding.created", actorId, {
    employee_id: record.employee_id,
  });
  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "onboarding.created",
    targetType: "onboarding_record",
    targetId: record.id,
    metadata: {
      employee_id: record.employee_id,
      department: record.department,
      designation: record.designation,
      role: record.role,
    },
  });

  return mapRow(record);
}

export async function updateOnboardingRecord(
  id: string,
  input: OnboardingDraftWriteInput,
  actorId: string,
) {
  const admin = getAdmin();
  const resolvedDept = await resolveActiveDepartmentName(input.department);
  const employeeId = input.employeeId.trim();
  const normalizedEmail = input.personalEmail.trim().toLowerCase();

  await assertOnboardingEmailAvailable(normalizedEmail, id);

  if (employeeId) {
    await assertOnboardingEmployeeIdAvailable(employeeId, id);
    await reserveEmployeeId(employeeId);
  }

  const { data, error } = await admin
    .from("onboarding_records")
    .update({
      employee_id: employeeId || undefined,
      full_name: input.fullName.trim(),
      personal_email: normalizedEmail,
      phone: input.phone.trim(),
      department: resolvedDept.name,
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
      "An onboarding record with that employee ID or email already exists.",
    );
  }
  if (error) throw error;
  if (!data) throw new ApiError(404, "Onboarding record not found.");

  const record = data as OnboardingRow;
  await recordEvent(record.id, "onboarding.updated", actorId);
  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "onboarding.updated",
    targetType: "onboarding_record",
    targetId: record.id,
    metadata: {
      employee_id: record.employee_id,
      department: record.department,
      designation: record.designation,
      role: record.role,
    },
  });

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

  const email = await sendOnboardingEmail({
    onboardingId: record.id,
    kind: "offer",
    to: record.personal_email,
    subject,
    text,
  });

  if (email.status === "failed") {
    await recordEvent(record.id, "offer.send_failed", actorId, {
      email_status: email.status,
      error: email.error ?? null,
    });
    const [enriched] = await enrichOnboardingRows([record]);
    return { onboarding: enriched, email };
  }

  const updatePayload: Record<string, string | null> =
    email.status === "sent"
      ? {
          status: "OFFER_SENT",
          offer_sent_at: new Date().toISOString(),
        }
      : {
          status: "OFFER_SENT",
        };

  const { data, error } = await admin
    .from("onboarding_records")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  const updatedRow = data as OnboardingRow;
  await recordEvent(
    updatedRow.id,
    email.status === "sent" ? "offer.sent" : "offer.preview_recorded",
    actorId,
    {
      email_status: email.status,
    },
  );

  const [updated] = await enrichOnboardingRows([updatedRow]);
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

  const email = await sendOnboardingEmail({
    onboardingId: record.id,
    kind: "welcome",
    to: record.personal_email,
    subject,
    text,
  });

  if (email.status === "failed") {
    await recordEvent(record.id, "welcome.send_failed", actorId, {
      email_status: email.status,
      error: email.error ?? null,
    });
    const [enriched] = await enrichOnboardingRows([record]);
    return { onboarding: enriched, email };
  }

  const updatePayload: Record<string, string | null> =
    email.status === "sent"
      ? {
          status: "WELCOME_SENT",
          welcome_subject: emailInput.subject,
          welcome_message: emailInput.message,
          welcome_sent_at: new Date().toISOString(),
        }
      : {
          welcome_subject: emailInput.subject,
          welcome_message: emailInput.message,
        };

  const { data, error } = await admin
    .from("onboarding_records")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  const updatedRow = data as OnboardingRow;
  await recordEvent(
    updatedRow.id,
    email.status === "sent" ? "welcome.sent" : "welcome.preview_recorded",
    actorId,
    {
      email_status: email.status,
    },
  );

  const [updated] = await enrichOnboardingRows([updatedRow]);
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

  if (status === "ACTIVE") {
    const syncFilter = record.auth_user_id
      ? `onboarding_id.eq.${record.id},auth_user_id.eq.${record.auth_user_id}`
      : `onboarding_id.eq.${record.id}`;
    // Only mark account_status = "active" when an Auth user is actually linked.
    const profilePatch: Record<string, string> = {
      employment_status: "active",
    };
    if (record.auth_user_id) {
      profilePatch.account_status = "active";
    }
    const { error: profileSyncError } = await admin
      .from("profiles")
      .update(profilePatch)
      .or(syncFilter);

    if (profileSyncError) {
      logServerError("onboarding.activateProfileSync", profileSyncError, {
        onboarding_id: record.id,
      });
    }
  }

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
  const normalizedEmail = record.personal_email.trim().toLowerCase();
  const [firstName, ...rest] = record.full_name.trim().split(/\s+/);
  const redirect =
    redirectTo ?? `${appUrl.replace(/\/$/, "")}/auth/callback?next=/set-password`;

  // Check for any existing profile (by onboarding_id, employee_id, or email) to avoid duplicates
  const { data: existingProfiles, error: lookupError } = await admin
    .from("profiles")
    .select("id,auth_user_id,employee_id,email,onboarding_id")
    .or(
      `onboarding_id.eq.${record.id},employee_id.eq.${record.employee_id},email.ilike.${escapeIlikeExact(normalizedEmail)}`,
    );

  if (lookupError) throw lookupError;

  const matchedProfiles = (existingProfiles ?? []) as Array<{
    id: string;
    auth_user_id: string | null;
    employee_id: string | null;
    email: string | null;
    onboarding_id: string | null;
  }>;

  if (matchedProfiles.length > 1) {
    throw new ApiError(
      409,
      "Conflicting employee profiles exist for this email or employee ID.",
    );
  }

  const existingProfile = matchedProfiles[0] ?? null;
  if (existingProfile?.auth_user_id) {
    throw new ApiError(
      409,
      "An Orbit account is already linked to this employee profile.",
    );
  }

  // Resolve relational org references so onboarding activation matches direct employee profiles
  const { data: deptRow } = await admin
    .from("departments")
    .select("id,name")
    .ilike("name", escapeIlikeExact(record.department))
    .limit(1)
    .maybeSingle();

  let designationRow: { id: string; name: string } | null = null;
  if (record.designation.trim()) {
    let desigQuery = admin
      .from("designations")
      .select("id,name,department_id")
      .ilike("name", escapeIlikeExact(record.designation.trim()))
      .eq("is_active", true);
    if (deptRow?.id) {
      desigQuery = desigQuery.or(
        `department_id.eq.${deptRow.id},department_id.is.null`,
      );
    }
    const { data: desigMatches } = await desigQuery;
    const rows = (desigMatches ?? []) as Array<{
      id: string;
      name: string;
      department_id: string | null;
    }>;
    designationRow =
      rows.find((row) => row.department_id === deptRow?.id) ?? rows[0] ?? null;
  }

  let validManagerId: string | null = null;
  if (record.manager_id && UUID_REGEX.test(record.manager_id)) {
    const { data: managerRow } = await admin
      .from("profiles")
      .select("id,employment_status")
      .eq("id", record.manager_id)
      .maybeSingle();
    if (managerRow && managerRow.employment_status !== "archived") {
      validManagerId = managerRow.id as string;
    }
  }

  const { data: inviteData, error } = await admin.auth.admin.inviteUserByEmail(
    normalizedEmail,
    {
      redirectTo: redirect,
      data: {
        first_name: firstName ?? "",
        last_name: rest.join(" "),
        onboarding_id: record.id,
        ...(existingProfile ? { employee_profile_id: existingProfile.id } : {}),
      },
    },
  );

  if (error) {
    const { error: logError } = await admin.from("email_logs").insert({
      onboarding_id: record.id,
      kind: "invite",
      recipient: normalizedEmail,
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

  if (!inviteData.user?.id) {
    throw new ApiError(502, "Could not create account invitation.");
  }

  const authUserId = inviteData.user.id;
  const profilePayload = {
    auth_user_id: authUserId,
    email: normalizedEmail,
    first_name: firstName ?? "",
    last_name: rest.join(" "),
    phone: record.phone ?? "",
    employee_id: record.employee_id,
    department: deptRow?.name ?? record.department,
    department_id: deptRow?.id ?? null,
    designation: designationRow?.name ?? record.designation,
    designation_id: designationRow?.id ?? null,
    manager_id: validManagerId,
    joining_date: record.joining_date,
    role: record.role,
    employment_type: record.employment_type,
    employment_status: "active",
    account_status: "invited",
    onboarding_id: record.id,
  };

  let profileError: unknown = null;
  if (existingProfile) {
    const result = await admin
      .from("profiles")
      .update(profilePayload)
      .eq("id", existingProfile.id);
    profileError = result.error;
  } else {
    const { data: triggerProfile } = await admin
      .from("profiles")
      .select("id")
      .or(`auth_user_id.eq.${authUserId},id.eq.${authUserId}`)
      .limit(1)
      .maybeSingle();

    if (triggerProfile?.id) {
      const result = await admin
        .from("profiles")
        .update(profilePayload)
        .eq("id", triggerProfile.id);
      profileError = result.error;
    } else {
      const result = await admin.from("profiles").insert({
        id: authUserId,
        ...profilePayload,
      });
      profileError = result.error;
    }
  }

  if (profileError) {
    logServerError("onboarding.inviteProfile", profileError, {
      onboarding_id: record.id,
    });
    throw new ApiError(
      500,
      "Account invitation created but profile setup failed.",
    );
  }

  const nextStatus =
    record.status === "OFFER_ACCEPTED" || record.status === "WELCOME_SENT"
      ? "ACCOUNT_PENDING"
      : record.status;

  const { data, error: updateError } = await admin
    .from("onboarding_records")
    .update({
      auth_user_id: authUserId,
      status: nextStatus,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateError) throw updateError;

  const { error: logError } = await admin.from("email_logs").insert({
    onboarding_id: record.id,
    kind: "invite",
    recipient: normalizedEmail,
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
    message: `Account invitation sent to ${normalizedEmail}.`,
  };

  return { onboarding: updated, email };
}

export async function listOnboardingOptions() {
  const admin = getAdmin();
  const [
    { data: departments, error: departmentError },
    { data: designations, error: designationError },
    { data: managers, error: managerError },
    { data: profileIds, error: profileIdsError },
    { data: onboardingIds, error: onboardingIdsError },
  ] = await Promise.all([
    admin
      .from("departments")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    admin
      .from("designations")
      .select("id, name, department_id")
      .eq("is_active", true)
      .order("name"),
    admin
      .from("profiles")
      .select("id, first_name, last_name, designation, department, role")
      .in("role", ["admin", "manager"])
      .neq("employment_status", "archived")
      .order("first_name"),
    admin.from("profiles").select("employee_id"),
    admin.from("onboarding_records").select("employee_id"),
  ]);

  if (departmentError) throw departmentError;
  if (designationError) throw designationError;
  if (managerError) throw managerError;
  if (profileIdsError) throw profileIdsError;
  if (onboardingIdsError) throw onboardingIdsError;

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

  const highestId = [
    ...((profileIds ?? []) as Array<{ employee_id: string | null }>),
    ...((onboardingIds ?? []) as Array<{ employee_id: string | null }>),
  ].reduce((maximum, row) => {
    const numeric = Number.parseInt(
      (row.employee_id ?? "").replace(/\D/g, ""),
      10,
    );
    return Number.isFinite(numeric) ? Math.max(maximum, numeric) : maximum;
  }, 0);

  return {
    departments: ((departments ?? []) as Array<{ id: string; name: string }>).map(
      (department) => department.name,
    ),
    departmentRecords: (
      (departments ?? []) as Array<{ id: string; name: string }>
    ).map((department) => ({ id: department.id, name: department.name })),
    designations: (
      (designations ?? []) as Array<{
        id: string;
        name: string;
        department_id: string | null;
      }>
    ).map((designation) => ({
      id: designation.id,
      name: designation.name,
      departmentId: designation.department_id,
    })),
    managers: managerOptions,
    nextEmployeeId: `EMP${String(highestId + 1).padStart(3, "0")}`,
  };
}

export interface OnboardingEventItem {
  id: string;
  eventType: string;
  actorId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OnboardingDetailWithHistory {
  onboarding: OnboardingEmployee;
  stages: OnboardingStageEvaluation;
  events: OnboardingEventItem[];
  linkedProfile: {
    id: string;
    employeeId: string;
    accountStatus: string;
    employmentStatus: string;
    location: string;
    bio: string;
    hasAuthUser: boolean;
  } | null;
}

export interface EmployeeSelfOnboardingState {
  onboardingState: "linked" | "not_required";
  profile: {
    id: string;
    employeeId: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
    phone: string;
    location: string;
    bio: string;
    department: string;
    designation: string;
    role: EmployeeRole;
    employmentType: string;
    employmentStatus: string;
    accountStatus: string;
    joiningDate: string;
  };
  onboarding: {
    id: string;
    status: OnboardingStatus;
    completedAt?: string;
    updatedAt: string;
  } | null;
  stages: OnboardingStageEvaluation | null;
  events: OnboardingEventItem[];
}

export async function getOnboardingDetailWithHistory(
  id: string,
): Promise<OnboardingDetailWithHistory> {
  const row = await getRow(id);
  const [onboarding] = await enrichOnboardingRows([row]);
  const admin = getAdmin();

  const [{ data: eventRows, error: eventError }, { data: profileRow }] =
    await Promise.all([
      admin
        .from("onboarding_events")
        .select("id,event_type,actor_id,metadata,created_at")
        .eq("onboarding_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("profiles")
        .select(
          "id,employee_id,account_status,employment_status,location,bio,auth_user_id",
        )
        .or(
          row.auth_user_id
            ? `onboarding_id.eq.${row.id},auth_user_id.eq.${row.auth_user_id}`
            : `onboarding_id.eq.${row.id}`,
        )
        .limit(1)
        .maybeSingle(),
    ]);

  if (eventError) throw eventError;

  const linkedProfile = profileRow
    ? {
        id: profileRow.id as string,
        employeeId: (profileRow.employee_id as string | null) ?? row.employee_id,
        accountStatus:
          (profileRow.account_status as string | null) ?? "pending",
        employmentStatus:
          (profileRow.employment_status as string | null) ?? "active",
        location: (profileRow.location as string | null) ?? "",
        bio: (profileRow.bio as string | null) ?? "",
        hasAuthUser: Boolean(profileRow.auth_user_id ?? row.auth_user_id),
      }
    : null;

  const stages = evaluateOnboardingStages({
    fullName: row.full_name,
    email: row.personal_email,
    phone: row.phone,
    location: linkedProfile ? linkedProfile.location : undefined,
    bio: linkedProfile?.bio,
    employeeId: row.employee_id,
    joiningDate: row.joining_date,
    employmentType: row.employment_type,
    role: row.role,
    department: row.department,
    designation: row.designation,
    accountStatus: linkedProfile?.accountStatus ?? null,
    hasAuthUser: Boolean(row.auth_user_id || linkedProfile?.hasAuthUser),
    onboardingStatus: row.status,
    offerReady: row.offer_letter_content.trim().length >= 20,
    completedAt: row.completed_at,
  });

  const events: OnboardingEventItem[] = (
    (eventRows ?? []) as Array<{
      id: string;
      event_type: string;
      actor_id: string | null;
      metadata: Record<string, unknown> | null;
      created_at: string;
    }>
  ).map((event) => ({
    id: event.id,
    eventType: event.event_type,
    actorId: event.actor_id,
    metadata: event.metadata ?? {},
    createdAt: event.created_at,
  }));

  return {
    onboarding,
    stages,
    events,
    linkedProfile,
  };
}

/**
 * Authenticated employee self-service onboarding reader.
 * Uses user-scoped Supabase RLS client strictly scoped to the signed-in employee.
 */
export async function getMyOnboardingState(
  profileId: string,
  authUserId: string,
): Promise<EmployeeSelfOnboardingState> {
  const supabase = await createSupabaseServerClient();

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id,employee_id,first_name,last_name,email,phone,location,bio,department,designation,role,employment_type,employment_status,account_status,joining_date,onboarding_id,auth_user_id",
    )
    .eq("id", profileId)
    .maybeSingle();

  if (profileError) {
    logServerError("onboarding.getMyProfile", profileError, {
      profile_id: profileId,
    });
    throw new ApiError(500, "Could not load your employee profile.");
  }

  if (!profileRow) {
    throw new ApiError(404, "Employee profile not found.");
  }

  let onboardingSummary: EmployeeSelfOnboardingState["onboarding"] = null;
  let events: OnboardingEventItem[] = [];
  let onboardingStatus: OnboardingStatus | null = null;
  let completedAt: string | null = null;

  // Query ONLY the onboarding record explicitly linked to this employee via
  // profiles.onboarding_id or onboarding_records.auth_user_id (never attach
  // unrelated records and never auto-create duplicates).
  const onboardingId = profileRow.onboarding_id as string | null;
  const onboardingQuery = onboardingId
    ? supabase
        .from("onboarding_records")
        .select("id,status,completed_at,updated_at")
        .eq("id", onboardingId)
        .maybeSingle()
    : supabase
        .from("onboarding_records")
        .select("id,status,completed_at,updated_at")
        .eq("auth_user_id", authUserId)
        .maybeSingle();

  const { data: onboardingRow } = await onboardingQuery;
  if (onboardingRow) {
    onboardingStatus = onboardingRow.status as OnboardingStatus;
    completedAt = (onboardingRow.completed_at as string | null) ?? null;
    onboardingSummary = {
      id: onboardingRow.id as string,
      status: onboardingStatus,
      completedAt: completedAt ?? undefined,
      updatedAt: onboardingRow.updated_at as string,
    };

    const { data: eventRows } = await supabase
      .from("onboarding_events")
      .select("id,event_type,actor_id,metadata,created_at")
      .eq("onboarding_id", onboardingRow.id as string)
      .order("created_at", { ascending: false })
      .limit(20);

    events = (
      (eventRows ?? []) as Array<{
        id: string;
        event_type: string;
        actor_id: string | null;
        metadata: Record<string, unknown> | null;
        created_at: string;
      }>
    ).map((event) => ({
      id: event.id,
      eventType: event.event_type,
      actorId: event.actor_id,
      metadata: event.metadata ?? {},
      createdAt: event.created_at,
    }));
  }

  const firstName = (profileRow.first_name as string | null) ?? "";
  const lastName = (profileRow.last_name as string | null) ?? "";
  const fullName = `${firstName} ${lastName}`.trim();
  const phone = (profileRow.phone as string | null) ?? "";
  const location = (profileRow.location as string | null) ?? "";
  const bio = (profileRow.bio as string | null) ?? "";
  const employeeId = (profileRow.employee_id as string | null) ?? "";
  const department = (profileRow.department as string | null) ?? "";
  const designation = (profileRow.designation as string | null) ?? "";
  const role = (profileRow.role as EmployeeRole | null) ?? "employee";
  const employmentType =
    (profileRow.employment_type as string | null) ?? "full-time";
  const employmentStatus =
    (profileRow.employment_status as string | null) ?? "active";
  const accountStatus = (profileRow.account_status as string | null) ?? "active";
  const joiningDate = (profileRow.joining_date as string | null) ?? "";

  // Only compute an onboarding checklist when the employee has a linked onboarding record.
  // Existing active employees created outside onboarding should not see a misleading incomplete checklist.
  const stages = onboardingSummary
    ? evaluateOnboardingStages({
        fullName,
        firstName,
        lastName,
        email: (profileRow.email as string | null) ?? "",
        phone,
        location,
        bio,
        employeeId,
        joiningDate,
        employmentType,
        role,
        department,
        designation,
        accountStatus,
        hasAuthUser: Boolean(profileRow.auth_user_id ?? authUserId),
        onboardingStatus,
        completedAt,
      })
    : null;

  return {
    onboardingState: onboardingSummary ? "linked" : "not_required",
    profile: {
      id: profileRow.id as string,
      employeeId,
      firstName,
      lastName,
      fullName,
      email: (profileRow.email as string | null) ?? "",
      phone,
      location,
      bio,
      department,
      designation,
      role,
      employmentType,
      employmentStatus,
      accountStatus,
      joiningDate,
    },
    onboarding: onboardingSummary,
    stages,
    events,
  };
}

/**
 * Authenticated employee self-service onboarding update.
 * Updates ONLY employee-permitted personal/contact fields via user-scoped RLS.
 * HR-controlled fields (employeeId, role, department, designation, status) are never touched.
 */
export async function updateMyOnboardingDetails(
  profileId: string,
  authUserId: string,
  role: EmployeeRole,
  input: EmployeeOnboardingSelfUpdateInput,
): Promise<EmployeeSelfOnboardingState> {
  const supabase = await createSupabaseServerClient();

  const { data: updatedProfile, error: updateError } = await supabase
    .from("profiles")
    .update({
      first_name: input.firstName.trim(),
      last_name: input.lastName.trim(),
      phone: input.phone.trim(),
      location: input.location.trim(),
      bio: input.bio.trim(),
    })
    .eq("id", profileId)
    .select("id,onboarding_id")
    .single();

  if (updateError || !updatedProfile) {
    logServerError("onboarding.selfUpdate", updateError, {
      profile_id: profileId,
    });
    throw new ApiError(500, "Could not save your onboarding details.");
  }

  await recordAuditLog({
    actorId: authUserId,
    actorRole: role,
    action: "onboarding.self_updated",
    targetType: "profile",
    targetId: profileId,
    metadata: {
      fields: ["first_name", "last_name", "phone", "location", "bio"],
      onboarding_id: updatedProfile.onboarding_id ?? null,
    },
  });

  const onboardingId = updatedProfile.onboarding_id as string | null;
  if (onboardingId) {
    await recordEvent(onboardingId, "onboarding.self_details_submitted", authUserId, {
      fields: ["first_name", "last_name", "phone", "location", "bio"],
    });
  }

  return getMyOnboardingState(profileId, authUserId);
}
