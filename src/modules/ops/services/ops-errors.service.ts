import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";

export type OpsErrorSeverity = "critical" | "error" | "warning";
export type OpsErrorStatus = "open" | "resolved";

export interface OpsErrorEventItem {
  id: string;
  severity: OpsErrorSeverity;
  source: string;
  message: string;
  status: OpsErrorStatus;
  createdAt: string;
  resolvedAt: string | null;
}

interface RawOpsErrorRow {
  id: string;
  severity: OpsErrorSeverity;
  source: string;
  message: string;
  status: OpsErrorStatus;
  created_at: string;
  resolved_at: string | null;
}

function errorsTable(supabase: SupabaseClient<Database>) {
  return (supabase as unknown as SupabaseClient).from("ops_error_events");
}

export async function countOpenCriticalErrors(
  adminClient: SupabaseClient<Database>
): Promise<number> {
  const { count, error } = await errorsTable(adminClient)
    .select("id", { count: "exact", head: true })
    .eq("status", "open")
    .eq("severity", "critical");

  if (error) return 0;
  return count ?? 0;
}

export async function listOpsErrorEvents(
  adminClient: SupabaseClient<Database>
): Promise<{
  open: OpsErrorEventItem[];
  resolved: OpsErrorEventItem[];
  hasError: boolean;
}> {
  const { data, error } = await errorsTable(adminClient)
    .select("id, severity, source, message, status, created_at, resolved_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error || !data) {
    return { open: [], resolved: [], hasError: true };
  }

  const rows = (data as RawOpsErrorRow[]).map((row) => ({
    id: row.id,
    severity: row.severity,
    source: row.source,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  }));

  return {
    open: rows.filter((r) => r.status === "open"),
    resolved: rows.filter((r) => r.status === "resolved"),
    hasError: false,
  };
}

export async function resolveOpsErrorEvent(
  adminClient: SupabaseClient<Database>,
  actorId: string,
  errorId: string
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const now = new Date().toISOString();
  const { error } = await errorsTable(adminClient)
    .update({
      status: "resolved",
      resolved_by: actorId,
      resolved_at: now,
    })
    .eq("id", errorId);

  if (error) {
    return { ok: false, detail: error.message };
  }

  const nextState: { [key: string]: Json } = { errorId, status: "resolved" };
  await adminClient.from("admin_staff_audit_log").insert({
    actor_profile_id: actorId,
    target_profile_id: null as unknown as string,
    operation: "ops_error.resolved",
    previous_state: null,
    next_state: nextState,
  });

  return { ok: true };
}

export async function recordOpsErrorEvent(
  adminClient: SupabaseClient<Database>,
  params: {
    severity?: OpsErrorSeverity;
    source: string;
    message: string;
    context?: Record<string, Json>;
  }
): Promise<void> {
  try {
    await errorsTable(adminClient).insert({
      severity: params.severity ?? "critical",
      source: params.source.slice(0, 120),
      message: params.message.slice(0, 1000),
      context: params.context ?? {},
    });
  } catch {
    // Never let error telemetry crash the caller
  }
}
