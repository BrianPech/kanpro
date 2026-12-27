"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  deleteCompanyVerificationDocSchema,
  getCompanyVerificationDocUrlSchema,
  saveCompanyVerificationSchema,
  uploadCompanyVerificationDocSchema,
  type DeleteCompanyVerificationDocInput,
  type GetCompanyVerificationDocUrlInput,
  type SaveCompanyVerificationInput,
} from "../schemas/verification.schema";
import {
  companyVerificationService,
  type CompanyVerificationDoc,
} from "../services/company-verification";

export type VerificationActionResult<T> =
  | { success: true; data: T; message?: string }
  | { success: false; error: string };

export type SaveCompanyVerificationResult = VerificationActionResult<{
  submitted: boolean;
}>;

/**
 * Server Action para guardar datos de verificación empresarial y enviar a revisión.
 */
export async function saveCompanyVerificationAction(
  rawInput: SaveCompanyVerificationInput
): Promise<SaveCompanyVerificationResult> {
  const parsed = saveCompanyVerificationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos de verificación inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "save_company_verification",
    cookieCompanyId: parsed.data.companyId,
    unauthenticatedMessage:
      "No autorizado. Inicie sesión para guardar los datos de la empresa.",
    forbiddenMessage:
      "No tienes permisos de administrador para guardar los datos de esta empresa.",
  });

  if (!guard.ok) {
    return {
      success: false,
      error: guard.error,
    };
  }

  try {
    const result = await companyVerificationService.saveVerificationRecord(
      guard.supabase,
      guard.companyId,
      guard.user.id,
      parsed.data
    );

    revalidatePath("/dashboard/company/verification");
    revalidatePath("/dashboard/company/settings/verification");
    revalidatePath("/dashboard/company/settings");
    revalidatePath("/dashboard/company");

    const message = result.submitted
      ? "Expediente enviado a revisión con éxito."
      : "Avance guardado en borrador.";

    return {
      success: true,
      data: result,
      message,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "Error al actualizar los datos de la empresa.",
        {
          action: "save_company_verification",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

/**
 * Server Action para subir un documento del expediente fiscal de la empresa.
 */
export async function uploadCompanyVerificationDocumentAction(
  formData: FormData
): Promise<VerificationActionResult<CompanyVerificationDoc>> {
  const rawDocType = formData.get("docType");
  const rawCompanyId = formData.get("companyId");
  const file = formData.get("file");

  const parsed = uploadCompanyVerificationDocSchema.safeParse({
    docType: typeof rawDocType === "string" ? rawDocType.trim() : undefined,
    companyId:
      typeof rawCompanyId === "string" && rawCompanyId.trim() !== ""
        ? rawCompanyId.trim()
        : undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Parámetros de documento fiscal inválidos.",
    };
  }

  if (!(file instanceof File) || file.size === 0) {
    return {
      success: false,
      error: "Debes seleccionar un archivo válido para cargar.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "upload_company_verification_document",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos de administrador para subir documentos fiscales en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const uploadedDoc = await companyVerificationService.uploadDocument(
      guard.companyId,
      parsed.data.docType,
      file,
      guard.supabase,
      guard.user.id
    );

    revalidatePath("/dashboard/company/verification");

    return {
      success: true,
      data: uploadedDoc,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "No se pudo subir el documento fiscal.",
        {
          action: "upload_company_verification_document",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

/**
 * Server Action para eliminar un documento del expediente fiscal mientras no esté bloqueado.
 */
export async function deleteCompanyVerificationDocumentAction(
  rawInput: DeleteCompanyVerificationDocInput
): Promise<VerificationActionResult<{ deleted: true }>> {
  const parsed = deleteCompanyVerificationDocSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Parámetros inválidos para eliminar el documento.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "delete_company_verification_document",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos de administrador para eliminar documentos fiscales en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    await companyVerificationService.deleteDocument(
      guard.companyId,
      parsed.data.docType,
      parsed.data.docId,
      guard.supabase,
      guard.user.id
    );

    revalidatePath("/dashboard/company/verification");

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "No se pudo eliminar el documento fiscal.",
        {
          action: "delete_company_verification_document",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

/**
 * Server Action para obtener una URL firmada temporal de vista previa validando pertenencia a la empresa.
 */
export async function getCompanyVerificationDocumentUrlAction(
  rawInput: GetCompanyVerificationDocUrlInput
): Promise<VerificationActionResult<{ signedUrl: string }>> {
  const parsed = getCompanyVerificationDocUrlSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Ruta de documento inválida.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "get_company_verification_document_url",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para visualizar documentos fiscales de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const signedUrl = await companyVerificationService.getSignedDocumentUrl(
      parsed.data.filePath,
      guard.supabase,
      guard.companyId,
      guard.user.id
    );

    if (!signedUrl) {
      return {
        success: false,
        error: "No se pudo generar el enlace seguro de vista previa.",
      };
    }

    return {
      success: true,
      data: { signedUrl },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "No se pudo generar la vista previa del documento.",
        {
          action: "get_company_verification_document_url",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}
