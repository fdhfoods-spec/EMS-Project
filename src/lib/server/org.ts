import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/server/api";
import { recordAuditLog } from "@/lib/server/audit";
import {
  uuidSchema,
  type DepartmentInput,
  type DepartmentUpdateInput,
  type DesignationInput,
  type DesignationUpdateInput,
} from "@/lib/validation/employee";

export interface DepartmentRecord {
  id: string;
  name: string;
  description: string;
  headProfileId: string | null;
  headProfile: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  isActive: boolean;
  employeeCount: number;
  designationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DesignationRecord {
  id: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  description: string;
  isActive: boolean;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

interface DepartmentRow {
  id: string;
  name: string;
  description?: string | null;
  head_profile_id?: string | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
  profiles?: {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
  } | null;
}

interface DesignationRow {
  id: string;
  name: string;
  department_id?: string | null;
  description?: string | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
  departments?: {
    id: string;
    name: string;
  } | null;
}

function getAdmin() {
  return createSupabaseAdminClient();
}

function assertValidUuid(value: string, label: string) {
  if (!uuidSchema.safeParse(value).success) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function escapeIlikeExact(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function mapDepartment(
  row: DepartmentRow,
  counts?: { employeeCount?: number; designationCount?: number },
): DepartmentRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    headProfileId: row.head_profile_id ?? null,
    headProfile: row.profiles
      ? {
          id: row.profiles.id,
          firstName: row.profiles.first_name ?? "",
          lastName: row.profiles.last_name ?? "",
          email: row.profiles.email ?? "",
        }
      : null,
    isActive: row.is_active !== false,
    employeeCount: counts?.employeeCount ?? 0,
    designationCount: counts?.designationCount ?? 0,
    createdAt: row.created_at ? String(row.created_at) : "",
    updatedAt: row.updated_at ? String(row.updated_at) : "",
  };
}

function mapDesignation(
  row: DesignationRow,
  employeeCount = 0,
): DesignationRecord {
  return {
    id: row.id,
    name: row.name,
    departmentId: row.department_id ?? null,
    departmentName: row.departments?.name ?? null,
    description: row.description ?? "",
    isActive: row.is_active !== false,
    employeeCount,
    createdAt: row.created_at ? String(row.created_at) : "",
    updatedAt: row.updated_at ? String(row.updated_at) : "",
  };
}

async function fetchDepartmentUsageCounts() {
  const admin = getAdmin();
  const [profileRes, designationRes] = await Promise.all([
    admin
      .from("profiles")
      .select("department_id")
      .neq("employment_status", "archived")
      .not("department_id", "is", null),
    admin
      .from("designations")
      .select("department_id")
      .not("department_id", "is", null),
  ]);

  if (profileRes.error) throw profileRes.error;
  if (designationRes.error) throw designationRes.error;

  const employeeCounts = new Map<string, number>();
  for (const row of (profileRes.data ?? []) as Array<{
    department_id: string | null;
  }>) {
    if (row.department_id) {
      employeeCounts.set(
        row.department_id,
        (employeeCounts.get(row.department_id) ?? 0) + 1,
      );
    }
  }

  const designationCounts = new Map<string, number>();
  for (const row of (designationRes.data ?? []) as Array<{
    department_id: string | null;
  }>) {
    if (row.department_id) {
      designationCounts.set(
        row.department_id,
        (designationCounts.get(row.department_id) ?? 0) + 1,
      );
    }
  }

  return { employeeCounts, designationCounts };
}

async function fetchDesignationEmployeeCounts() {
  const { data, error } = await getAdmin()
    .from("profiles")
    .select("designation_id")
    .neq("employment_status", "archived")
    .not("designation_id", "is", null);

  if (error) throw error;

  const employeeCounts = new Map<string, number>();
  for (const row of (data ?? []) as Array<{ designation_id: string | null }>) {
    if (row.designation_id) {
      employeeCounts.set(
        row.designation_id,
        (employeeCounts.get(row.designation_id) ?? 0) + 1,
      );
    }
  }
  return employeeCounts;
}

async function validateHeadProfile(headProfileId?: string | null) {
  if (!headProfileId) return null;
  const { data, error } = await getAdmin()
    .from("profiles")
    .select("id,employment_status")
    .eq("id", headProfileId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.employment_status === "archived") {
    throw new ApiError(400, "Department head profile not found or archived.");
  }
  return data.id as string;
}

async function validateDepartmentReference(departmentId?: string | null) {
  if (!departmentId) return null;
  const { data, error } = await getAdmin()
    .from("departments")
    .select("id,is_active")
    .eq("id", departmentId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(400, "Department not found.");
  if (data.is_active === false) {
    throw new ApiError(400, "Department is inactive.");
  }
  return data.id as string;
}

async function assertDepartmentNameAvailable(
  name: string,
  excludeId?: string,
) {
  let query = getAdmin()
    .from("departments")
    .select("id")
    .ilike("name", escapeIlikeExact(name.trim()))
    .limit(1);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (data) {
    throw new ApiError(409, "A department with this name already exists.");
  }
}

async function assertDesignationNameAvailable(
  name: string,
  departmentId: string | null,
  excludeId?: string,
) {
  let query = getAdmin()
    .from("designations")
    .select("id")
    .ilike("name", escapeIlikeExact(name.trim()))
    .limit(1);

  if (departmentId) {
    query = query.eq("department_id", departmentId);
  } else {
    query = query.is("department_id", null);
  }

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (data) {
    throw new ApiError(
      409,
      departmentId
        ? "A designation with this name already exists in the selected department."
        : "A global designation with this name already exists.",
    );
  }
}

async function assertDesignationReassignmentSafe(
  designationId: string,
  nextDepartmentId: string | null,
) {
  // Reassigning to Global (null) never conflicts with an employee's department.
  if (!nextDepartmentId) return;

  const { data, error } = await getAdmin()
    .from("profiles")
    .select("id,department_id")
    .eq("designation_id", designationId)
    .neq("employment_status", "archived");

  if (error) throw error;

  const conflictingCount = ((data ?? []) as Array<{
    id: string;
    department_id: string | null;
  }>).filter((row) => row.department_id !== nextDepartmentId).length;

  if (conflictingCount > 0) {
    throw new ApiError(
      409,
      `Cannot reassign this designation to another department while ${conflictingCount} active ${conflictingCount === 1 ? "employee belongs" : "employees belong"} to a different department. Reassign those employees first.`,
    );
  }
}

export async function listDepartments(options?: { activeOnly?: boolean }) {
  let query = getAdmin()
    .from("departments")
    .select("*, profiles:head_profile_id(id,first_name,last_name,email)")
    .order("name");
  if (options?.activeOnly) {
    query = query.eq("is_active", true);
  }
  const [{ data, error }, usage] = await Promise.all([
    query,
    fetchDepartmentUsageCounts(),
  ]);
  if (error) throw error;
  return ((data ?? []) as DepartmentRow[]).map((row) =>
    mapDepartment(row, {
      employeeCount: usage.employeeCounts.get(row.id) ?? 0,
      designationCount: usage.designationCounts.get(row.id) ?? 0,
    }),
  );
}

export async function getDepartmentById(id: string) {
  assertValidUuid(id, "department ID");
  const [{ data, error }, usage] = await Promise.all([
    getAdmin()
      .from("departments")
      .select("*, profiles:head_profile_id(id,first_name,last_name,email)")
      .eq("id", id)
      .maybeSingle(),
    fetchDepartmentUsageCounts(),
  ]);
  if (error) throw error;
  if (!data) throw new ApiError(404, "Department not found.");
  return mapDepartment(data as DepartmentRow, {
    employeeCount: usage.employeeCounts.get(id) ?? 0,
    designationCount: usage.designationCounts.get(id) ?? 0,
  });
}

export async function createDepartment(
  input: DepartmentInput,
  actorId: string,
) {
  const trimmedName = input.name.trim();
  await assertDepartmentNameAvailable(trimmedName);
  const headProfileId = await validateHeadProfile(input.headProfileId);

  const { data, error } = await getAdmin()
    .from("departments")
    .insert({
      name: trimmedName,
      description: input.description ?? "",
      head_profile_id: headProfileId,
      is_active: input.isActive ?? true,
    })
    .select("*, profiles:head_profile_id(id,first_name,last_name,email)")
    .single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") {
      throw new ApiError(409, "A department with this name already exists.");
    }
    throw error;
  }
  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "department.created",
    targetType: "department",
    targetId: data.id,
    metadata: { name: data.name },
  });
  return mapDepartment(data as DepartmentRow, {
    employeeCount: 0,
    designationCount: 0,
  });
}

export async function updateDepartment(
  id: string,
  input: DepartmentUpdateInput,
  actorId: string,
) {
  assertValidUuid(id, "department ID");
  const existing = await getDepartmentById(id);

  const payload: Record<string, unknown> = {};
  let renamedTo: string | null = null;

  if (input.name !== undefined) {
    const trimmedName = input.name.trim();
    if (trimmedName.toLowerCase() !== existing.name.trim().toLowerCase()) {
      await assertDepartmentNameAvailable(trimmedName, id);
    }
    if (trimmedName !== existing.name) {
      payload.name = trimmedName;
      renamedTo = trimmedName;
    }
  }
  if (input.description !== undefined) payload.description = input.description;
  if (input.headProfileId !== undefined) {
    payload.head_profile_id = await validateHeadProfile(input.headProfileId);
  }
  if (input.isActive !== undefined) payload.is_active = input.isActive;

  if (Object.keys(payload).length === 0) {
    return existing;
  }

  const { data, error } = await getAdmin()
    .from("departments")
    .update(payload)
    .eq("id", id)
    .select("*, profiles:head_profile_id(id,first_name,last_name,email)")
    .maybeSingle();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") {
      throw new ApiError(409, "A department with this name already exists.");
    }
    throw error;
  }
  if (!data) throw new ApiError(404, "Department not found.");

  // Keep denormalized profiles.department text synchronized when renamed.
  if (renamedTo) {
    const { error: syncError } = await getAdmin()
      .from("profiles")
      .update({ department: renamedTo })
      .eq("department_id", id);
    if (syncError) throw syncError;
  }

  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "department.updated",
    targetType: "department",
    targetId: id,
    metadata: { name: data.name, fields: Object.keys(payload) },
  });

  return mapDepartment(data as DepartmentRow, {
    employeeCount: existing.employeeCount,
    designationCount: existing.designationCount,
  });
}

export async function listDesignations(options?: {
  departmentId?: string;
  activeOnly?: boolean;
}) {
  if (options?.departmentId) {
    assertValidUuid(options.departmentId, "department ID");
  }
  let query = getAdmin()
    .from("designations")
    .select("*, departments:department_id(id,name)")
    .order("name");
  if (options?.departmentId) {
    query = query.eq("department_id", options.departmentId);
  }
  if (options?.activeOnly) {
    query = query.eq("is_active", true);
  }
  const [{ data, error }, employeeCounts] = await Promise.all([
    query,
    fetchDesignationEmployeeCounts(),
  ]);
  if (error) throw error;
  return ((data ?? []) as DesignationRow[]).map((row) =>
    mapDesignation(row, employeeCounts.get(row.id) ?? 0),
  );
}

export async function getDesignationById(id: string) {
  assertValidUuid(id, "designation ID");
  const [{ data, error }, employeeCounts] = await Promise.all([
    getAdmin()
      .from("designations")
      .select("*, departments:department_id(id,name)")
      .eq("id", id)
      .maybeSingle(),
    fetchDesignationEmployeeCounts(),
  ]);
  if (error) throw error;
  if (!data) throw new ApiError(404, "Designation not found.");
  return mapDesignation(data as DesignationRow, employeeCounts.get(id) ?? 0);
}

export async function createDesignation(
  input: DesignationInput,
  actorId: string,
) {
  const trimmedName = input.name.trim();
  const departmentId = await validateDepartmentReference(input.departmentId);
  await assertDesignationNameAvailable(trimmedName, departmentId);

  const { data, error } = await getAdmin()
    .from("designations")
    .insert({
      name: trimmedName,
      department_id: departmentId,
      description: input.description ?? "",
      is_active: input.isActive ?? true,
    })
    .select("*, departments:department_id(id,name)")
    .single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") {
      throw new ApiError(409, "Designation already exists.");
    }
    throw error;
  }
  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "designation.created",
    targetType: "designation",
    targetId: data.id,
    metadata: { name: data.name },
  });
  return mapDesignation(data as DesignationRow, 0);
}

export async function updateDesignation(
  id: string,
  input: DesignationUpdateInput,
  actorId: string,
) {
  assertValidUuid(id, "designation ID");
  const existing = await getDesignationById(id);

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  const nextDepartmentId =
    input.departmentId !== undefined
      ? await validateDepartmentReference(input.departmentId)
      : existing.departmentId;

  const nameChanged = nextName !== existing.name;
  const departmentChanged = nextDepartmentId !== existing.departmentId;

  if (departmentChanged) {
    await assertDesignationReassignmentSafe(id, nextDepartmentId);
  }

  if (
    nameChanged ||
    departmentChanged
  ) {
    await assertDesignationNameAvailable(nextName, nextDepartmentId, id);
  }

  const payload: Record<string, unknown> = {};
  if (nameChanged) payload.name = nextName;
  if (departmentChanged) payload.department_id = nextDepartmentId;
  if (input.description !== undefined) payload.description = input.description;
  if (input.isActive !== undefined) payload.is_active = input.isActive;

  if (Object.keys(payload).length === 0) {
    return existing;
  }

  const { data, error } = await getAdmin()
    .from("designations")
    .update(payload)
    .eq("id", id)
    .select("*, departments:department_id(id,name)")
    .maybeSingle();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") {
      throw new ApiError(409, "Designation already exists.");
    }
    throw error;
  }
  if (!data) throw new ApiError(404, "Designation not found.");

  // Keep denormalized profiles.designation text synchronized when renamed.
  if (nameChanged) {
    const { error: syncError } = await getAdmin()
      .from("profiles")
      .update({ designation: nextName })
      .eq("designation_id", id);
    if (syncError) throw syncError;
  }

  await recordAuditLog({
    actorId,
    actorRole: "admin",
    action: "designation.updated",
    targetType: "designation",
    targetId: id,
    metadata: { name: data.name, fields: Object.keys(payload) },
  });
  return mapDesignation(data as DesignationRow, existing.employeeCount);
}
