import type {
  FiscalParameterBundle,
  FiscalParameterName,
  FiscalParameterRecord,
  FiscalParametersRepository,
} from "@/modules/company/repositories/fiscal-parameters.repository";

export const FISCAL_BUNDLE_2026_FEB: FiscalParameterBundle = {
  uma_diaria: {
    id: "fp-uma-2026",
    parameter: "uma_diaria",
    value: { diaria: 117.31, mensual: 3566.22, anual: 42794.64 },
    vigenciaDesde: "2026-02-01",
    vigenciaHasta: "2027-01-31",
    fuente: "INEGI (DOF 09-ene-2026)",
    version: "2026.1",
  },
  salario_minimo_general: {
    id: "fp-smg-2026",
    parameter: "salario_minimo_general",
    value: { general: 315.04, frontera_norte: 440.87 },
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: "2026-12-31",
    fuente: "CONASAMI (DOF 09-dic-2025)",
    version: "2026.1",
  },
  subsidio_empleo_mensual: {
    id: "fp-sub-2026-2",
    parameter: "subsidio_empleo_mensual",
    value: {
      monto_mensual: 535.65,
      porcentaje_uma_mensual: 0.1502,
      tope_ingresos_mensual: 11492.66,
    },
    vigenciaDesde: "2026-02-01",
    vigenciaHasta: "2026-12-31",
    fuente: "SAT / Decreto Subsidio al Empleo (Feb-Dic 2026)",
    version: "2026.2",
  },
  isr_brackets_semanal: {
    id: "fp-isr-sem-2026",
    parameter: "isr_brackets_semanal",
    value: [
      { lowerLimit: 0.01, upperLimit: 194.46, fixedFee: 0.0, ratePercentage: 0.0192 },
      { lowerLimit: 194.47, upperLimit: 1650.67, fixedFee: 3.71, ratePercentage: 0.064 },
      { lowerLimit: 1650.68, upperLimit: 2900.87, fixedFee: 96.95, ratePercentage: 0.1088 },
      { lowerLimit: 2900.88, upperLimit: 3372.11, fixedFee: 232.96, ratePercentage: 0.16 },
      { lowerLimit: 3372.12, upperLimit: 4037.32, fixedFee: 308.35, ratePercentage: 0.1792 },
      { lowerLimit: 4037.33, upperLimit: 8142.75, fixedFee: 427.56, ratePercentage: 0.2136 },
      { lowerLimit: 8142.76, upperLimit: 12834.08, fixedFee: 1304.45, ratePercentage: 0.2352 },
      { lowerLimit: 12834.09, upperLimit: 24502.45, fixedFee: 2407.86, ratePercentage: 0.3 },
      { lowerLimit: 24502.46, upperLimit: 32669.91, fixedFee: 5908.35, ratePercentage: 0.32 },
      { lowerLimit: 32669.92, upperLimit: 98009.66, fixedFee: 8521.94, ratePercentage: 0.34 },
      { lowerLimit: 98009.67, upperLimit: null, fixedFee: 30737.49, ratePercentage: 0.35 },
    ],
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: "2026-12-31",
    fuente: "SAT Anexo 8 RMF 2026 (Art. 96 LISR)",
    version: "2026.1",
  },
  isr_brackets_quincenal: {
    id: "fp-isr-qna-2026",
    parameter: "isr_brackets_quincenal",
    value: [
      { lowerLimit: 0.01, upperLimit: 416.7, fixedFee: 0.0, ratePercentage: 0.0192 },
      { lowerLimit: 416.71, upperLimit: 3537.15, fixedFee: 7.95, ratePercentage: 0.064 },
      { lowerLimit: 3537.16, upperLimit: 6216.15, fixedFee: 207.75, ratePercentage: 0.1088 },
      { lowerLimit: 6216.16, upperLimit: 7225.95, fixedFee: 499.2, ratePercentage: 0.16 },
      { lowerLimit: 7225.96, upperLimit: 8651.4, fixedFee: 660.75, ratePercentage: 0.1792 },
      { lowerLimit: 8651.41, upperLimit: 17448.75, fixedFee: 916.2, ratePercentage: 0.2136 },
      { lowerLimit: 17448.76, upperLimit: 27501.6, fixedFee: 2795.25, ratePercentage: 0.2352 },
      { lowerLimit: 27501.61, upperLimit: 52505.25, fixedFee: 5159.7, ratePercentage: 0.3 },
      { lowerLimit: 52505.26, upperLimit: 70006.95, fixedFee: 12660.75, ratePercentage: 0.32 },
      { lowerLimit: 70006.96, upperLimit: 210020.7, fixedFee: 18261.3, ratePercentage: 0.34 },
      { lowerLimit: 210020.71, upperLimit: null, fixedFee: 65866.05, ratePercentage: 0.35 },
    ],
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: "2026-12-31",
    fuente: "SAT Anexo 8 RMF 2026 (Art. 96 LISR)",
    version: "2026.1",
  },
  isr_brackets_mensual: {
    id: "fp-isr-men-2026",
    parameter: "isr_brackets_mensual",
    value: [
      { lowerLimit: 0.01, upperLimit: 844.59, fixedFee: 0.0, ratePercentage: 0.0192 },
      { lowerLimit: 844.6, upperLimit: 7168.51, fixedFee: 16.22, ratePercentage: 0.064 },
      { lowerLimit: 7168.52, upperLimit: 12598.02, fixedFee: 420.95, ratePercentage: 0.1088 },
      { lowerLimit: 12598.03, upperLimit: 14644.64, fixedFee: 1011.68, ratePercentage: 0.16 },
      { lowerLimit: 14644.65, upperLimit: 17533.64, fixedFee: 1339.14, ratePercentage: 0.1792 },
      { lowerLimit: 17533.65, upperLimit: 35362.83, fixedFee: 1856.84, ratePercentage: 0.2136 },
      { lowerLimit: 35362.84, upperLimit: 55736.68, fixedFee: 5665.16, ratePercentage: 0.2352 },
      { lowerLimit: 55736.69, upperLimit: 106410.5, fixedFee: 10457.09, ratePercentage: 0.3 },
      { lowerLimit: 106410.51, upperLimit: 141880.66, fixedFee: 25659.23, ratePercentage: 0.32 },
      { lowerLimit: 141880.67, upperLimit: 425641.99, fixedFee: 37009.69, ratePercentage: 0.34 },
      { lowerLimit: 425642.0, upperLimit: null, fixedFee: 133488.54, ratePercentage: 0.35 },
    ],
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: "2026-12-31",
    fuente: "SAT Anexo 8 RMF 2026 (Art. 96 LISR)",
    version: "2026.1",
  },
};

export function createMockFiscalParametersRepo(
  bundle: FiscalParameterBundle = FISCAL_BUNDLE_2026_FEB
): FiscalParametersRepository {
  return {
    async getParameter<K extends FiscalParameterName>(name: K) {
      return (bundle[name] ?? null) as FiscalParameterRecord<K> | null;
    },
    async listForPeriod() {
      return bundle;
    },
  };
}
