"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  createContractSchema,
  renewContractSchema,
  signContractSchema,
  deleteContractSchema,
  type CreateContractInput,
  type RenewContractInput,
  type SignContractInput,
  type DeleteContractInput,
} from "../schemas/contracts.schema";
import { CompanyContractService } from "../services/company-service";

interface ActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

type CreateContractActionResult =
  | {
      success: true;
      data: { contractId: string; folio: string };
      contractId: string;
      folio: string;
      error?: undefined;
    }
  | {
      success: false;
      error: string;
      data?: undefined;
      contractId?: undefined;
      folio?: undefined;
    };

/**
 * Registra un contrato formal en public.company_contracts
 */
export async function createContractAction(
  rawInput: CreateContractInput
): Promise<CreateContractActionResult> {
  const parsed = createContractSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de contrato inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createContractAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const result = await CompanyContractService.createContract(
      guard.supabase,
      guard.companyId,
      parsed.data
    );

    revalidatePath("/dashboard/company/contracts");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      contractId: result.contractId,
      folio: result.folio,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "No se pudo registrar el contrato en la base de datos.",
        { action: "createContractAction", correlationId: guard.correlationId }
      ),
    };
  }
}

/**
 * Renueva un contrato existente o lo convierte a tiempo indeterminado.
 */
export async function renewContractAction(
  rawInput: RenewContractInput
): Promise<ActionResponse<void>> {
  const parsed = renewContractSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de renovación inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "renewContractAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    await CompanyContractService.renewContract(guard.supabase, guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/contracts");
    revalidatePath("/dashboard/company");

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "No se pudo renovar el contrato en la base de datos.",
        { action: "renewContractAction", correlationId: guard.correlationId }
      ),
    };
  }
}

/**
 * Registra la firma digital de la empresa o trabajador en el contrato.
 */
export async function signContractAction(
  rawInput: SignContractInput
): Promise<ActionResponse<void>> {
  const parsed = signContractSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de firma digital inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "signContractAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const headersList = await headers();
    const forwardedFor = headersList.get("x-forwarded-for");
    const clientIp = forwardedFor
      ? forwardedFor.split(",")[0].trim()
      : (headersList.get("x-real-ip") || "127.0.0.1");

    const signerId =
      parsed.data.signerRole === "representante_legal" ? guard.companyId : guard.user.id;
    await CompanyContractService.signContract(guard.supabase, signerId, parsed.data, clientIp);

    revalidatePath("/dashboard/company/contracts");
    revalidatePath("/dashboard/company");

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "No se pudo registrar la firma digital en el contrato.",
        { action: "signContractAction", correlationId: guard.correlationId }
      ),
    };
  }
}

/**
 * Elimina un contrato laboral perteneciente a la empresa.
 */
export async function deleteContractAction(
  contractId: string
): Promise<ActionResponse<void>> {
  const parsed = deleteContractSchema.safeParse({ contractId });
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Identificador de contrato inválido.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "deleteContractAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    await CompanyContractService.deleteContract(
      guard.supabase,
      guard.companyId,
      parsed.data.contractId
    );

    revalidatePath("/dashboard/company/contracts");
    revalidatePath("/dashboard/company");

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo eliminar el contrato.", {
        action: "deleteContractAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}
