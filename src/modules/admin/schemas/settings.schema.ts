import { z } from "zod";
import type { DemoRolloutConfig } from "@/modules/company/config/demo-rollout";

export type SystemSettingsMap = {
  demo_rollout?: DemoRolloutConfig;
  general?: {
    appName: string;
    language: string;
    timezone: string;
    currency: string;
  };
  security?: {
    require2FA: boolean;
    sessionTimeoutMinutes: number;
    maxLoginAttempts: number;
  };
  notifications?: {
    candidateDailyDigest: boolean;
    slaAlerts: boolean;
    systemNotificationEmail: string;
  };
  privacy?: {
    cvRetentionMonths: number;
    autoAnonymizeRejected: boolean;
  };
  [key: string]: unknown;
};

export const systemSettingsSchema = z.record(
  z.string().min(1, "La clave de configuración no puede estar vacía").max(100),
  z.unknown()
);

export type SystemSettingsInput = z.infer<typeof systemSettingsSchema>;
