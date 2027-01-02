import { z } from "zod";

export const OPS_USER_FILTERS = [
  "all",
  "candidate",
  "company",
  "blocked",
] as const;
export type OpsUserFilter = (typeof OPS_USER_FILTERS)[number];

export const listOpsUsersSchema = z.object({
  query: z.string().trim().max(120).default(""),
  filter: z.enum(OPS_USER_FILTERS).default("all"),
  page: z.number().int().min(1).max(1000).default(1),
});

export const opsUserIdSchema = z.object({
  userId: z.string().uuid(),
});

export const blockOpsUserSchema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(5).max(300),
});

export type ListOpsUsersInput = z.infer<typeof listOpsUsersSchema>;
export type BlockOpsUserInput = z.infer<typeof blockOpsUserSchema>;
