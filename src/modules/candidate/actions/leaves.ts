"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  submitCandidateLeaveRequestSchema,
  type SubmitCandidateLeaveRequestInput,
} from "../schemas/leaves.schema";
import { CandidateLeavesService } from "../services/candidate-leaves";
import { LeaveCertificateService } from "@/modules/company/services/leave-certificate.service";

type SubmitCandidateLeaveActionResult =
  | {
      success: true;
      data: { leaveId: string };
      leaveId: string;
      message: string;
      error?: undefined;
    }
  | {
      success: false;
      error: string;
      data?: undefined;
      leaveId?: undefined;
      message?: undefined;
    };

/**
 * Server Action: Candidate / Employee submits a vacation or leave request.
 * Validates payload against Zod schema, checks session, and delegates logic to CandidateLeavesService.
 */
export async function submitCandidateLeaveRequestAction(
  rawInput: SubmitCandidateLeaveRequestInput
): Promise<SubmitCandidateLeaveActionResult> {
  const parsed = submitCandidateLeaveRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de solicitud de permiso inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "No autorizado. Inicie sesión para continuar." };
  }

  try {
    const result = await CandidateLeavesService.submitLeaveRequest(
      supabase,
      user.id,
      parsed.data
    );

    revalidatePath("/dashboard/candidate/leaves");
    revalidatePath("/dashboard/candidate");
    revalidatePath("/dashboard/company/leaves");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: { leaveId: result.leaveId },
      leaveId: result.leaveId,
      message: result.message,
    };
  } catch (error) {
    const errorMsg =
      error instanceof Error
        ? error.message
        : "Ocurrió un error inesperado al procesar la solicitud.";
    return { success: false, error: errorMsg };
  }
}

const leaveCertificateRequestSchema = z
  .string()
  .uuid("Identificador de solicitud inválido.");

export type GenerateLeaveCertificateResult =
  | { success: true; data: { fileName: string; base64: string } }
  | { success: false; error: string };

/**
 * Server Action: Candidate / Employee downloads their official Constancia de Disfrute de Vacaciones PDF.
 */
export async function generateCandidateLeaveCertificateAction(
  requestId: string
): Promise<GenerateLeaveCertificateResult> {
  const parsed = leaveCertificateRequestSchema.safeParse(requestId);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "El ID de la solicitud es inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado. Inicie sesión para continuar." };
  }

  try {
    const { fileName, pdf } = await new LeaveCertificateService(supabase).generateForCandidate(
      user.id,
      parsed.data
    );
    return {
      success: true,
      data: { fileName, base64: Buffer.from(pdf).toString("base64") },
    };
  } catch (error: unknown) {
    const errorMsg =
      error instanceof Error ? error.message : "No se pudo generar la constancia.";
    return { success: false, error: errorMsg };
  }
}
