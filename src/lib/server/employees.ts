import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/server/api";
import { logServerError } from "@/lib/server/logging";
import { recordAuditLog } from "@/lib/server/audit";
import type { EmployeeStatus } from "@/types";
import type { EmailDispatchResult } from "@/types/onboarding";
import {
  uuidSchema,
  type EmployeeCreateInput,
  type EmployeeListQuery,
  type EmployeeUpdateInput,
} from "@/lib/validation/employee";

export interface EmployeeDirectoryRecord {
  id: string;
  authUserId: string | null;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: "admin" | "manager" | "employee";
  department: string | null;
  designation: string | null;
  departmentId: string | null;
  designationId: string | null;
  managerId: string | null;
  onboardingId: string | null;
  joiningDate: string | null;
  employmentType: string;
  employmentStatus: string;
  accountStatus: string;
  archivedAt: string | null;
  avatarUrl: string | null;
  location: string | null;
  workMode: string | null;
  bio: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamDirectoryMember {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  designation: string;
  department: string;
  role: "admin" | "manager" | "employee";
  status: EmployeeStatus;
  employmentStatus: string;
  location: string;
  workMode: string;
  skills: string[];
  joinDate: string;
  avatarUrl: string;
}

interface ProfileRow {
  id: string;
  auth_user_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  employee_id?: string | null;
  role?: string | null;
  department?: string | null;
  designation?: string | null;
  department_id?: string | null;
  designation_id?: string | null;
  manager_id?: string | null;
  onboarding_id?: string | null;
  joining_date?: string | null;
  employment_type?: string | null;
  employment_status?: string | null;
  account_status?: string | null;
  archived_at?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  location?: string | null;
  work_mode?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  bio?: string | null;
}

function getAdmin() {
  return createSupabaseAdminClient();
}

function assertValidUuid(value: string, label: string) {
  if (!uuidSchema.safeParse(value).success) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function escapeIlikeExact(value: string) {
  return value.trim().replace(/[\\%_]/g, "\\$&");
}

export function mapProfile(row: ProfileRow): EmployeeDirectoryRecord {
  return {
    id: row.id,
    authUserId: row.auth_user_id ?? null,
    employeeId: row.employee_id ?? null,
    firstName: row.first_name ?? "",
    lastName: row.last_name ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    role: (row.role ?? "employee") as "admin" | "manager" | "employee",
    department: row.department ?? null,
    designation: row.designation ?? null,
    departmentId: row.department_id ?? null,
    designationId: row.designation_id ?? null,
    managerId: row.manager_id ?? null,
    onboardingId: row.onboarding_id ?? null,
    joiningDate: row.joining_date ?? null,
    employmentType: row.employment_type ?? "full-time",
    employmentStatus: row.employment_status ?? "active",
    accountStatus: row.account_status ?? "pending",
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    avatarUrl: row.avatar_url ?? null,
    location: row.location ?? null,
    workMode: row.work_mode ?? "office",
    bio: row.bio ?? "",
    createdAt: row.created_at ? String(row.created_at) : "",
    updatedAt: row.updated_at ? String(row.updated_at) : "",
  };
}

export function mapEmploymentToPresenceStatus(
  employmentStatus?: string | null,
  accountStatus?: string | null,
): EmployeeStatus {
  if (employmentStatus === "on_leave") return "on-leave";
  if (employmentStatus === "inactive" || employmentStatus === "archived") {
    return "offline";
  }
  if (accountStatus === "active") return "online";
  return "away";
}

export function mapTeamDirectoryMember(row: ProfileRow): TeamDirectoryMember {
  return {
    id: row.id,
    employeeId: row.employee_id ?? "",
    firstName: row.first_name ?? "",
    lastName: row.last_name ?? "",
    designation: row.designation?.trim() || "Team member",
    department: row.department?.trim() || "Unassigned",
    role: (row.role ?? "employee") as "admin" | "manager" | "employee",
    status: mapEmploymentToPresenceStatus(
      row.employment_status,
      row.account_status,
    ),
    employmentStatus: row.employment_status ?? "active",
    location: row.location?.trim() || "Remote",
    workMode: row.work_mode ?? "office",
    skills: [],
    joinDate: row.joining_date ?? "",
    avatarUrl: row.avatar_url ?? "",
  };
}

export async function nextEmployeeId() {
  const admin = getAdmin();
  const { data, error } = await admin.rpc("next_employee_id");
  if (error || typeof data !== "string" || !data.trim()) {
    logServerError("employees.nextEmployeeId", error);
    throw new ApiError(500, "Could not allocate employee ID.");
  }
  return data;
}

export async function reserveEmployeeId(employeeId: string) {
  const { error } = await getAdmin().rpc("reserve_employee_id", {
    p_employee_id: employeeId,
  });
  if (error) {
    logServerError("employees.reserveEmployeeId", error);
    throw new ApiError(500, "Could not reserve employee ID.");
  }
}

async function assertEmployeeIdAvailable(
  employeeId: string,
  options?: { excludeProfileId?: string; allowOnboardingId?: string | null },
) {
  const admin = getAdmin();
  let profileQuery = admin
    .from("profiles")
    .select("id")
    .eq("employee_id", employeeId)
    .limit(1);
  if (options?.excludeProfileId) {
    profileQuery = profileQuery.neq("id", options.excludeProfileId);
  }
  const { data: existingProfile, error: profileError } =
    await profileQuery.maybeSingle();
  if (profileError) throw profileError;
  if (existingProfile) {
    throw new ApiError(409, "Employee ID is already assigned to another employee.");
  }

  let onboardingQuery = admin
    .from("onboarding_records")
    .select("id")
    .eq("employee_id", employeeId)
    .limit(1);
  if (options?.allowOnboardingId) {
    onboardingQuery = onboardingQuery.neq("id", options.allowOnboardingId);
  }
  const { data: existingOnboarding, error: onboardingError } =
    await onboardingQuery.maybeSingle();
  if (onboardingError) throw onboardingError;
  if (existingOnboarding) {
    throw new ApiError(
      409,
      "Employee ID is already reserved by an onboarding record.",
    );
  }
}

async function resolveDepartment(input: {
  departmentId?: string | null;
  department?: string | null;
}) {
  const trimmedName = input.department?.trim() ?? "";
  if (!input.departmentId && !trimmedName) {
    return {
      departmentId: null as string | null,
      department: null as string | null,
    };
  }

  const admin = getAdmin();
  let query = admin.from("departments").select("id,name,is_active").limit(1);
  query = input.departmentId
    ? query.eq("id", input.departmentId)
    : query.ilike("name", escapeIlikeExact(trimmedName));

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(400, "Department not found.");
  if (data.is_active === false) {
    throw new ApiError(400, "Department is inactive.");
  }
  return { departmentId: data.id as string, department: data.name as string };
}

async function resolveDesignation(input: {
  designationId?: string | null;
  designation?: string | null;
  departmentId?: string | null;
}) {
  const trimmedName = input.designation?.trim() ?? "";
  if (!input.designationId && !trimmedName) {
    return {
      designationId: null as string | null,
      designation: null as string | null,
      inferredDepartmentId: null as string | null,
    };
  }

  const admin = getAdmin();

  if (input.designationId) {
    const { data, error } = await admin
      .from("designations")
      .select("id,name,is_active,department_id")
      .eq("id", input.designationId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(400, "Designation not found.");
    if (data.is_active === false) {
      throw new ApiError(400, "Designation is inactive.");
    }
    if (
      data.department_id &&
      input.departmentId &&
      data.department_id !== input.departmentId
    ) {
      throw new ApiError(
        400,
        "Designation does not belong to the selected department.",
      );
    }
    return {
      designationId: data.id as string,
      designation: data.name as string,
      inferredDepartmentId: (data.department_id as string | null) ?? null,
    };
  }

  const { data: matches, error } = await admin
    .from("designations")
    .select("id,name,is_active,department_id")
    .ilike("name", escapeIlikeExact(trimmedName));
  if (error) throw error;

  const rows = (matches ?? []) as Array<{
    id: string;
    name: string;
    is_active: boolean | null;
    department_id: string | null;
  }>;

  if (rows.length === 0) {
    throw new ApiError(400, "Designation not found.");
  }

  if (input.departmentId) {
    const departmentMatch =
      rows.find((row) => row.department_id === input.departmentId) ??
      rows.find((row) => row.department_id === null);
    if (!departmentMatch) {
      throw new ApiError(
        400,
        "Designation does not belong to the selected department.",
      );
    }
    if (departmentMatch.is_active === false) {
      throw new ApiError(400, "Designation is inactive.");
    }
    return {
      designationId: departmentMatch.id,
      designation: departmentMatch.name,
      inferredDepartmentId: departmentMatch.department_id,
    };
  }

  const activeRows = rows.filter((row) => row.is_active !== false);
  if (activeRows.length === 0) {
    throw new ApiError(400, "Designation is inactive.");
  }
  if (activeRows.length > 1) {
    throw new ApiError(
      400,
      "Designation exists in multiple departments. Specify a department.",
    );
  }

  return {
    designationId: activeRows[0].id,
    designation: activeRows[0].name,
    inferredDepartmentId: activeRows[0].department_id,
  };
}

async function validateManager(
  managerId?: string | null,
  selfProfileId?: string,
) {
  if (!managerId) return null;
  if (selfProfileId && managerId === selfProfileId) {
    throw new ApiError(400, "An employee cannot be their own reporting manager.");
  }
  const { data, error } = await getAdmin()
    .from("profiles")
    .select("id,employment_status")
    .eq("id", managerId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.employment_status === "archived") {
    throw new ApiError(400, "Reporting manager not found.");
  }
  return data.id as string;
}

async function validateOnboardingLink(
  onboardingId?: string | null,
  excludeProfileId?: string,
) {
  if (!onboardingId) return null;
  const admin = getAdmin();
  const { data: onboarding, error: onboardingError } = await admin
    .from("onboarding_records")
    .select("id")
    .eq("id", onboardingId)
    .maybeSingle();
  if (onboardingError) throw onboardingError;
  if (!onboarding) {
    throw new ApiError(400, "Onboarding record not found.");
  }

  let linkQuery = admin
    .from("profiles")
    .select("id")
    .eq("onboarding_id", onboardingId)
    .limit(1);
  if (excludeProfileId) {
    linkQuery = linkQuery.neq("id", excludeProfileId);
  }
  const { data: linkedProfile, error: linkError } =
    await linkQuery.maybeSingle();
  if (linkError) throw linkError;
  if (linkedProfile) {
    throw new ApiError(
      409,
      "Onboarding record is already linked to another employee.",
    );
  }
  return onboarding.id as string;
}

export async function listEmployees(params: Partial<EmployeeListQuery>) {
  const admin = getAdmin();
  let query = admin
    .from("profiles")
    .select("*", { count: "exact" })
    .order("updated_at", { ascending: false });

  if (params.status) {
    query = query.eq("employment_status", params.status);
  } else if (!params.includeArchived) {
    query = query.neq("employment_status", "archived");
  }

  if (params.accountStatus) {
    query = query.eq("account_status", params.accountStatus);
  }

  if (params.q) {
    const q = params.q.replace(/[%_,()]/g, "").trim();
    if (q) {
      query = query.or(
        `first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,employee_id.ilike.%${q}%`,
      );
    }
  }
  if (params.departmentId) query = query.eq("department_id", params.departmentId);
  if (params.designationId)
    query = query.eq("designation_id", params.designationId);

  const limit = Math.min(Math.max(params.limit ?? 25, 1), 100);
  const offset = Math.max(params.offset ?? 0, 0);
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return {
    employees: ((data ?? []) as ProfileRow[]).map(mapProfile),
    count: count ?? 0,
    limit,
    offset,
  };
}

export async function listTeamDirectory(): Promise<TeamDirectoryMember[]> {
  const admin = getAdmin();
  const { data, error } = await admin
    .from("profiles")
    .select(
      "id,employee_id,first_name,last_name,designation,department,role,employment_status,account_status,location,work_mode,joining_date,avatar_url",
    )
    .neq("employment_status", "archived")
    .order("first_name", { ascending: true })
    .order("last_name", { ascending: true });

  if (error) throw error;
  return ((data ?? []) as ProfileRow[]).map(mapTeamDirectoryMember);
}

export async function getEmployeeById(id: string) {
  assertValidUuid(id, "employee ID");
  const admin = getAdmin();
  const { data, error } = await admin
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Employee not found.");
  return mapProfile(data as ProfileRow);
}

export async function createEmployee(
  input: EmployeeCreateInput,
  actorId: string,
) {
  const admin = getAdmin();
  const normalizedEmail = input.email.trim().toLowerCase();

  let dept = await resolveDepartment({
    departmentId: input.departmentId,
    department: input.department,
  });
  const desig = await resolveDesignation({
    designationId: input.designationId,
    designation: input.designation,
    departmentId: dept.departmentId,
  });

  if (!dept.departmentId && desig.inferredDepartmentId) {
    dept = await resolveDepartment({
      departmentId: desig.inferredDepartmentId,
    });
  }

  const managerId = await validateManager(input.managerId);
  const onboardingId = await validateOnboardingLink(input.onboardingId);

  const { data: duplicateEmail, error: emailError } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", escapeIlikeExact(normalizedEmail))
    .limit(1)
    .maybeSingle();
  if (emailError) throw emailError;
  if (duplicateEmail) {
    throw new ApiError(409, "An employee with this email already exists.");
  }

  const customEmployeeId = input.employeeId?.trim() ?? "";
  let employeeId: string;
  if (customEmployeeId) {
    await assertEmployeeIdAvailable(customEmployeeId, {
      allowOnboardingId: onboardingId,
    });
    await reserveEmployeeId(customEmployeeId);
    employeeId = customEmployeeId;
  } else {
    employeeId = await nextEmployeeId();
  }

  const payload: Record<string, unknown> = {
    auth_user_id: null,
    employee_id: employeeId,
    first_name: input.firstName,
    last_name: input.lastName,
    email: normalizedEmail,
    phone: input.phone ?? "",
    role: input.role,
    department: dept.department,
    designation: desig.designation,
    department_id: dept.departmentId,
    designation_id: desig.designationId,
    manager_id: managerId,
    joining_date: input.joiningDate ?? null,
    employment_type: input.employmentType,
    employment_status: input.employmentStatus,
    account_status: input.accountStatus,
    work_mode: input.workMode,
    location: input.location ?? "",
    bio: input.bio ?? "",
    onboarding_id: onboardingId,
    archived_at:
      input.employmentStatus === "archived" ? new Date().toISOString() : null,
  };

  const { data, error } = await admin
    .from("profiles")
    .insert(payload)
    .select("*")
    .single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") {
      throw new ApiError(409, "Employee ID or email already exists.");
    }
    throw error;
  }

  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "employee.created",
    targetType: "profile",
    targetId: data.id,
    metadata: { employee_id: employeeId },
  });

  return mapProfile(data as ProfileRow);
}

export function resolveRestoredAccountStatus(existing: {
  authUserId: string | null;
}): "active" | "pending" {
  return existing.authUserId ? "active" : "pending";
}

export async function updateEmployee(
  id: string,
  input: EmployeeUpdateInput,
  actorId: string,
) {
  assertValidUuid(id, "employee ID");
  const admin = getAdmin();
  const existing = await getEmployeeById(id);

  const isSelf = existing.authUserId === actorId || existing.id === actorId;
  if (isSelf) {
    if (input.role !== undefined && input.role !== "admin") {
      throw new ApiError(409, "You cannot remove your own admin role.");
    }
    if (input.accountStatus === "disabled") {
      throw new ApiError(409, "You cannot disable your own account.");
    }
    if (input.employmentStatus === "archived") {
      throw new ApiError(409, "You cannot archive your own account.");
    }
  }

  const departmentChanged =
    input.departmentId !== undefined || input.department !== undefined;
  const designationChanged =
    input.designationId !== undefined || input.designation !== undefined;

  let dept = departmentChanged
    ? input.departmentId === null && input.department === undefined
      ? { departmentId: null, department: null }
      : await resolveDepartment({
          departmentId:
            input.departmentId !== undefined ? input.departmentId : undefined,
          department:
            input.departmentId === undefined ? input.department : undefined,
        })
    : { departmentId: existing.departmentId, department: existing.department };

  let desig: {
    designationId: string | null;
    designation: string | null;
    inferredDepartmentId: string | null;
  };

  if (designationChanged) {
    if (input.designationId === null && input.designation === undefined) {
      desig = {
        designationId: null,
        designation: null,
        inferredDepartmentId: null,
      };
    } else {
      desig = await resolveDesignation({
        designationId:
          input.designationId !== undefined ? input.designationId : undefined,
        designation:
          input.designationId === undefined ? input.designation : undefined,
        departmentId: dept.departmentId,
      });
    }
  } else if (departmentChanged && existing.designationId) {
    // Re-validate existing designation against the newly selected department
    desig = await resolveDesignation({
      designationId: existing.designationId,
      departmentId: dept.departmentId,
    });
  } else {
    desig = {
      designationId: existing.designationId,
      designation: existing.designation,
      inferredDepartmentId: null,
    };
  }

  if (!dept.departmentId && desig.inferredDepartmentId) {
    dept = await resolveDepartment({
      departmentId: desig.inferredDepartmentId,
    });
  }

  const payload: Record<string, unknown> = {};
  const set = (key: string, value: unknown) => {
    if (value !== undefined) payload[key] = value;
  };

  set("first_name", input.firstName);
  set("last_name", input.lastName);

  if (input.email !== undefined) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existingEmail = existing.email.trim().toLowerCase();
    if (normalizedEmail !== existingEmail) {
      if (existing.authUserId) {
        throw new ApiError(
          409,
          "Email cannot be changed after an employee account is linked to Supabase Auth.",
        );
      }
      const { data: duplicateEmail, error: emailError } = await admin
        .from("profiles")
        .select("id")
        .ilike("email", escapeIlikeExact(normalizedEmail))
        .neq("id", id)
        .limit(1)
        .maybeSingle();
      if (emailError) throw emailError;
      if (duplicateEmail) {
        throw new ApiError(409, "An employee with this email already exists.");
      }
      payload.email = normalizedEmail;
    }
  }

  set("phone", input.phone);

  if (input.employeeId !== undefined) {
    const employeeId = input.employeeId.trim();
    if (employeeId && employeeId !== existing.employeeId) {
      await assertEmployeeIdAvailable(employeeId, {
        excludeProfileId: id,
        allowOnboardingId: input.onboardingId ?? existing.onboardingId,
      });
      await reserveEmployeeId(employeeId);
      payload.employee_id = employeeId;
    }
  }

  set("role", input.role);

  if (input.managerId !== undefined) {
    payload.manager_id = await validateManager(input.managerId, id);
  }

  if (input.onboardingId !== undefined) {
    payload.onboarding_id = await validateOnboardingLink(
      input.onboardingId,
      id,
    );
  }

  set("joining_date", input.joiningDate);
  set("employment_type", input.employmentType);
  set("employment_status", input.employmentStatus);

  if (input.accountStatus === "active" && !existing.authUserId) {
    throw new ApiError(
      409,
      "Cannot mark account as active before the employee has activated their Supabase Auth login.",
    );
  }

  if (input.accountStatus !== undefined) {
    payload.account_status = input.accountStatus;
  } else if (
    existing.employmentStatus === "archived" &&
    input.employmentStatus !== undefined &&
    input.employmentStatus !== "archived"
  ) {
    payload.account_status = resolveRestoredAccountStatus(existing);
  } else if (input.employmentStatus === "archived") {
    payload.account_status = "disabled";
  }

  set("work_mode", input.workMode);
  set("location", input.location);
  set("bio", input.bio);

  if (departmentChanged || (!existing.departmentId && dept.departmentId)) {
    payload.department_id = dept.departmentId;
    payload.department = dept.department;
  }
  if (designationChanged || departmentChanged) {
    payload.designation_id = desig.designationId;
    payload.designation = desig.designation;
  }

  if (input.employmentStatus === "archived") {
    payload.archived_at = new Date().toISOString();
  } else if (input.employmentStatus !== undefined) {
    payload.archived_at = null;
  }

  if (Object.keys(payload).length === 0) {
    return existing;
  }

  const { data, error } = await admin
    .from("profiles")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") {
      throw new ApiError(409, "Employee ID or email already exists.");
    }
    throw error;
  }

  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "employee.updated",
    targetType: "profile",
    targetId: id,
    metadata: { fields: Object.keys(payload) },
  });

  return mapProfile(data as ProfileRow);
}

export async function archiveEmployee(id: string, actorId: string) {
  assertValidUuid(id, "employee ID");
  const existing = await getEmployeeById(id);
  if (existing.authUserId === actorId || existing.id === actorId) {
    throw new ApiError(409, "You cannot archive your own account.");
  }
  return updateEmployee(
    id,
    { employmentStatus: "archived", accountStatus: "disabled" },
    actorId,
  );
}

export async function reactivateEmployee(id: string, actorId: string) {
  assertValidUuid(id, "employee ID");
  const existing = await getEmployeeById(id);
  return updateEmployee(
    id,
    {
      employmentStatus: "active",
      accountStatus: resolveRestoredAccountStatus(existing),
    },
    actorId,
  );
}

export async function inviteEmployeeAccount(
  id: string,
  actorId: string,
  redirectTo: string,
  options?: { resend?: boolean },
): Promise<{
  ok: true;
  resent: boolean;
  employee: EmployeeDirectoryRecord;
  email: EmailDispatchResult;
}> {
  assertValidUuid(id, "employee ID");
  const employee = await getEmployeeById(id);

  if (!employee.email.trim()) {
    throw new ApiError(400, "Employee email address is required to send an invitation.");
  }
  if (employee.employmentStatus === "archived") {
    throw new ApiError(409, "Archived employee cannot be invited.");
  }
  if (employee.accountStatus === "disabled") {
    throw new ApiError(409, "Disabled employee account cannot be invited.");
  }
  if (employee.accountStatus === "active") {
    throw new ApiError(409, "Employee account is already active.");
  }

  const admin = getAdmin();
  const isResendRequest = Boolean(options?.resend);

  // If the employee is already linked to a Supabase Auth user, handle resend securely
  // without creating a duplicate Auth user or a duplicate profile.
  if (employee.authUserId) {
    if (!isResendRequest) {
      throw new ApiError(
        409,
        "An account invitation has already been sent for this employee. Use resend to send a fresh link.",
      );
    }

    const { data: existingAuth, error: authLookupError } =
      await admin.auth.admin.getUserById(employee.authUserId);

    if (authLookupError || !existingAuth?.user) {
      logServerError("employee.inviteResendLookup", authLookupError, {
        profile_id: employee.id,
      });
      throw new ApiError(
        409,
        "The linked authentication account could not be found. Please contact an administrator to relink this profile.",
      );
    }

    const authEmail = existingAuth.user.email?.trim().toLowerCase() ?? "";
    const profileEmail = employee.email.trim().toLowerCase();
    if (authEmail && authEmail !== profileEmail) {
      throw new ApiError(
        409,
        "The employee's email does not match their linked authentication account.",
      );
    }

    const { error: resetError } = await admin.auth.resetPasswordForEmail(
      profileEmail,
      { redirectTo },
    );

    if (resetError) {
      logServerError("employee.inviteResend", resetError, {
        profile_id: employee.id,
      });
      throw new ApiError(
        502,
        "Could not resend the account setup link. Please try again shortly.",
      );
    }

    let currentEmployee = employee;
    if (employee.accountStatus !== "invited") {
      const { data: updatedRow, error: statusError } = await admin
        .from("profiles")
        .update({ account_status: "invited" })
        .eq("id", employee.id)
        .select("*")
        .single();
      if (!statusError && updatedRow) {
        currentEmployee = mapProfile(updatedRow as ProfileRow);
      }
    }

    await recordAuditLog({
      actorId,
      actorRole: "admin",
      action: "employee.invite_resent",
      targetType: "profile",
      targetId: employee.id,
      metadata: { status: "sent", resend: true },
    });

    return {
      ok: true,
      resent: true,
      employee: currentEmployee,
      email: {
        status: "sent",
        message: `Fresh account setup link sent to ${employee.email}.`,
      },
    };
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(
    employee.email,
    {
      redirectTo,
      data: {
        first_name: employee.firstName,
        last_name: employee.lastName,
        employee_profile_id: employee.id,
        ...(employee.onboardingId
          ? { onboarding_id: employee.onboardingId }
          : {}),
      },
    },
  );

  if (error || !data.user?.id) {
    const errorMessage = error?.message?.toLowerCase() ?? "";
    if (
      errorMessage.includes("already been registered") ||
      errorMessage.includes("already registered") ||
      errorMessage.includes("already exists")
    ) {
      throw new ApiError(
        409,
        "An authentication account already exists for this email address.",
      );
    }
    logServerError("employee.invite", error, { profile_id: employee.id });
    throw new ApiError(502, "Could not send invitation.");
  }

  const authUserId = data.user.id;

  const { data: updatedRow, error: linkError } = await admin
    .from("profiles")
    .update({
      auth_user_id: authUserId,
      account_status: "invited",
    })
    .eq("id", employee.id)
    .select("*")
    .single();

  if (linkError || !updatedRow) {
    logServerError("employee.inviteLinkProfile", linkError, {
      profile_id: employee.id,
    });
    throw new ApiError(
      500,
      "Account invitation was sent, but profile linkage failed.",
    );
  }

  if (employee.onboardingId) {
    const { data: onboardingRow } = await admin
      .from("onboarding_records")
      .select("id,status")
      .eq("id", employee.onboardingId)
      .maybeSingle();

    if (onboardingRow) {
      const nextStatus =
        onboardingRow.status === "OFFER_ACCEPTED" ||
        onboardingRow.status === "WELCOME_SENT"
          ? "ACCOUNT_PENDING"
          : onboardingRow.status;

      const { error: syncError } = await admin
        .from("onboarding_records")
        .update({
          auth_user_id: authUserId,
          status: nextStatus,
        })
        .eq("id", employee.onboardingId);

      if (syncError) {
        logServerError("employee.inviteSyncOnboarding", syncError, {
          profile_id: employee.id,
          onboarding_id: employee.onboardingId,
        });
      }
    }
  }

  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "employee.invited",
    targetType: "profile",
    targetId: employee.id,
    metadata: { status: "sent", resend: false },
  });

  return {
    ok: true,
    resent: false,
    employee: mapProfile(updatedRow as ProfileRow),
    email: {
      status: "sent",
      message: `Account invitation sent to ${employee.email}.`,
    },
  };
}

export async function activateAuthenticatedEmployeeAccount(
  authUserId: string,
): Promise<{
  ok: true;
  activated: boolean;
  employee: EmployeeDirectoryRecord;
}> {
  assertValidUuid(authUserId, "user ID");
  const admin = getAdmin();

  const { data: existingRow, error: lookupError } = await admin
    .from("profiles")
    .select("*")
    .eq("auth_user_id", authUserId)
    .limit(1)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (!existingRow) {
    throw new ApiError(404, "Employee profile not found for this account.");
  }

  const profile = mapProfile(existingRow as ProfileRow);

  if (
    profile.employmentStatus === "archived" ||
    profile.accountStatus === "disabled"
  ) {
    throw new ApiError(403, "This employee account is inactive or disabled.");
  }

  // Idempotent: already active accounts (including active admins) are never modified.
  if (profile.accountStatus === "active") {
    return {
      ok: true,
      activated: false,
      employee: profile,
    };
  }

  if (
    profile.accountStatus !== "invited" &&
    profile.accountStatus !== "pending"
  ) {
    throw new ApiError(
      409,
      `Account in status "${profile.accountStatus}" cannot be activated.`,
    );
  }

  const { data: updatedRow, error: updateError } = await admin
    .from("profiles")
    .update({ account_status: "active" })
    .eq("id", profile.id)
    .eq("auth_user_id", authUserId)
    .select("*")
    .single();

  if (updateError || !updatedRow) {
    logServerError("employee.activate", updateError, {
      profile_id: profile.id,
    });
    throw new ApiError(500, "Could not activate employee account.");
  }

  await recordAuditLog({
    actorId: authUserId,
    actorRole: profile.role,
    action: "employee.activated",
    targetType: "profile",
    targetId: profile.id,
    metadata: {
      previous_status: profile.accountStatus,
      account_status: "active",
    },
  });

  // Keep linked onboarding record consistent when an invited account activates
  const linkedOnboardingId = (updatedRow as ProfileRow).onboarding_id;
  if (linkedOnboardingId) {
    const { data: advancedOnboarding, error: onboardingSyncError } = await admin
      .from("onboarding_records")
      .update({
        status: "PROFILE_SETUP",
        auth_user_id: authUserId,
      })
      .eq("id", linkedOnboardingId)
      .eq("status", "ACCOUNT_PENDING")
      .select("id")
      .maybeSingle();

    if (onboardingSyncError) {
      logServerError("employee.activateOnboardingSync", onboardingSyncError, {
        profile_id: profile.id,
        onboarding_id: linkedOnboardingId,
      });
    } else if (advancedOnboarding) {
      await admin.from("onboarding_events").insert({
        onboarding_id: linkedOnboardingId,
        event_type: "onboarding.account_activated",
        actor_id: authUserId,
        metadata: {
          from: "ACCOUNT_PENDING",
          to: "PROFILE_SETUP",
        },
      });
    }
  }

  return {
    ok: true,
    activated: true,
    employee: mapProfile(updatedRow as ProfileRow),
  };
}
