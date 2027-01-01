import { z } from "zod";

export const createOpsCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const renameOpsCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
});

export const toggleOpsCategorySchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean(),
});

export const deleteOpsCategorySchema = z.object({
  id: z.string().uuid(),
});

export type CreateOpsCategoryInput = z.infer<typeof createOpsCategorySchema>;
export type RenameOpsCategoryInput = z.infer<typeof renameOpsCategorySchema>;
export type ToggleOpsCategoryInput = z.infer<typeof toggleOpsCategorySchema>;
export type DeleteOpsCategoryInput = z.infer<typeof deleteOpsCategorySchema>;
