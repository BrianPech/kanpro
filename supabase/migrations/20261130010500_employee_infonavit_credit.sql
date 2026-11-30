-- ============================================================================
-- Migration: 20261130010500_employee_infonavit_credit.sql
-- Description:
--   1. Agrega columnas de crédito INFONAVIT (Aviso de Retención de Descuentos)
--      a public.company_employees: número de crédito, modalidad y valor/factor.
--   2. Agrega infonavit_deduction a public.company_payroll_items y la persiste
--      en public.disperse_company_payroll_atomic.
--   Migración estrictamente aditiva: no modifica ni elimina datos existentes.
-- ============================================================================

ALTER TABLE public.company_employees
ADD COLUMN IF NOT EXISTS infonavit_credit_number text,
ADD COLUMN IF NOT EXISTS infonavit_discount_type text,
ADD COLUMN IF NOT EXISTS infonavit_discount_value numeric(10, 4);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'company_employees_infonavit_discount_type_check'
  ) THEN
    ALTER TABLE public.company_employees
    ADD CONSTRAINT company_employees_infonavit_discount_type_check
    CHECK (
      infonavit_discount_type IS NULL
      OR infonavit_discount_type IN ('porcentaje', 'cuota_fija', 'vsm_uma')
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'company_employees_infonavit_discount_value_check'
  ) THEN
    ALTER TABLE public.company_employees
    ADD CONSTRAINT company_employees_infonavit_discount_value_check
    CHECK (
      infonavit_discount_value IS NULL
      OR infonavit_discount_value >= 0
    );
  END IF;
END $$;

COMMENT ON COLUMN public.company_employees.infonavit_credit_number IS
  'Número de crédito INFONAVIT (10 dígitos del Aviso de Retención de Descuentos).';
COMMENT ON COLUMN public.company_employees.infonavit_discount_type IS
  'Modalidad de retención INFONAVIT: porcentaje (sobre SBC), cuota_fija (MXN mensual) o vsm_uma (factor mensual en UMA/UMI).';
COMMENT ON COLUMN public.company_employees.infonavit_discount_value IS
  'Valor o factor de descuento INFONAVIT según la modalidad configurada.';

ALTER TABLE public.company_payroll_items
ADD COLUMN IF NOT EXISTS infonavit_deduction numeric(12, 2) NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.company_payroll_items.infonavit_deduction IS
  'Retención de amortización de crédito INFONAVIT aplicada en el periodo (Art. 110 fracc. III LFT).';

-- Actualizar RPC atómico de dispersión para persistir infonavit_deduction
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
    imss_deduction, isr_estimated, infonavit_deduction,
    total_perceptions, total_deductions, net_pay,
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
    COALESCE((it->>'infonavit_deduction')::numeric, 0),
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
    infonavit_deduction = EXCLUDED.infonavit_deduction,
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
