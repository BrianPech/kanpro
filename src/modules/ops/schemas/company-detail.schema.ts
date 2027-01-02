import { z } from "zod";

export const OPS_COMPANY_PLANS = ["basic", "pro", "enterprise"] as const;
export type OpsCompanyPlan = (typeof OPS_COMPANY_PLANS)[number];

export const OPS_COMPANY_STATUS_ACTIONS = [
  "approve",
  "reject",
  "suspend",
  "reactivate",
] as const;
export type OpsCompanyStatusAction =
  (typeof OPS_COMPANY_STATUS_ACTIONS)[number];

export const updateOpsCompanyStatusSchema = z.object({
  companyId: z.string().uuid(),
  action: z.enum(OPS_COMPANY_STATUS_ACTIONS),
});

export const updateOpsCompanyPlanSchema = z.object({
  companyId: z.string().uuid(),
  plan: z.enum(OPS_COMPANY_PLANS),
});

export type UpdateOpsCompanyStatusInput = z.infer<
  typeof updateOpsCompanyStatusSchema
>;
export type UpdateOpsCompanyPlanInput = z.infer<
  typeof updateOpsCompanyPlanSchema
>;
