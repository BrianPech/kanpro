import "server-only";

import { FacturapiPacProvider } from "./facturapi-pac-provider";
import { SandboxPacProvider, type IPacProvider } from "./pac-stamping-service";

/**
 * Resuelve el proveedor PAC activo para timbrado/cancelación de nómina.
 * Usa FacturapiPacProvider (Test o Live según el prefijo sk_test_/sk_live_) cuando
 * FACTURAPI_API_KEY o FACTURAPI_KEY está configurada; de lo contrario cae a SandboxPacProvider.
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
