-- ============================================================================
-- Migration: 20261126190443_fiscal_parameters.sql
-- Description: Crea catálogo versionado public.fiscal_parameters para el motor
--              de nómina (UMA, salario mínimo, subsidio al empleo, ISR Art. 96)
--              con vigencias por fecha, RLS y seed 2025/2026 idempotente.
--              Migración estrictamente aditiva: no modifica ni elimina datos.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.fiscal_parameters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parameter text NOT NULL,
  value jsonb NOT NULL,
  vigencia_desde date NOT NULL,
  vigencia_hasta date,
  fuente text NOT NULL,
  version text NOT NULL DEFAULT '1.0',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fiscal_parameters_vigencia_check
    CHECK (vigencia_hasta IS NULL OR vigencia_hasta >= vigencia_desde),
  CONSTRAINT fiscal_parameters_unique_version
    UNIQUE (parameter, vigencia_desde, version)
);

COMMENT ON TABLE public.fiscal_parameters IS
  'Parámetros fiscales federales versionados por vigencia (UMA, ISR Art. 96, salario mínimo, subsidio al empleo) para el módulo de Nómina.';

CREATE INDEX IF NOT EXISTS idx_fiscal_parameters_lookup
  ON public.fiscal_parameters (parameter, vigencia_desde DESC, vigencia_hasta);

CREATE INDEX IF NOT EXISTS idx_fiscal_parameters_vigencia
  ON public.fiscal_parameters (vigencia_desde, vigencia_hasta);

-- Row Level Security (catálogo federal: lectura a usuarios autenticados, escritura solo admin)
ALTER TABLE public.fiscal_parameters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read fiscal_parameters" ON public.fiscal_parameters;
CREATE POLICY "Authenticated users can read fiscal_parameters"
  ON public.fiscal_parameters
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert fiscal_parameters" ON public.fiscal_parameters;
CREATE POLICY "Admins can insert fiscal_parameters"
  ON public.fiscal_parameters
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  );

DROP POLICY IF EXISTS "Admins can update fiscal_parameters" ON public.fiscal_parameters;
CREATE POLICY "Admins can update fiscal_parameters"
  ON public.fiscal_parameters
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  );

DROP POLICY IF EXISTS "Admins can delete fiscal_parameters" ON public.fiscal_parameters;
CREATE POLICY "Admins can delete fiscal_parameters"
  ON public.fiscal_parameters
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  );

-- Seed idempotente de vigencias 2025 y 2026
INSERT INTO public.fiscal_parameters (
  parameter,
  value,
  vigencia_desde,
  vigencia_hasta,
  fuente,
  version
)
VALUES
  -- UMA 2025 (vigente del 1 feb 2025 al 31 ene 2026)
  (
    'uma_diaria',
    '{"diaria": 113.14, "mensual": 3439.46, "anual": 41273.52}'::jsonb,
    '2025-02-01',
    '2026-01-31',
    'INEGI (DOF 10-ene-2025)',
    '2025.1'
  ),
  -- UMA 2026 (vigente del 1 feb 2026 al 31 ene 2027)
  (
    'uma_diaria',
    '{"diaria": 117.31, "mensual": 3566.22, "anual": 42794.64}'::jsonb,
    '2026-02-01',
    '2027-01-31',
    'INEGI (DOF 09-ene-2026)',
    '2026.1'
  ),
  -- Salario Mínimo 2025
  (
    'salario_minimo_general',
    '{"general": 278.80, "frontera_norte": 419.88}'::jsonb,
    '2025-01-01',
    '2025-12-31',
    'CONASAMI (DOF 19-dic-2024)',
    '2025.1'
  ),
  -- Salario Mínimo 2026
  (
    'salario_minimo_general',
    '{"general": 315.04, "frontera_norte": 440.87}'::jsonb,
    '2026-01-01',
    '2026-12-31',
    'CONASAMI (DOF 09-dic-2025)',
    '2026.1'
  ),
  -- Subsidio al empleo Enero 2026 (factor transitorio 15.59% sobre UMA mensual 2025)
  (
    'subsidio_empleo_mensual',
    '{"monto_mensual": 536.21, "porcentaje_uma_mensual": 0.1559, "tope_ingresos_mensual": 11492.66}'::jsonb,
    '2026-01-01',
    '2026-01-31',
    'SAT / Decreto Subsidio al Empleo (Transitorio Ene 2026)',
    '2026.1'
  ),
  -- Subsidio al empleo Feb-Dic 2026 (15.02% sobre UMA mensual 2026)
  (
    'subsidio_empleo_mensual',
    '{"monto_mensual": 535.65, "porcentaje_uma_mensual": 0.1502, "tope_ingresos_mensual": 11492.66}'::jsonb,
    '2026-02-01',
    '2026-12-31',
    'SAT / Decreto Subsidio al Empleo (Feb-Dic 2026)',
    '2026.2'
  ),
  -- Tarifa ISR Quincenal 2025 (Art. 96 LISR, Anexo 8 RMF 2025)
  (
    'isr_brackets_quincenal',
    '[
      {"lowerLimit": 0.01, "upperLimit": 368.10, "fixedFee": 0.00, "ratePercentage": 0.0192},
      {"lowerLimit": 368.11, "upperLimit": 3124.35, "fixedFee": 7.05, "ratePercentage": 0.0640},
      {"lowerLimit": 3124.36, "upperLimit": 5490.75, "fixedFee": 183.45, "ratePercentage": 0.1088},
      {"lowerLimit": 5490.76, "upperLimit": 6382.80, "fixedFee": 441.00, "ratePercentage": 0.1600},
      {"lowerLimit": 6382.81, "upperLimit": 7641.90, "fixedFee": 583.65, "ratePercentage": 0.1792},
      {"lowerLimit": 7641.91, "upperLimit": 15412.80, "fixedFee": 809.55, "ratePercentage": 0.2136},
      {"lowerLimit": 15412.81, "upperLimit": 24290.70, "fixedFee": 2468.55, "ratePercentage": 0.2352},
      {"lowerLimit": 24290.71, "upperLimit": 46378.50, "fixedFee": 4557.45, "ratePercentage": 0.3000},
      {"lowerLimit": 46378.51, "upperLimit": 61838.10, "fixedFee": 11183.85, "ratePercentage": 0.3200},
      {"lowerLimit": 61838.11, "upperLimit": 185514.30, "fixedFee": 16130.85, "ratePercentage": 0.3400},
      {"lowerLimit": 185514.31, "upperLimit": null, "fixedFee": 58180.80, "ratePercentage": 0.3500}
    ]'::jsonb,
    '2025-01-01',
    '2025-12-31',
    'SAT Anexo 8 RMF 2025 (Art. 96 LISR)',
    '2025.1'
  ),
  -- Tarifa ISR Quincenal 2026 (Art. 96 LISR, Anexo 8 RMF 2026)
  (
    'isr_brackets_quincenal',
    '[
      {"lowerLimit": 0.01, "upperLimit": 416.70, "fixedFee": 0.00, "ratePercentage": 0.0192},
      {"lowerLimit": 416.71, "upperLimit": 3537.15, "fixedFee": 7.95, "ratePercentage": 0.0640},
      {"lowerLimit": 3537.16, "upperLimit": 6216.15, "fixedFee": 207.75, "ratePercentage": 0.1088},
      {"lowerLimit": 6216.16, "upperLimit": 7225.95, "fixedFee": 499.20, "ratePercentage": 0.1600},
      {"lowerLimit": 7225.96, "upperLimit": 8651.40, "fixedFee": 660.75, "ratePercentage": 0.1792},
      {"lowerLimit": 8651.41, "upperLimit": 17448.75, "fixedFee": 916.20, "ratePercentage": 0.2136},
      {"lowerLimit": 17448.76, "upperLimit": 27501.60, "fixedFee": 2795.25, "ratePercentage": 0.2352},
      {"lowerLimit": 27501.61, "upperLimit": 52505.25, "fixedFee": 5159.70, "ratePercentage": 0.3000},
      {"lowerLimit": 52505.26, "upperLimit": 70006.95, "fixedFee": 12660.75, "ratePercentage": 0.3200},
      {"lowerLimit": 70006.96, "upperLimit": 210020.70, "fixedFee": 18261.30, "ratePercentage": 0.3400},
      {"lowerLimit": 210020.71, "upperLimit": null, "fixedFee": 65866.05, "ratePercentage": 0.3500}
    ]'::jsonb,
    '2026-01-01',
    '2026-12-31',
    'SAT Anexo 8 RMF 2026 (Art. 96 LISR)',
    '2026.1'
  )
ON CONFLICT (parameter, vigencia_desde, version) DO NOTHING;
