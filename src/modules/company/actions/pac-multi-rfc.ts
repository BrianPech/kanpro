"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { companyTenantService } from "../services/company-tenant.service";
import {
  provisionFacturapiOrgSchema,
  switchPacEnvironmentSchema,
  type ProvisionFacturapiOrgInput,
  type SwitchPacEnvironmentInput,
} from "../schemas/pac-multi-rfc.schema";
import {
  FacturapiMultiRfcService,
  type CompanyPacPublicConfig,
} from "../services/facturapi-multi-rfc.service";

type ActionResult<T> = { success: true; data: T } | { success: false; error: string };

async function resolveAdminCompanyId(): Promise<
  { ok: true; companyId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "No autorizado. Inicia sesión para continuar." };
  }

  const scope = await companyTenantService.resolveAuthorizedCompanyScope(
    user.id,
    supabase,
    ["owner", "admin"]
  );
  if (!scope) {
    return {
      ok: false,
      error: "Solo administradores de la empresa pueden configurar Facturapi Multi-RFC.",
    };
  }
  return { ok: true, companyId: scope.companyId };
}

export async function getCompanyPacConfigAction(): Promise<
  ActionResult<CompanyPacPublicConfig | null>
> {
  const auth = await resolveAdminCompanyId();
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const service = new FacturapiMultiRfcService(createAdminClient());
    const data = await service.getCompanyPacConfig(auth.companyId);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error al consultar configuración PAC.",
    };
  }
}

export async function provisionFacturapiOrgAction(
  rawInput: ProvisionFacturapiOrgInput
): Promise<ActionResult<CompanyPacPublicConfig>> {
  const parsed = provisionFacturapiOrgSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos fiscales de la organización inválidos.",
    };
  }

  const auth = await resolveAdminCompanyId();
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const service = new FacturapiMultiRfcService(createAdminClient());
    const data = await service.provisionOrganization(auth.companyId, parsed.data);
    revalidatePath("/dashboard/company/verification");
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error al crear organización Facturapi.",
    };
  }
}

export async function uploadCompanyCsdAction(
  formData: FormData
): Promise<ActionResult<CompanyPacPublicConfig>> {
  const auth = await resolveAdminCompanyId();
  if (!auth.ok) return { success: false, error: auth.error };

  const cerFile = formData.get("cerFile");
  const keyFile = formData.get("keyFile");
  const password = String(formData.get("password") ?? "");

  if (!(cerFile instanceof File) || !(keyFile instanceof File)) {
    return { success: false, error: "Debes adjuntar ambos archivos del CSD (.cer y .key)." };
  }
  if (!password.trim()) {
    return { success: false, error: "Ingresa la contraseña de la llave privada (.key)." };
  }

  try {
    const [cerBuf, keyBuf] = await Promise.all([cerFile.arrayBuffer(), keyFile.arrayBuffer()]);
    const service = new FacturapiMultiRfcService(createAdminClient());
    const data = await service.uploadCompanyCsd(auth.companyId, {
      cerBytes: new Uint8Array(cerBuf),
      keyBytes: new Uint8Array(keyBuf),
      password,
    });
    revalidatePath("/dashboard/company/verification");
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error al subir el CSD.",
    };
  }
}

export async function syncFacturapiOrgStatusAction(): Promise<
  ActionResult<CompanyPacPublicConfig>
> {
  const auth = await resolveAdminCompanyId();
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const service = new FacturapiMultiRfcService(createAdminClient());
    const data = await service.syncOrganizationStatus(auth.companyId);
    revalidatePath("/dashboard/company/verification");
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error al sincronizar estatus en Facturapi.",
    };
  }
}

export async function switchCompanyPacEnvironmentAction(
  rawInput: SwitchPacEnvironmentInput
): Promise<ActionResult<CompanyPacPublicConfig>> {
  const parsed = switchPacEnvironmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Ambiente PAC inválido (usa 'test' o 'live')." };
  }

  const auth = await resolveAdminCompanyId();
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const service = new FacturapiMultiRfcService(createAdminClient());
    const data = await service.switchEnvironment(auth.companyId, parsed.data.environment);
    revalidatePath("/dashboard/company/verification");
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo cambiar el ambiente PAC.",
    };
  }
}
