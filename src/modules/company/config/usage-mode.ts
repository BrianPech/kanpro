export const COMPANY_USAGE_MODES = ["operativa", "laboral"] as const;
export type CompanyUsageMode = (typeof COMPANY_USAGE_MODES)[number];

export const COMPANY_USAGE_MODE_OPTIONS: readonly {
  value: CompanyUsageMode;
  title: string;
  description: string;
}[] = [
  {
    value: "operativa",
    title: "Operativa",
    description:
      "Para negocios que buscan organizar sus operaciones y administrar a sus empleados.",
  },
  {
    value: "laboral",
    title: "Laboral",
    description:
      "Para empresas que necesitan herramientas adicionales de administración y seguimiento laboral.",
  },
] as const;

export const LABORAL_ONLY_ROUTE_PREFIXES = [
  "/dashboard/company/contracts",
  "/dashboard/company/leaves",
  "/dashboard/company/incidents",
  "/dashboard/company/payroll",
  "/dashboard/company/evaluations",
  "/dashboard/company/rules",
  "/dashboard/company/reports",
] as const;

export function normalizeCompanyUsageMode(value: unknown): CompanyUsageMode {
  return value === "operativa" ? "operativa" : "laboral";
}

export function isRouteAllowedForUsageMode(
  urlOrPath: string,
  usageMode?: CompanyUsageMode | null
): boolean {
  if (usageMode !== "operativa") {
    return true;
  }

  const cleanPath = urlOrPath.split("?")[0]?.split("#")[0] || "";
  return !LABORAL_ONLY_ROUTE_PREFIXES.some(
    (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
  );
}
