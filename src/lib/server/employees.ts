import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/server/api";
import { logServerError } from "@/lib/server/logging";
import { recordAuditLog } from "@/lib/server/audit";
import type { EmployeeCreateInput, EmployeeUpdateInput } from "@/lib/validation/employee";

export interface EmployeeDirectoryRecord {
  id: string;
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
  joiningDate: string | null;
  employmentType: string;
  employmentStatus: string;
  accountStatus: string;
  avatarUrl: string | null;
  location: string | null;
  workMode: string | null;
  createdAt: string;
  updatedAt: string;
}

function getAdmin() {
  return createSupabaseAdminClient();
}

interface ProfileRow {
    id: string;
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
    joining_date?: string | null;
    employment_type?: string | null;
    employment_status?: string | null;
    account_status?: string | null;
    phone?: string | null;
    avatar_url?: string | null;
    location?: string | null;
    work_mode?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    bio?: string | null;
  }

function mapProfile(row: ProfileRow): EmployeeDirectoryRecord {
  return {
    id: row.id,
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
    joiningDate: row.joining_date ?? null,
    employmentType: row.employment_type ?? "full-time",
    employmentStatus: row.employment_status ?? "active",
    accountStatus: row.account_status ?? "pending",
    avatarUrl: row.avatar_url ?? null,
    location: row.location ?? null,
    workMode: row.work_mode ?? "office",
    createdAt: row.created_at ? String(row.created_at) : "",
    updatedAt: row.updated_at ? String(row.updated_at) : "",
  };
}

async function nextProfileEmployeeId() {
  const admin = getAdmin();
  const { data, error } = await admin.rpc("next_profile_employee_id");
  if (error || typeof data !== "string") {
    logServerError("employees.nextEmployeeId", error);
    throw new ApiError(500, "Could not allocate employee ID.");
  }
  return data;
}

async function reserveProfileEmployeeId(employeeId: string) {
  const { error } = await getAdmin().rpc("reserve_profile_employee_id", { p_employee_id: employeeId });
  if (error) {
    logServerError("employees.reserveEmployeeId", error);
    throw new ApiError(500, "Could not reserve employee ID.");
  }
}

async function resolveDepartment(input: { departmentId?: string | null; department?: string }) {
  if (!input.departmentId && !input.department) return { departmentId: null as string | null, department: null as string | null };
  const admin = getAdmin();
  let query = admin.from("departments").select("id,name,is_active").limit(1);
  query = input.departmentId ? query.eq("id", input.departmentId) : query.ilike("name", input.department!);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(400, "Department not found.");
  if (data.is_active === false) throw new ApiError(400, "Department is inactive.");
  return { departmentId: data.id as string, department: data.name as string };
}

async function resolveDesignation(input: { designationId?: string | null; designation?: string; departmentId?: string | null }) {
  if (!input.designationId && !input.designation) return { designationId: null as string | null, designation: null as string | null };
  const admin = getAdmin();
  let query = admin.from("designations").select("id,name,is_active,department_id").limit(1);
  query = input.designationId ? query.eq("id", input.designationId) : query.ilike("name", input.designation!);
  if (input.departmentId) query = query.eq("department_id", input.departmentId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(400, "Designation not found.");
  if (data.is_active === false) throw new ApiError(400, "Designation is inactive.");
  return { designationId: data.id as string, designation: data.name as string };
}
export async function listEmployees(params: {
  q?: string;
  departmentId?: string;
  designationId?: string;
  status?: string;
  limit?: number;
  offset?: number;
}) {
  const admin = getAdmin();
  let query = admin
    .from("profiles")
    .select("*", { count: "exact" })
    .neq("employment_status", "archived")
    .order("updated_at", { ascending: false });

  if (params.q) {
    const q = params.q.replace(/[%_]/g, "");
    query = query.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,employee_id.ilike.%${q}%`);
  }
  if (params.departmentId) query = query.eq("department_id", params.departmentId);
  if (params.designationId) query = query.eq("designation_id", params.designationId);
  if (params.status) query = query.eq("employment_status", params.status);
  const limit = Math.min(Math.max(params.limit ?? 25, 1), 100);
  const offset = Math.max(params.offset ?? 0, 0);
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { employees: (data ?? []).map(mapProfile), count: count ?? 0, limit, offset };
}

export async function getEmployeeById(id: string) {
  const admin = getAdmin();
  const { data, error } = await admin.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Employee not found.");
  return mapProfile(data);
}

export async function createEmployee(input: EmployeeCreateInput, actorId: string) {
  const admin = getAdmin();
  const employeeId = input.employeeId?.trim() || await nextProfileEmployeeId();
  if (input.employeeId?.trim()) await reserveProfileEmployeeId(employeeId);

  const dept = await resolveDepartment({ departmentId: input.departmentId, department: input.department });
  const desig = await resolveDesignation({ designationId: input.designationId, designation: input.designation, departmentId: dept.departmentId });

  const payload: Record<string, unknown> = {
    employee_id: employeeId,
    first_name: input.firstName,
    last_name: input.lastName,
    email: input.email,
    phone: input.phone ?? "",
    role: input.role,
    department: dept.department,
    designation: desig.designation,
    department_id: dept.departmentId,
    designation_id: desig.designationId,
    manager_id: input.managerId ?? null,
    joining_date: input.joiningDate ?? null,
    employment_type: input.employmentType,
    employment_status: input.employmentStatus,
    account_status: input.accountStatus,
    work_mode: input.workMode,
    location: input.location ?? "",
    bio: input.bio ?? "",
    onboarding_id: input.onboardingId ?? null,
  };

  const { data, error } = await admin.from("profiles").insert(payload).select("*").single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") throw new ApiError(409, "Employee ID or email already exists.");
    throw error;
  }
  await recordAuditLog({ actorId, actorRole: "admin", action: "employee.created", targetType: "profile", targetId: data.id, metadata: { employee_id: employeeId } });
  return mapProfile(data);
}
export async function updateEmployee(id: string, input: EmployeeUpdateInput, actorId: string) {
  const admin = getAdmin();
  const existing = await getEmployeeById(id);
  const dept = input.departmentId !== undefined || input.department !== undefined
    ? await resolveDepartment({ departmentId: input.departmentId ?? existing.departmentId, department: input.department ?? existing.department ?? undefined })
    : { departmentId: existing.departmentId, department: existing.department };
  const desig = input.designationId !== undefined || input.designation !== undefined
    ? await resolveDesignation({ designationId: input.designationId ?? existing.designationId, designation: input.designation ?? existing.designation ?? undefined, departmentId: dept.departmentId })
    : { designationId: existing.designationId, designation: existing.designation };

  const payload: Record<string, unknown> = {};
  const set = (k: string, v: unknown) => { if (v !== undefined) payload[k] = v; };
  set("first_name", input.firstName);
  set("last_name", input.lastName);
  set("email", input.email);
  set("phone", input.phone);
  if (input.employeeId !== undefined) {
    const employeeId = input.employeeId.trim();
    if (employeeId) { await reserveProfileEmployeeId(employeeId); payload.employee_id = employeeId; }
  }
  set("role", input.role);
  set("manager_id", input.managerId === null ? null : input.managerId);
  set("joining_date", input.joiningDate === null ? null : input.joiningDate);
  set("employment_type", input.employmentType);
  set("employment_status", input.employmentStatus);
  set("account_status", input.accountStatus);
  set("work_mode", input.workMode);
  set("location", input.location);
  set("bio", input.bio);
  payload.department_id = dept.departmentId;
  payload.department = dept.department;
  payload.designation_id = desig.designationId;
  payload.designation = desig.designation;
  if (input.employmentStatus === "archived") payload.archived_at = new Date().toISOString();
  if (input.employmentStatus && input.employmentStatus !== "archived") payload.archived_at = null;

  const { data, error } = await admin.from("profiles").update(payload).eq("id", id).select("*").single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") throw new ApiError(409, "Employee ID or email already exists.");
    throw error;
  }
  await recordAuditLog({ actorId, actorRole: "admin", action: "employee.updated", targetType: "profile", targetId: id, metadata: { fields: Object.keys(payload) } });
  return mapProfile(data);
}

export async function archiveEmployee(id: string, actorId: string) {
  return updateEmployee(id, { employmentStatus: "archived", accountStatus: "disabled" }, actorId);
}
