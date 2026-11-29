-- ============================================================================
-- Migration: 20261128223000_payroll_fiscal_tables_and_traceability.sql
-- Description:
--   1. Agrega las tarifas oficiales SAT Anexo 8 RMF 2025 y 2026 faltantes
--      (isr_brackets_semanal e isr_brackets_mensual) y subsidio al empleo 2025
--      a public.fiscal_parameters de forma idempotente.
--   2. Agrega trazabilidad de versión de parámetros fiscales usados en cada
--      nómina (company_payrolls.fiscal_parameters_version) y la propaga en
--      disperse_company_payroll_atomic con default NULL para compatibilidad.
--   Migración estrictamente aditiva: no modifica ni elimina datos existentes.
-- ============================================================================

INSERT INTO public.fiscal_parameters (
  parameter,
  value,
  vigencia_desde,
  vigencia_hasta,
  fuente,
  version
)
VALUES
  -- Subsidio al empleo 2025 (11.82% sobre UMA mensual 2025 = $406.54, tope $10,171.00)
  (
    'subsidio_empleo_mensual',
    '{"monto_mensual": 406.54, "porcentaje_uma_mensual": 0.1182, "tope_ingresos_mensual": 10171.00}'::jsonb,
    '2025-01-01',
    '2025-12-31',
    'SAT / Decreto Subsidio al Empleo 2025 (DOF 31-dic-2024)',
    '2025.1'
  ),
  -- Tarifa ISR Semanal 2025 (Art. 96 LISR, Anexo 8 RMF 2025)
  (
    'isr_brackets_semanal',
    '[
      {"lowerLimit": 0.01, "upperLimit": 171.78, "fixedFee": 0.00, "ratePercentage": 0.0192},
      {"lowerLimit": 171.79, "upperLimit": 1458.03, "fixedFee": 3.29, "ratePercentage": 0.0640},
      {"lowerLimit": 1458.04, "upperLimit": 2562.35, "fixedFee": 85.61, "ratePercentage": 0.1088},
      {"lowerLimit": 2562.36, "upperLimit": 2978.64, "fixedFee": 205.80, "ratePercentage": 0.1600},
      {"lowerLimit": 2978.65, "upperLimit": 3566.22, "fixedFee": 272.37, "ratePercentage": 0.1792},
      {"lowerLimit": 3566.23, "upperLimit": 7192.64, "fixedFee": 377.79, "ratePercentage": 0.2136},
      {"lowerLimit": 7192.65, "upperLimit": 11335.66, "fixedFee": 1151.99, "ratePercentage": 0.2352},
      {"lowerLimit": 11335.67, "upperLimit": 21643.30, "fixedFee": 2126.81, "ratePercentage": 0.3000},
      {"lowerLimit": 21643.31, "upperLimit": 28857.78, "fixedFee": 5219.13, "ratePercentage": 0.3200},
      {"lowerLimit": 28857.79, "upperLimit": 86573.34, "fixedFee": 7527.73, "ratePercentage": 0.3400},
      {"lowerLimit": 86573.35, "upperLimit": null, "fixedFee": 27151.04, "ratePercentage": 0.3500}
    ]'::jsonb,
    '2025-01-01',
    '2025-12-31',
    'SAT Anexo 8 RMF 2025 (Art. 96 LISR)',
    '2025.1'
  ),
  -- Tarifa ISR Semanal 2026 (Art. 96 LISR, Anexo 8 RMF 2026)
  (
    'isr_brackets_semanal',
    '[
      {"lowerLimit": 0.01, "upperLimit": 194.46, "fixedFee": 0.00, "ratePercentage": 0.0192},
      {"lowerLimit": 194.47, "upperLimit": 1650.67, "fixedFee": 3.71, "ratePercentage": 0.0640},
      {"lowerLimit": 1650.68, "upperLimit": 2900.87, "fixedFee": 96.95, "ratePercentage": 0.1088},
      {"lowerLimit": 2900.88, "upperLimit": 3372.11, "fixedFee": 232.96, "ratePercentage": 0.1600},
      {"lowerLimit": 3372.12, "upperLimit": 4037.32, "fixedFee": 308.35, "ratePercentage": 0.1792},
      {"lowerLimit": 4037.33, "upperLimit": 8142.75, "fixedFee": 427.56, "ratePercentage": 0.2136},
      {"lowerLimit": 8142.76, "upperLimit": 12834.08, "fixedFee": 1304.45, "ratePercentage": 0.2352},
      {"lowerLimit": 12834.09, "upperLimit": 24502.45, "fixedFee": 2407.86, "ratePercentage": 0.3000},
      {"lowerLimit": 24502.46, "upperLimit": 32669.91, "fixedFee": 5908.35, "ratePercentage": 0.3200},
      {"lowerLimit": 32669.92, "upperLimit": 98009.66, "fixedFee": 8521.94, "ratePercentage": 0.3400},
      {"lowerLimit": 98009.67, "upperLimit": null, "fixedFee": 30737.49, "ratePercentage": 0.3500}
    ]'::jsonb,
    '2026-01-01',
    '2026-12-31',
    'SAT Anexo 8 RMF 2026 (Art. 96 LISR)',
    '2026.1'
  ),
  -- Tarifa ISR Mensual 2025 (Art. 96 LISR, Anexo 8 RMF 2025)
  (
    'isr_brackets_mensual',
    '[
      {"lowerLimit": 0.01, "upperLimit": 746.04, "fixedFee": 0.00, "ratePercentage": 0.0192},
      {"lowerLimit": 746.05, "upperLimit": 6332.05, "fixedFee": 14.32, "ratePercentage": 0.0640},
      {"lowerLimit": 6332.06, "upperLimit": 11128.01, "fixedFee": 371.83, "ratePercentage": 0.1088},
      {"lowerLimit": 11128.02, "upperLimit": 12935.82, "fixedFee": 893.63, "ratePercentage": 0.1600},
      {"lowerLimit": 12935.83, "upperLimit": 15487.71, "fixedFee": 1182.88, "ratePercentage": 0.1792},
      {"lowerLimit": 15487.72, "upperLimit": 31236.49, "fixedFee": 1640.18, "ratePercentage": 0.2136},
      {"lowerLimit": 31236.50, "upperLimit": 49233.00, "fixedFee": 5004.12, "ratePercentage": 0.2352},
      {"lowerLimit": 49233.01, "upperLimit": 93993.90, "fixedFee": 9236.89, "ratePercentage": 0.3000},
      {"lowerLimit": 93993.91, "upperLimit": 125325.20, "fixedFee": 22665.17, "ratePercentage": 0.3200},
      {"lowerLimit": 125325.21, "upperLimit": 375975.61, "fixedFee": 32691.18, "ratePercentage": 0.3400},
      {"lowerLimit": 375975.62, "upperLimit": null, "fixedFee": 117912.32, "ratePercentage": 0.3500}
    ]'::jsonb,
    '2025-01-01',
    '2025-12-31',
    'SAT Anexo 8 RMF 2025 (Art. 96 LISR)',
    '2025.1'
  ),
  -- Tarifa ISR Mensual 2026 (Art. 96 LISR, Anexo 8 RMF 2026)
  (
    'isr_brackets_mensual',
    '[
      {"lowerLimit": 0.01, "upperLimit": 844.59, "fixedFee": 0.00, "ratePercentage": 0.0192},
      {"lowerLimit": 844.60, "upperLimit": 7168.51, "fixedFee": 16.22, "ratePercentage": 0.0640},
      {"lowerLimit": 7168.52, "upperLimit": 12598.02, "fixedFee": 420.95, "ratePercentage": 0.1088},
      {"lowerLimit": 12598.03, "upperLimit": 14644.64, "fixedFee": 1011.68, "ratePercentage": 0.1600},
      {"lowerLimit": 14644.65, "upperLimit": 17533.64, "fixedFee": 1339.14, "ratePercentage": 0.1792},
      {"lowerLimit": 17533.65, "upperLimit": 35362.83, "fixedFee": 1856.84, "ratePercentage": 0.2136},
      {"lowerLimit": 35362.84, "upperLimit": 55736.68, "fixedFee": 5665.16, "ratePercentage": 0.2352},
      {"lowerLimit": 55736.69, "upperLimit": 106410.50, "fixedFee": 10457.09, "ratePercentage": 0.3000},
      {"lowerLimit": 106410.51, "upperLimit": 141880.66, "fixedFee": 25659.23, "ratePercentage": 0.3200},
      {"lowerLimit": 141880.67, "upperLimit": 425641.99, "fixedFee": 37009.69, "ratePercentage": 0.3400},
      {"lowerLimit": 425642.00, "upperLimit": null, "fixedFee": 133488.54, "ratePercentage": 0.3500}
    ]'::jsonb,
    '2026-01-01',
    '2026-12-31',
    'SAT Anexo 8 RMF 2026 (Art. 96 LISR)',
    '2026.1'
  )
ON CONFLICT (parameter, vigencia_desde, version) DO NOTHING;

-- Trazabilidad de versión de parámetros fiscales usados en cada nómina
ALTER TABLE public.company_payrolls
ADD COLUMN IF NOT EXISTS fiscal_parameters_version jsonb;

COMMENT ON COLUMN public.company_payrolls.fiscal_parameters_version IS
  'Snapshot de versiones de public.fiscal_parameters aplicadas al calcular esta nómina (periodDate, uma_diaria, salario_minimo_general, subsidio_empleo_mensual, isr_brackets_*).';

-- Actualizar RPC atómico de dispersión con parámetro opcional para trazabilidad fiscal
CREATE OR REPLACE FUNCTION public.disperse_company_payroll_atomic(
  p_company_id uuid,
  p_period_name text,
  p_period_type text,
  p_start_date date,
  p_end_date date,
  p_payout_date date,
  p_total_gross numeric,
  p_total_overtime numeric,
  p_total_bonuses numeric,
  p_total_deductions numeric,
  p_total_net numeric,
  p_items jsonb,
  p_fiscal_parameters_version jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_payroll_id uuid;
BEGIN
  IF NOT (
    p_company_id = (SELECT auth.uid())
    OR public.user_has_company_access(p_company_id, ARRAY['owner', 'admin'])
  ) THEN
    RAISE EXCEPTION 'No autorizado para dispersar nómina en esta empresa.' USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La nómina debe incluir al menos un recibo de colaborador.';
  END IF;

  INSERT INTO public.company_payrolls (
    company_id, period_name, period_type, start_date, end_date, payout_date,
    status, dispersed_at, total_gross, total_overtime, total_bonuses,
    total_deductions, total_net, employees_count, fiscal_parameters_version, updated_at
  ) VALUES (
    p_company_id, p_period_name, COALESCE(p_period_type, 'quincenal'),
    p_start_date, p_end_date, p_payout_date,
    'pagada', now(), p_total_gross, p_total_overtime, p_total_bonuses,
    p_total_deductions, p_total_net, jsonb_array_length(p_items),
    p_fiscal_parameters_version, now()
  )
  ON CONFLICT (company_id, period_type, start_date, end_date) WHERE status <> 'superseded'
  DO UPDATE SET
    status = CASE WHEN public.company_payrolls.status = 'timbrada' THEN 'timbrada' ELSE 'pagada' END,
    dispersed_at = COALESCE(public.company_payrolls.dispersed_at, now()),
    total_gross = EXCLUDED.total_gross,
    total_overtime = EXCLUDED.total_overtime,
    total_bonuses = EXCLUDED.total_bonuses,
    total_deductions = EXCLUDED.total_deductions,
    total_net = EXCLUDED.total_net,
    employees_count = EXCLUDED.employees_count,
    fiscal_parameters_version = COALESCE(EXCLUDED.fiscal_parameters_version, public.company_payrolls.fiscal_parameters_version),
    updated_at = now()
  RETURNING id INTO v_payroll_id;

  INSERT INTO public.company_payroll_items (
    payroll_id, company_id, employee_id, employee_name, job_title, department,
    base_salary_period, days_worked, overtime_hours, overtime_pay,
    punctuality_bonus, attendance_bonus, performance_bonus,
    unjustified_absences, absence_deductions, late_arrivals, delay_deductions,
    imss_deduction, isr_estimated, total_perceptions, total_deductions, net_pay,
    bank_name, clabe, updated_at
  )
  SELECT
    v_payroll_id,
    p_company_id,
    (it->>'employee_id')::uuid,
    COALESCE(it->>'employee_name', 'Colaborador'),
    it->>'job_title',
    it->>'department',
    COALESCE((it->>'base_salary_period')::numeric, 0),
    COALESCE((it->>'days_worked')::numeric, 15),
    COALESCE((it->>'overtime_hours')::numeric, 0),
    COALESCE((it->>'overtime_pay')::numeric, 0),
    COALESCE((it->>'punctuality_bonus')::numeric, 0),
    COALESCE((it->>'attendance_bonus')::numeric, 0),
    COALESCE((it->>'performance_bonus')::numeric, 0),
    COALESCE((it->>'unjustified_absences')::numeric, 0),
    COALESCE((it->>'absence_deductions')::numeric, 0),
    COALESCE((it->>'late_arrivals')::integer, 0),
    COALESCE((it->>'delay_deductions')::numeric, 0),
    COALESCE((it->>'imss_deduction')::numeric, 0),
    COALESCE((it->>'isr_estimated')::numeric, 0),
    COALESCE((it->>'total_perceptions')::numeric, 0),
    COALESCE((it->>'total_deductions')::numeric, 0),
    COALESCE((it->>'net_pay')::numeric, 0),
    NULLIF(it->>'bank_name', ''),
    NULLIF(it->>'clabe', ''),
    now()
  FROM jsonb_array_elements(p_items) AS it
  ON CONFLICT (payroll_id, employee_id)
  DO UPDATE SET
    employee_name = EXCLUDED.employee_name,
    job_title = EXCLUDED.job_title,
    department = EXCLUDED.department,
    base_salary_period = EXCLUDED.base_salary_period,
    days_worked = EXCLUDED.days_worked,
    overtime_hours = EXCLUDED.overtime_hours,
    overtime_pay = EXCLUDED.overtime_pay,
    punctuality_bonus = EXCLUDED.punctuality_bonus,
    attendance_bonus = EXCLUDED.attendance_bonus,
    performance_bonus = EXCLUDED.performance_bonus,
    unjustified_absences = EXCLUDED.unjustified_absences,
    absence_deductions = EXCLUDED.absence_deductions,
    late_arrivals = EXCLUDED.late_arrivals,
    delay_deductions = EXCLUDED.delay_deductions,
    imss_deduction = EXCLUDED.imss_deduction,
    isr_estimated = EXCLUDED.isr_estimated,
    total_perceptions = EXCLUDED.total_perceptions,
    total_deductions = EXCLUDED.total_deductions,
    net_pay = EXCLUDED.net_pay,
    bank_name = EXCLUDED.bank_name,
    clabe = EXCLUDED.clabe,
    updated_at = now();

  RETURN v_payroll_id;
END;
$$;

REVOKE ALL ON FUNCTION public.disperse_company_payroll_atomic(uuid,text,text,date,date,date,numeric,numeric,numeric,numeric,numeric,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.disperse_company_payroll_atomic(uuid,text,text,date,date,date,numeric,numeric,numeric,numeric,numeric,jsonb,jsonb) TO authenticated, service_role;
