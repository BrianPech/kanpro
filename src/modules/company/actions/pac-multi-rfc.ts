"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  provisionFacturapiOrgSchema,
  switchPacEnvironmentSchema,
  uploadCompanyCsdSchema,
  type ProvisionFacturapiOrgInput,
  type SwitchPacEnvironmentInput,
} from "../schemas/pac-multi-rfc.schema";
import {
  FacturapiMultiRfcService,
  type CompanyPacPublicConfig,
} from "../services/facturapi-multi-rfc.service";

type ActionResult<T> = { success: true; data: T } | { success: false; error: string };

async function resolveAdminCompanyId(action: string): Promise<
  { ok: true; companyId: string } | { ok: false; error: string }
> {
  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action,
    unauthenticatedMessage: "No autorizado. Inicia sesión para continuar.",
    forbiddenMessage:
      "Solo administradores de la empresa pueden configurar Facturapi Multi-RFC.",
  });
  if (!guard.ok) return { ok: false, error: guard.error };
  return { ok: true, companyId: guard.companyId };
}

export async function getCompanyPacConfigAction(): Promise<
  ActionResult<CompanyPacPublicConfig | null>
> {
  const auth = await resolveAdminCompanyId("get_company_pac_config");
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

  const auth = await resolveAdminCompanyId("provision_facturapi_org");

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
      error: sanitizeActionError(error, "Error al crear organización Facturapi.", {
        action: "provisionFacturapiOrganizationAction",
      }),
    };
  }
}

export async function uploadCompanyCsdAction(
  formData: FormData
): Promise<ActionResult<CompanyPacPublicConfig>> {
  const parsed = uploadCompanyCsdSchema.safeParse({
    cerFile: formData.get("cerFile"),
    keyFile: formData.get("keyFile"),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Debes adjuntar ambos archivos del CSD (.cer y .key) y su contraseña.",
    };
  }

  const auth = await resolveAdminCompanyId("upload_company_csd");
  if (!auth.ok) return { success: false, error: auth.error };

  const { cerFile, keyFile, password } = parsed.data;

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
      error: sanitizeActionError(error, "Error al subir el CSD.", {
        action: "uploadCompanyCsdAction",
      }),
    };
  }
}

export async function syncFacturapiOrgStatusAction(): Promise<
  ActionResult<CompanyPacPublicConfig>
> {
  const auth = await resolveAdminCompanyId("sync_facturapi_org_status");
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
      error: sanitizeActionError(error, "Error al sincronizar estatus en Facturapi.", {
        action: "syncFacturapiOrgStatusAction",
      }),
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

  const auth = await resolveAdminCompanyId("switch_company_pac_environment");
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
      error: sanitizeActionError(error, "No se pudo cambiar el ambiente PAC.", {
        action: "switchCompanyPacEnvironmentAction",
      }),
    };
  }
}
