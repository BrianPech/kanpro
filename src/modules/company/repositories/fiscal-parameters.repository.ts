import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/types/supabase";

export type FiscalParameterRow = Database["public"]["Tables"]["fiscal_parameters"]["Row"];

export const umaParameterSchema = z.object({
  diaria: z.number().positive(),
  mensual: z.number().positive(),
  anual: z.number().positive(),
});

export const salarioMinimoParameterSchema = z.object({
  general: z.number().positive(),
  frontera_norte: z.number().positive(),
});

export const subsidioEmpleoParameterSchema = z.object({
  monto_mensual: z.number().nonnegative(),
  porcentaje_uma_mensual: z.number().nonnegative(),
  tope_ingresos_mensual: z.number().positive(),
});

export const isrBracketSchema = z.object({
  lowerLimit: z.number().nonnegative(),
  upperLimit: z.number().positive().nullable(),
  fixedFee: z.number().nonnegative(),
  ratePercentage: z.number().min(0).max(1),
});

export const isrBracketsParameterSchema = z.array(isrBracketSchema).min(1);

export const FISCAL_PARAMETER_SCHEMAS = {
  uma_diaria: umaParameterSchema,
  salario_minimo_general: salarioMinimoParameterSchema,
  subsidio_empleo_mensual: subsidioEmpleoParameterSchema,
  isr_brackets_semanal: isrBracketsParameterSchema,
  isr_brackets_quincenal: isrBracketsParameterSchema,
  isr_brackets_mensual: isrBracketsParameterSchema,
  isr_brackets_anual: isrBracketsParameterSchema,
} as const;

export type FiscalParameterName = keyof typeof FISCAL_PARAMETER_SCHEMAS;
export type FiscalPeriodicity = "semanal" | "quincenal" | "mensual";
export type IsrBracketsParameterName = `isr_brackets_${FiscalPeriodicity}`;

export type FiscalParameterValueMap = {
  [K in FiscalParameterName]: z.infer<(typeof FISCAL_PARAMETER_SCHEMAS)[K]>;
};

export type UmaParameterValue = FiscalParameterValueMap["uma_diaria"];
export type SalarioMinimoParameterValue = FiscalParameterValueMap["salario_minimo_general"];
export type SubsidioEmpleoParameterValue = FiscalParameterValueMap["subsidio_empleo_mensual"];
export type IsrBracketValue = z.infer<typeof isrBracketSchema>;

export interface FiscalParameterRecord<K extends FiscalParameterName = FiscalParameterName> {
  id: string;
  parameter: K;
  value: FiscalParameterValueMap[K];
  vigenciaDesde: string;
  vigenciaHasta: string | null;
  fuente: string;
  version: string;
}

export type FiscalParameterBundle = Partial<{
  [K in FiscalParameterName]: FiscalParameterRecord<K>;
}>;

export interface FiscalParametersVersionSnapshot {
  periodDate: string;
  uma_diaria: string;
  salario_minimo_general: string;
  subsidio_empleo_mensual: string;
  isr_brackets: Record<string, string>;
}

export interface ResolvedPayrollFiscalParameters {
  periodDate: string;
  uma: FiscalParameterRecord<"uma_diaria">;
  salarioMinimo: FiscalParameterRecord<"salario_minimo_general">;
  subsidioEmpleo: FiscalParameterRecord<"subsidio_empleo_mensual">;
  isrBracketsByPeriodicity: Partial<Record<FiscalPeriodicity, FiscalParameterRecord<IsrBracketsParameterName>>>;
  versionSnapshot: FiscalParametersVersionSnapshot;
}

export class MissingFiscalParametersError extends Error {
  constructor(
    public readonly periodDate: string,
    public readonly missingParameters: readonly FiscalParameterName[]
  ) {
    super(
      `Cálculo de nómina bloqueado: faltan parámetros fiscales vigentes para el periodo ${periodDate} (${missingParameters.join(", ")}).`
    );
    this.name = "MissingFiscalParametersError";
  }
}

export function normalizeFiscalPeriodicity(raw?: string | null): FiscalPeriodicity {
  const normalized = (raw ?? "quincenal").toLowerCase().trim();
  if (normalized === "semanal") return "semanal";
  if (normalized === "mensual") return "mensual";
  return "quincenal";
}

export function getIsrParameterNameForPeriodicity(
  periodicity: FiscalPeriodicity
): IsrBracketsParameterName {
  return `isr_brackets_${periodicity}`;
}

/**
 * Valida que el paquete de parámetros fiscales contenga todos los parámetros obligatorios
 * para el periodo y las periodicidades requeridas. Bloquea el cálculo si falta alguno.
 */
export function resolveRequiredPayrollFiscalParameters(
  bundle: FiscalParameterBundle,
  periodDate: string,
  requiredPeriodicities: readonly FiscalPeriodicity[]
): ResolvedPayrollFiscalParameters {
  const uniquePeriodicities = Array.from(new Set(requiredPeriodicities));
  const missing: FiscalParameterName[] = [];

  if (!bundle.uma_diaria) missing.push("uma_diaria");
  if (!bundle.salario_minimo_general) missing.push("salario_minimo_general");
  if (!bundle.subsidio_empleo_mensual) missing.push("subsidio_empleo_mensual");

  const isrBracketsByPeriodicity: Partial<
    Record<FiscalPeriodicity, FiscalParameterRecord<IsrBracketsParameterName>>
  > = {};
  const isrVersions: Record<string, string> = {};

  for (const periodicity of uniquePeriodicities) {
    const paramName = getIsrParameterNameForPeriodicity(periodicity);
    const record = bundle[paramName];
    if (!record) {
      missing.push(paramName);
    } else {
      isrBracketsByPeriodicity[periodicity] = record;
      isrVersions[paramName] = record.version;
    }
  }

  if (missing.length > 0) {
    throw new MissingFiscalParametersError(periodDate, missing);
  }

  const uma = bundle.uma_diaria!;
  const salarioMinimo = bundle.salario_minimo_general!;
  const subsidioEmpleo = bundle.subsidio_empleo_mensual!;

  return {
    periodDate,
    uma,
    salarioMinimo,
    subsidioEmpleo,
    isrBracketsByPeriodicity,
    versionSnapshot: {
      periodDate,
      uma_diaria: uma.version,
      salario_minimo_general: salarioMinimo.version,
      subsidio_empleo_mensual: subsidioEmpleo.version,
      isr_brackets: isrVersions,
    },
  };
}

/**
 * Contrato de acceso a parámetros fiscales federales versionados por fecha de periodo.
 * Catálogo global de solo lectura para empresas autenticadas (sin aislamiento por company_id).
 */
export interface FiscalParametersRepository {
  getParameter<K extends FiscalParameterName>(
    name: K,
    periodDate: string
  ): Promise<FiscalParameterRecord<K> | null>;
  listForPeriod(periodDate: string): Promise<FiscalParameterBundle>;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function assertIsoDate(periodDate: string): void {
  if (!ISO_DATE_RE.test(periodDate)) {
    throw new Error(`Fecha de periodo inválida "${periodDate}". Se espera formato YYYY-MM-DD.`);
  }
}

function parseFiscalRow<K extends FiscalParameterName>(
  name: K,
  row: FiscalParameterRow
): FiscalParameterRecord<K> {
  const parsed = FISCAL_PARAMETER_SCHEMAS[name].safeParse(row.value);
  if (!parsed.success) {
    throw new Error(
      `Valor inválido para parámetro fiscal "${name}" (versión ${row.version}): ${parsed.error.message}`
    );
  }

  return {
    id: row.id,
    parameter: name,
    value: parsed.data as FiscalParameterValueMap[K],
    vigenciaDesde: row.vigencia_desde,
    vigenciaHasta: row.vigencia_hasta,
    fuente: row.fuente,
    version: row.version,
  };
}

/**
 * Implementación Supabase del repositorio de parámetros fiscales usando cliente autenticado con RLS.
 */
export class SupabaseFiscalParametersRepository implements FiscalParametersRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async getParameter<K extends FiscalParameterName>(
    name: K,
    periodDate: string
  ): Promise<FiscalParameterRecord<K> | null> {
    assertIsoDate(periodDate);

    const { data, error } = await this.supabase
      .from("fiscal_parameters")
      .select("*")
      .eq("parameter", name)
      .lte("vigencia_desde", periodDate)
      .or(`vigencia_hasta.is.null,vigencia_hasta.gte.${periodDate}`)
      .order("vigencia_desde", { ascending: false })
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message || `Error al consultar parámetro fiscal "${name}".`);
    }

    if (!data) {
      return null;
    }

    return parseFiscalRow(name, data);
  }

  async listForPeriod(periodDate: string): Promise<FiscalParameterBundle> {
    assertIsoDate(periodDate);

    const { data, error } = await this.supabase
      .from("fiscal_parameters")
      .select("*")
      .lte("vigencia_desde", periodDate)
      .or(`vigencia_hasta.is.null,vigencia_hasta.gte.${periodDate}`)
      .order("vigencia_desde", { ascending: false })
      .order("version", { ascending: false });

    if (error) {
      throw new Error(error.message || "Error al consultar parámetros fiscales del periodo.");
    }

    const bundle: FiscalParameterBundle = {};
    for (const row of data ?? []) {
      switch (row.parameter) {
        case "uma_diaria":
          bundle.uma_diaria ??= parseFiscalRow("uma_diaria", row);
          break;
        case "salario_minimo_general":
          bundle.salario_minimo_general ??= parseFiscalRow("salario_minimo_general", row);
          break;
        case "subsidio_empleo_mensual":
          bundle.subsidio_empleo_mensual ??= parseFiscalRow("subsidio_empleo_mensual", row);
          break;
        case "isr_brackets_semanal":
          bundle.isr_brackets_semanal ??= parseFiscalRow("isr_brackets_semanal", row);
          break;
        case "isr_brackets_quincenal":
          bundle.isr_brackets_quincenal ??= parseFiscalRow("isr_brackets_quincenal", row);
          break;
        case "isr_brackets_mensual":
          bundle.isr_brackets_mensual ??= parseFiscalRow("isr_brackets_mensual", row);
          break;
      }
    }

    return bundle;
  }
}
