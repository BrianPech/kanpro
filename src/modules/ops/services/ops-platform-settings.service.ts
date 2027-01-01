import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  type UpdateOpsMaintenanceInput,
} from "../schemas/maintenance.schema";

export interface OpsMaintenanceConfig {
  enabled: boolean;
  message: string;
  estimatedEnd: string | null;
}

export interface OpsPlatformSummary {
  maintenanceEnabled: boolean;
  companyRegistrationOpen: boolean;
}

export function parseMaintenanceValue(raw: unknown): OpsMaintenanceConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      enabled: false,
      message: DEFAULT_MAINTENANCE_MESSAGE,
      estimatedEnd: null,
    };
  }

  const record = raw as Record<string, unknown>;
  const enabled = record.enabled === true;
  const message =
    typeof record.message === "string" && record.message.trim().length > 0
      ? record.message.trim()
      : DEFAULT_MAINTENANCE_MESSAGE;
  const estimatedEnd =
    typeof record.estimatedEnd === "string" &&
    record.estimatedEnd.trim().length > 0
      ? record.estimatedEnd.trim()
      : null;

  return { enabled, message, estimatedEnd };
}

export function parseCompanyRegistrationOpen(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return true;
  }
  const record = raw as Record<string, unknown>;
  return record.open !== false;
}

export async function getOpsPlatformSummary(
  supabase: SupabaseClient<Database>
): Promise<OpsPlatformSummary> {
  const { data } = await supabase
    .from("system_settings")
    .select("key, value")
    .in("key", ["maintenance", "company_registration"]);

  const rows = data ?? [];
  const maintenanceRow = rows.find((row) => row.key === "maintenance");
  const registrationRow = rows.find(
    (row) => row.key === "company_registration"
  );

  return {
    maintenanceEnabled: parseMaintenanceValue(maintenanceRow?.value).enabled,
    companyRegistrationOpen: parseCompanyRegistrationOpen(
      registrationRow?.value
    ),
  };
}

export async function getOpsMaintenanceConfig(
  supabase: SupabaseClient<Database>
): Promise<OpsMaintenanceConfig> {
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", "maintenance")
    .maybeSingle();

  return parseMaintenanceValue(data?.value);
}

export async function saveOpsMaintenanceConfig(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: UpdateOpsMaintenanceInput
): Promise<{ ok: true; data: OpsMaintenanceConfig } | { ok: false; detail: string }> {
  const normalized: OpsMaintenanceConfig = {
    enabled: input.enabled,
    message: input.message.trim(),
    estimatedEnd: input.estimatedEnd?.trim() || null,
  };

  const payload: { [key: string]: Json } = {
    enabled: normalized.enabled,
    message: normalized.message,
    estimatedEnd: normalized.estimatedEnd,
  };

  const { error } = await supabase.from("system_settings").upsert(
    {
      key: "maintenance",
      value: payload,
      description: "Configuración de modo mantenimiento de la plataforma",
      updated_at: new Date().toISOString(),
      updated_by: userId,
    },
    { onConflict: "key" }
  );

  if (error) {
    return { ok: false, detail: error.message };
  }

  return { ok: true, data: normalized };
}
