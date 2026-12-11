import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/server/logging";

interface AuditInput {
  actorId: string | null;
  actorRole?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

const SENSITIVE = /password|token|secret|key|authorization|cookie|session/i;

function sanitizeMetadata(metadata: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(metadata)) {
    if (SENSITIVE.test(k)) continue;
    if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      out[k] = typeof v === "string" ? v.slice(0, 500) : v;
    }
  }
  return out;
}

export async function recordAuditLog(input: AuditInput) {
  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.rpc("record_audit_log", {
      p_actor_id: input.actorId,
      p_actor_role: input.actorRole ?? null,
      p_action: input.action,
      p_target_type: input.targetType,
      p_target_id: input.targetId ?? null,
      p_metadata: sanitizeMetadata(input.metadata ?? {}),
    });
    if (error) {
      logServerError("audit.record", error, { action: input.action, target_type: input.targetType });
    }
  } catch (error) {
    logServerError("audit.record", error, { action: input.action, target_type: input.targetType });
  }
}
