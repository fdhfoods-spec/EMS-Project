import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/server/api";
import { recordAuditLog } from "@/lib/server/audit";
import type { DepartmentInput, DesignationInput } from "@/lib/validation/employee";

function getAdmin() { return createSupabaseAdminClient(); }

export async function listDepartments() {
  const { data, error } = await getAdmin().from("departments").select("*, profiles:head_profile_id(id,first_name,last_name,email)").order("name");
  if (error) throw error;
  return data ?? [];
}

export async function createDepartment(input: DepartmentInput, actorId: string) {
  const { data, error } = await getAdmin().from("departments").insert({
    name: input.name, description: input.description ?? "", head_profile_id: input.headProfileId ?? null, is_active: input.isActive ?? true,
  }).select("*").single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") throw new ApiError(409, "Department name already exists.");
    throw error;
  }
  await recordAuditLog({ actorId, actorRole: "admin", action: "department.created", targetType: "department", targetId: data.id, metadata: { name: data.name } });
  return data;
}

export async function updateDepartment(id: string, input: DepartmentInput, actorId: string) {
  const { data, error } = await getAdmin().from("departments").update({
    name: input.name, description: input.description ?? "", head_profile_id: input.headProfileId ?? null, is_active: input.isActive ?? true,
  }).eq("id", id).select("*").single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") throw new ApiError(409, "Department name already exists.");
    throw error;
  }
  if (!data) throw new ApiError(404, "Department not found.");
  await recordAuditLog({ actorId, actorRole: "admin", action: "department.updated", targetType: "department", targetId: id, metadata: { name: data.name } });
  return data;
}

export async function listDesignations() {
  const { data, error } = await getAdmin().from("designations").select("*, departments:department_id(id,name)").order("name");
  if (error) throw error;
  return data ?? [];
}

export async function createDesignation(input: DesignationInput, actorId: string) {
  const { data, error } = await getAdmin().from("designations").insert({
    name: input.name, department_id: input.departmentId ?? null, description: input.description ?? "", is_active: input.isActive ?? true,
  }).select("*").single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") throw new ApiError(409, "Designation already exists.");
    throw error;
  }
  await recordAuditLog({ actorId, actorRole: "admin", action: "designation.created", targetType: "designation", targetId: data.id, metadata: { name: data.name } });
  return data;
}

export async function updateDesignation(id: string, input: DesignationInput, actorId: string) {
  const { data, error } = await getAdmin().from("designations").update({
    name: input.name, department_id: input.departmentId ?? null, description: input.description ?? "", is_active: input.isActive ?? true,
  }).eq("id", id).select("*").single();
  if (error) {
    const supabaseError = error as { code?: string };
    if (supabaseError.code === "23505") throw new ApiError(409, "Designation already exists.");
    throw error;
  }
  if (!data) throw new ApiError(404, "Designation not found.");
  await recordAuditLog({ actorId, actorRole: "admin", action: "designation.updated", targetType: "designation", targetId: id, metadata: { name: data.name } });
  return data;
}
