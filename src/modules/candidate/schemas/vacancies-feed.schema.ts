import { z } from "zod";

export const getVacanciesByLocationSchema = z.object({
  searchQuery: z.string().trim().max(200).optional(),
  locationQuery: z.string().trim().max(200).optional(),
  categoryQuery: z.string().trim().max(100).optional(),
  modalityQuery: z.string().trim().max(100).optional(),
  page: z.number().int().min(0).default(0),
  limit: z.number().int().min(0).max(100).default(20),
});

export type GetVacanciesByLocationInput = z.infer<
  typeof getVacanciesByLocationSchema
>;
