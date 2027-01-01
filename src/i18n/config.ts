export const OPS_LOCALE_COOKIE = "kanpro_ops_locale";

export const SUPPORTED_LOCALES = ["es", "en"] as const;
export type OpsLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: OpsLocale = "es";

export function normalizeLocale(value: string | undefined): OpsLocale {
  return value === "en" ? "en" : DEFAULT_LOCALE;
}
