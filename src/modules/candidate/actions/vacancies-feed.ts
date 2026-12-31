"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Job } from "@/modules/discovery/types";
import {
  getVacanciesByLocationSchema,
  type GetVacanciesByLocationInput,
} from "../schemas/vacancies-feed.schema";
import { getVacanciesByLocation } from "../services/get-vacancies-by-location";
import {
  fetchCandidateVacanciesPage,
  searchCandidateVacancies,
  type SearchCandidateVacanciesResult,
  type VacancyFeedPageResult,
} from "../services/candidate-dashboard";

const searchVacanciesSchema = z.object({
  q: z.string().max(120).optional(),
  location: z.string().max(80).optional(),
  category: z.string().max(80).optional(),
  minMonthlySalary: z.number().min(0).max(500000).optional(),
  employmentType: z.string().max(40).optional(),
  shiftSchedule: z.string().max(40).optional(),
  sort: z.enum(["recent", "salary_desc"]).default("recent"),
});

export type SearchCandidateVacanciesActionResult =
  | { success: true; data: SearchCandidateVacanciesResult }
  | { success: false; error: string };

export async function searchCandidateVacanciesAction(rawInput: {
  q?: string;
  location?: string;
  category?: string;
  minMonthlySalary?: number;
  employmentType?: string;
  shiftSchedule?: string;
  sort?: "recent" | "salary_desc";
}): Promise<SearchCandidateVacanciesActionResult> {
  const parsed = searchVacanciesSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Filtros de búsqueda inválidos.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Sesión requerida." };
    }

    const result = await searchCandidateVacancies(supabase, parsed.data);
    return { success: true, data: result };
  } catch (error: unknown) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudieron buscar las vacantes.",
    };
  }
}

const loadMoreVacanciesSchema = z.object({
  offset: z.number().int().min(0),
  limit: z.number().int().min(1).max(30).default(15),
  employmentType: z.enum(["all", "full_time", "part_time"]).default("all"),
});

export type LoadMoreCandidateVacanciesResult =
  | { success: true; data: VacancyFeedPageResult }
  | { success: false; error: string };

export async function loadMoreCandidateVacanciesAction(rawInput: {
  offset: number;
  limit?: number;
  employmentType?: "all" | "full_time" | "part_time";
}): Promise<LoadMoreCandidateVacanciesResult> {
  const parsed = loadMoreVacanciesSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Parámetros inválidos.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Sesión requerida." };
    }

    const page = await fetchCandidateVacanciesPage(supabase, parsed.data);
    return { success: true, data: page };
  } catch (error: unknown) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudieron cargar más vacantes.",
    };
  }
}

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
