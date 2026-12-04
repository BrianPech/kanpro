-- ============================================================================
-- Migration: 20261204020000_fiscal_parameters_isr_anual.sql
-- Description:
--   Siembra la tarifa anual de ISR (Art. 152 LISR / Anexo 8 RMF) en
--   public.fiscal_parameters para el cálculo del Ajuste Anual de ISR (Art. 97).
--   Migración estrictamente aditiva e idempotente.
-- ============================================================================

INSERT INTO public.fiscal_parameters (
  parameter,
  value,
  vigencia_desde,
  vigencia_hasta,
  fuente,
  version
)
VALUES (
  'isr_brackets_anual',
  '[
    {"lowerLimit": 0.01, "upperLimit": 8952.49, "fixedFee": 0.00, "ratePercentage": 0.0192},
    {"lowerLimit": 8952.50, "upperLimit": 75984.55, "fixedFee": 171.88, "ratePercentage": 0.0640},
    {"lowerLimit": 75984.56, "upperLimit": 133536.07, "fixedFee": 4461.94, "ratePercentage": 0.1088},
    {"lowerLimit": 133536.08, "upperLimit": 155229.80, "fixedFee": 10723.55, "ratePercentage": 0.1600},
    {"lowerLimit": 155229.81, "upperLimit": 185852.57, "fixedFee": 14194.54, "ratePercentage": 0.1792},
    {"lowerLimit": 185852.58, "upperLimit": 374837.88, "fixedFee": 19682.13, "ratePercentage": 0.2136},
    {"lowerLimit": 374837.89, "upperLimit": 590795.99, "fixedFee": 60049.40, "ratePercentage": 0.2352},
    {"lowerLimit": 590796.00, "upperLimit": 1127926.84, "fixedFee": 110842.74, "ratePercentage": 0.3000},
    {"lowerLimit": 1127926.85, "upperLimit": 1503902.46, "fixedFee": 271981.99, "ratePercentage": 0.3200},
    {"lowerLimit": 1503902.47, "upperLimit": 4511707.37, "fixedFee": 392294.17, "ratePercentage": 0.3400},
    {"lowerLimit": 4511707.38, "upperLimit": null, "fixedFee": 1414947.85, "ratePercentage": 0.3500}
  ]'::jsonb,
  '2025-01-01',
  NULL,
  'Anexo 8 RMF — Tarifa Anual Art. 152 LISR',
  '2025-2026-anexo8'
)
ON CONFLICT DO NOTHING;
