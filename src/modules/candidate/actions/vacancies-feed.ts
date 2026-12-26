"use server";

import { createClient } from "@/lib/supabase/server";
import type { Job } from "@/modules/discovery/types";
import {
  getVacanciesByLocationSchema,
  type GetVacanciesByLocationInput,
} from "../schemas/vacancies-feed.schema";
import { getVacanciesByLocation } from "../services/get-vacancies-by-location";

export type GetVacanciesFeedResult =
  | { success: true; data: Job[] }
  | { success: false; error: string };

export async function getVacanciesByLocationAction(
  rawInput: Partial<GetVacanciesByLocationInput>
): Promise<GetVacanciesFeedResult> {
  const parsed = getVacanciesByLocationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Filtros de búsqueda inválidos.",
    };
  }

  try {
    const supabase = await createClient();
    const data = await getVacanciesByLocation(supabase, parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error al consultar las vacantes.",
    };
  }
}
