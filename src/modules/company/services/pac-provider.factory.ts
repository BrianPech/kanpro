import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { createAdminClient } from "@/lib/supabase/admin";
import { FacturapiMultiRfcService } from "./facturapi-multi-rfc.service";
import { FacturapiPacProvider } from "./facturapi-pac-provider";
import { SandboxPacProvider, type IPacProvider } from "./pac-stamping-service";

/**
 * Resuelve el proveedor PAC global (fallback por env) para timbrado/cancelación.
 */
export function resolvePacProvider(): IPacProvider {
  const apiKey = (process.env.FACTURAPI_API_KEY ?? process.env.FACTURAPI_KEY)?.trim();
  if (apiKey) {
    return new FacturapiPacProvider({ apiKey });
  }
  return new SandboxPacProvider();
}

export function getActivePacLabel(): string {
  const apiKey = (process.env.FACTURAPI_API_KEY ?? process.env.FACTURAPI_KEY)?.trim();
  if (!apiKey) return "PAC Sandbox";
  return apiKey.startsWith("sk_live_") ? "Facturapi Live" : "Facturapi Sandbox";
}

/**
 * Resuelve el proveedor PAC para una empresa específica (Multi-RFC):
 * 1. Si la empresa tiene organización Facturapi activa en company_pac_configs + company_pac_secrets,
 *    usa su llave descifrada (test o live según environment).
 * 2. Si no tiene org propia, cae al fallback global resolvePacProvider().
 */
export async function resolvePacProviderForCompany(
  companyId: string,
  adminClient?: SupabaseClient<Database>
): Promise<IPacProvider> {
  if (companyId) {
    try {
      const multiRfc = new FacturapiMultiRfcService(adminClient ?? createAdminClient());
      const resolved = await multiRfc.resolveApiKeyForCompany(companyId);
      if (resolved) {
        return new FacturapiPacProvider({
          apiKey: resolved.apiKey,
          mode: resolved.environment === "live" ? "production" : "sandbox",
        });
      }
    } catch {
      // Fallback seguro si no hay SUPABASE_SERVICE_ROLE_KEY o secrets en entorno local/test.
    }
  }
  return resolvePacProvider();
}

export async function getActivePacLabelForCompany(
  companyId: string,
  adminClient?: SupabaseClient<Database>
): Promise<string> {
  if (companyId) {
    try {
      const multiRfc = new FacturapiMultiRfcService(adminClient ?? createAdminClient());
      const config = await multiRfc.getCompanyPacConfig(companyId);
      if (config?.isActive && config.provider === "facturapi" && config.facturapiOrganizationId) {
        return config.environment === "live"
          ? "Facturapi Live (Multi-RFC)"
          : "Facturapi Sandbox (Multi-RFC)";
      }
    } catch {
      // Fallback al label global
    }
  }
  return getActivePacLabel();
}
