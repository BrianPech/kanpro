import { z } from "zod";

export const DEFAULT_MAINTENANCE_MESSAGE =
  "Estamos realizando mejoras en K'anPro. Volveremos muy pronto.";

export const updateOpsMaintenanceSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().min(1).max(500),
  estimatedEnd: z.string().trim().max(64).nullable().optional(),
});

export type UpdateOpsMaintenanceInput = z.infer<
  typeof updateOpsMaintenanceSchema
>;
