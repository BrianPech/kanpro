import { z } from "zod";

export const REPORT_TARGET_TYPES = ["company", "vacancy", "profile"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  "illegal",
  "fraud",
  "harassment",
  "spam",
  "inaccurate",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ["pending", "in_review", "resolved"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MODERATION_ACTIONS = [
  "dismiss",
  "hide",
  "warn",
  "suspend",
] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export const createReportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: z.string().uuid(),
  reason: z.enum(REPORT_REASONS),
  comment: z.string().trim().max(500).optional(),
});

export const markCaseInReviewSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: z.string().uuid(),
});

export const resolveModerationCaseSchema = z
  .object({
    targetType: z.enum(REPORT_TARGET_TYPES),
    targetId: z.string().uuid(),
    action: z.enum(MODERATION_ACTIONS),
    note: z.string().trim().max(500).default(""),
  })
  .refine(
    (data) => data.action === "dismiss" || data.note.length >= 5,
    {
      path: ["note"],
      message: "reason_required",
    }
  );

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ResolveModerationCaseInput = z.infer<
  typeof resolveModerationCaseSchema
>;
