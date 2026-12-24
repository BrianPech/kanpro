"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  COMPANY_AREA_LEADER_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  createIncidentSchema,
  updateIncidentStatusSchema,
  deleteIncidentSchema,
  incidentReferenceSchema,
  prepareEvidenceUploadSchema,
  type PrepareEvidenceUploadInput,
  type CreateIncidentInput,
  type UpdateIncidentStatusInput,
  type DeleteIncidentInput,
} from "../schemas/incidents.schema";
import {
  CompanyIncidentsService,
  type IncidentRow,
} from "../services/company-incidents";
import {
  IncidentEvidenceService,
  type EvidenceUploadTarget,
} from "../services/incident-evidence.service";
import { IncidentActaService } from "../services/incident-acta.service";
import type { LaborIncident } from "../types/incidents";

interface ActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface CreateIncidentActionResult extends ActionResponse<LaborIncident> {
  incident?: LaborIncident;
}

interface UpdateIncidentActionResult extends ActionResponse<IncidentRow> {
  record?: IncidentRow;
}

interface DeleteIncidentActionResult extends ActionResponse<{ id: string }> {
  id?: string;
}

interface GetCompanyIncidentsActionResult extends ActionResponse<LaborIncident[]> {
  incidents: LaborIncident[];
}

/**
 * Registra una nueva incidencia laboral o reconocimiento formal
 */
export async function createIncidentAction(
  rawInput: CreateIncidentInput
): Promise<CreateIncidentActionResult> {
  const parsed = createIncidentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de incidencia inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_AREA_LEADER_ROLES, {
    action: "createIncidentAction",
    unauthenticatedMessage: "No autorizado. Inicia sesión para registrar la incidencia.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyIncidentsService(guard.supabase);
    const incident = await service.createIncident(guard.companyId, parsed.data, {
      userId: guard.user.id,
      role: guard.role,
    });

    revalidatePath("/dashboard/company/incidents");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/company/payroll");

    return {
      success: true,
      data: incident,
      incident,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al registrar incidencia.", {
        action: "createIncidentAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Actualiza la resolución o estatus de una incidencia laboral
 */
export async function updateIncidentStatusAction(
  rawInput: UpdateIncidentStatusInput
): Promise<UpdateIncidentActionResult> {
  const parsed = updateIncidentStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de actualización inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "updateIncidentStatusAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyIncidentsService(guard.supabase);
    const record = await service.updateIncidentStatus(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/incidents");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/company/payroll");

    return {
      success: true,
      data: record,
      record,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al actualizar incidencia.", {
        action: "updateIncidentStatusAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Elimina una incidencia laboral
 */
export async function deleteIncidentAction(
  rawIncidentId: string
): Promise<DeleteIncidentActionResult> {
  const parsed = deleteIncidentSchema.safeParse({ incidentId: rawIncidentId });
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "ID de incidencia inválido.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "deleteIncidentAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyIncidentsService(guard.supabase);
    await service.deleteIncident(guard.companyId, parsed.data.incidentId);

    revalidatePath("/dashboard/company/incidents");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/company/payroll");

    return {
      success: true,
      data: { id: parsed.data.incidentId },
      id: parsed.data.incidentId,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al eliminar incidencia.", {
        action: "deleteIncidentAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Obtiene todas las incidencias de la empresa desde la base de datos
 */
export async function getCompanyIncidentsAction(): Promise<GetCompanyIncidentsActionResult> {
  const guard = await requireCompanyActionScope(COMPANY_AREA_LEADER_ROLES, {
    action: "getCompanyIncidentsAction",
  });
  if (!guard.ok) {
    return { success: false, incidents: [], error: guard.error };
  }

  try {
    const service = new CompanyIncidentsService(guard.supabase);
    const incidents = await service.getCompanyIncidents(guard.companyId, new Date(), {
      userId: guard.user.id,
      role: guard.role,
    });

    return {
      success: true,
      data: incidents,
      incidents,
    };
  } catch (error) {
    return {
      success: false,
      incidents: [],
      error: sanitizeActionError(error, "Error al obtener incidencias.", {
        action: "getCompanyIncidentsAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Prepara la subida directa de una evidencia a Storage (valida tipo y tamaño en servidor)
 */
export async function prepareIncidentEvidenceUploadAction(
  rawInput: PrepareEvidenceUploadInput
): Promise<ActionResponse<EvidenceUploadTarget>> {
  const parsed = prepareEvidenceUploadSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Archivo inválido." };
  }

  const guard = await requireCompanyActionScope(COMPANY_AREA_LEADER_ROLES, {
    action: "prepareIncidentEvidenceUploadAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const target = await new IncidentEvidenceService(guard.supabase).createUploadTarget(
      guard.companyId,
      parsed.data
    );
    return { success: true, data: target };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al preparar la evidencia.", {
        action: "prepareIncidentEvidenceUploadAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Devuelve una URL temporal para abrir la evidencia de una incidencia
 */
export async function getIncidentEvidenceUrlAction(
  incidentId: string
): Promise<ActionResponse<{ url: string }>> {
  const parsed = incidentReferenceSchema.safeParse({ incidentId });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "ID de incidencia inválido." };
  }

  const guard = await requireCompanyActionScope(COMPANY_AREA_LEADER_ROLES, {
    action: "getIncidentEvidenceUrlAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const url = await new IncidentEvidenceService(guard.supabase).getEvidenceUrl(
      guard.companyId,
      parsed.data.incidentId
    );
    return { success: true, data: { url } };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al abrir la evidencia.", {
        action: "getIncidentEvidenceUrlAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Genera el Acta Administrativa en PDF (base64) de una incidencia
 */
export async function generateActaAdministrativaAction(
  incidentId: string
): Promise<ActionResponse<{ fileName: string; base64: string }>> {
  const parsed = incidentReferenceSchema.safeParse({ incidentId });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "ID de incidencia inválido." };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "generateActaAdministrativaAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const { fileName, pdf } = await new IncidentActaService(guard.supabase).generate(
      guard.companyId,
      parsed.data.incidentId
    );
    return { success: true, data: { fileName, base64: Buffer.from(pdf).toString("base64") } };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al generar el acta.", {
        action: "generateActaAdministrativaAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}
