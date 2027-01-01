import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  type UpdateOpsMaintenanceInput,
} from "../schemas/maintenance.schema";
import {
  DEFAULT_CLOSED_REGISTRATION_MESSAGE,
  type UpdateOpsCompanyRegistrationInput,
} from "../schemas/company-registration.schema";

export interface OpsMaintenanceConfig {
  enabled: boolean;
  message: string;
  estimatedEnd: string | null;
}

export interface OpsCompanyRegistrationConfig {
  open: boolean;
  requireVerificationBeforePublish: boolean;
  closedMessage: string;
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

export function parseCompanyRegistrationConfig(
  raw: unknown
): OpsCompanyRegistrationConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      open: true,
      requireVerificationBeforePublish: true,
      closedMessage: DEFAULT_CLOSED_REGISTRATION_MESSAGE,
    };
  }

  const record = raw as Record<string, unknown>;
  const open = record.open !== false;
  const requireVerificationBeforePublish =
    record.requireVerificationBeforePublish !== false;
  const closedMessage =
    typeof record.closedMessage === "string" &&
    record.closedMessage.trim().length > 0
      ? record.closedMessage.trim()
      : DEFAULT_CLOSED_REGISTRATION_MESSAGE;

  return { open, requireVerificationBeforePublish, closedMessage };
}

export function parseCompanyRegistrationOpen(raw: unknown): boolean {
  return parseCompanyRegistrationConfig(raw).open;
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

export async function getOpsCompanyRegistrationConfig(
  supabase: SupabaseClient<Database>
): Promise<OpsCompanyRegistrationConfig> {
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", "company_registration")
    .maybeSingle();

  return parseCompanyRegistrationConfig(data?.value);
}

export async function saveOpsCompanyRegistrationConfig(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: UpdateOpsCompanyRegistrationInput
): Promise<
  | { ok: true; data: OpsCompanyRegistrationConfig }
  | { ok: false; detail: string }
> {
  const normalized: OpsCompanyRegistrationConfig = {
    open: input.open,
    requireVerificationBeforePublish: input.requireVerificationBeforePublish,
    closedMessage: input.closedMessage.trim(),
  };

  const payload: { [key: string]: Json } = {
    open: normalized.open,
    requireVerificationBeforePublish:
      normalized.requireVerificationBeforePublish,
    closedMessage: normalized.closedMessage,
  };

  const { error } = await supabase.from("system_settings").upsert(
    {
      key: "company_registration",
      value: payload,
      description: "Control de apertura del registro de nuevas empresas",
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
