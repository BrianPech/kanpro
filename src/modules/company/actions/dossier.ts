"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EmployeeDocument, EmployeeDossier } from "../types/employee-dossier";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  getEmployeeDossierSchema,
  uploadDossierDocumentSchema,
} from "../schemas/dossier.schema";
import {
  getEmployeeDossierById,
  uploadEmployeeDossierDocument,
} from "../services/company-dossier";

export type UploadDossierDocumentResult =
  | { success: true; data: EmployeeDocument }
  | { success: false; error: string };

export type GetEmployeeDossierResult =
  | { success: true; data: EmployeeDossier }
  | { success: false; error: string };

function getOptionalAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return undefined;
  }
}

/**
 * Obtiene el expediente completo 360 del colaborador validando el tenant de la empresa activa.
 */
export async function getEmployeeDossierDetailsAction(
  employeeId: string
): Promise<GetEmployeeDossierResult> {
  const parsed = getEmployeeDossierSchema.safeParse({ employeeId });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Identificador de colaborador inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "getEmployeeDossierDetailsAction",
    forbiddenMessage:
      "No tienes permisos de administrador para consultar el expediente del colaborador.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const adminClient = getOptionalAdminClient();
    const dossier = await getEmployeeDossierById(
      guard.supabase,
      parsed.data.employeeId,
      guard.companyId,
      adminClient
    );

    if (!dossier) {
      return { success: false, error: "Expediente de colaborador no encontrado." };
    }

    return { success: true, data: dossier };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "Error al cargar el expediente del colaborador.",
        {
          action: "getEmployeeDossierDetailsAction",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

/**
 * Carga un documento real a la bóveda de Supabase Storage e indexa su registro
 * en profile_documents para el expediente 360 del colaborador.
 */
export async function uploadDossierDocumentAction(
  formData: FormData
): Promise<UploadDossierDocumentResult> {
  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "uploadDossierDocumentAction",
    unauthenticatedMessage: "No autorizado. Inicie sesión para continuar.",
    forbiddenMessage:
      "No tienes permisos de administrador para subir documentos en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return {
      success: false,
      error: "No se proporcionó un archivo válido para cargar.",
    };
  }

  const rawTitle = formData.get("title");
  const rawEmployeeId = formData.get("employeeId");
  const rawCandidateId = formData.get("candidateId");
  const rawDocType = formData.get("docType");

  const parsed = uploadDossierDocumentSchema.safeParse({
    title: typeof rawTitle === "string" ? rawTitle : "",
    fileSize: file.size,
    fileType: file.type,
    employeeId: typeof rawEmployeeId === "string" ? rawEmployeeId.trim() : "",
    candidateId:
      typeof rawCandidateId === "string" && rawCandidateId.trim() !== ""
        ? rawCandidateId.trim()
        : undefined,
    docType:
      typeof rawDocType === "string" && rawDocType.trim() !== ""
        ? rawDocType.trim()
        : "comprobante_estudios",
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Datos del documento inválidos.",
    };
  }

  try {
    const createdDoc = await uploadEmployeeDossierDocument(
      guard.supabase,
      guard.companyId,
      parsed.data,
      file
    );

    revalidatePath("/dashboard/company/employees");

    return {
      success: true,
      data: createdDoc,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "Error desconocido al indexar el documento.",
        {
          action: "uploadDossierDocumentAction",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}
