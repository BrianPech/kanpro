-- ============================================================================
-- Fase 1: Remediación de Seguridad, RLS, Integridad RPC y Webhook Recuperable
-- Módulo de Empresas (Kanpro)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Retención proporcional y protección contra cascadas en company_employees
--    Elimina la regresión FOR DELETE de 20261208010309 y añade trigger defensivo
--    que bloquea borrado físico por usuarios authenticated/anon (permite solo
--    mantenimiento aprobado / expiración de retención vía service_role/superuser).
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Companies can delete own employees" ON public.company_employees;
DROP POLICY IF EXISTS "Companies can delete employees" ON public.company_employees;

CREATE OR REPLACE FUNCTION public.prevent_company_employee_physical_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF app_private.is_service_or_superuser() THEN
    RETURN OLD;
  END IF;

  RAISE EXCEPTION 'El borrado físico de colaboradores no está permitido; utilice baja lógica o el proceso aprobado de retención.'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_company_employee_physical_delete ON public.company_employees;
CREATE TRIGGER trg_prevent_company_employee_physical_delete
  BEFORE DELETE ON public.company_employees
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_company_employee_physical_delete();

-- ----------------------------------------------------------------------------
-- 2. Consolidación de disperse_company_payroll_atomic
--    Elimina overload huérfano de 12 argumentos y persiste
--    other_recurring_deductions atómicamente (incluyendo reset a 0 en re-dispersión).
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.disperse_company_payroll_atomic(
  uuid, text, text, date, date, date, numeric, numeric, numeric, numeric, numeric, jsonb
);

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
    imss_deduction, isr_estimated, infonavit_deduction, other_recurring_deductions,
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
    COALESCE((it->>'other_recurring_deductions')::numeric, 0),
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
    other_recurring_deductions = EXCLUDED.other_recurring_deductions,
    total_perceptions = EXCLUDED.total_perceptions,
    total_deductions = EXCLUDED.total_deductions,
    net_pay = EXCLUDED.net_pay,
    bank_name = EXCLUDED.bank_name,
    clabe = EXCLUDED.clabe,
    updated_at = now();

  RETURN v_payroll_id;
END;
$$;

REVOKE ALL ON FUNCTION public.disperse_company_payroll_atomic(
  uuid, text, text, date, date, date, numeric, numeric, numeric, numeric, numeric, jsonb, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.disperse_company_payroll_atomic(
  uuid, text, text, date, date, date, numeric, numeric, numeric, numeric, numeric, jsonb, jsonb
) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Restricción de company_branches (#19)
--    Revoca lectura pública anon y exige membresía o vínculo verificado de
--    empleado activo (employee_id = auth.uid(), sin coincidencia solo por email).
-- ----------------------------------------------------------------------------
REVOKE SELECT ON public.company_branches FROM anon;
DROP POLICY IF EXISTS "Public read company branches" ON public.company_branches;
DROP POLICY IF EXISTS "Authenticated company members and active employees read branches" ON public.company_branches;

CREATE POLICY "Authenticated company members and active employees read branches"
  ON public.company_branches
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id)
    OR EXISTS (
      SELECT 1
      FROM public.company_employees ce
      WHERE ce.company_id = company_branches.company_id
        AND ce.employee_id = (SELECT auth.uid())
        AND ce.status IN ('active', 'onboarding')
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Corrección brecha RLS en vacancies (#N1)
--    Elimina el bypass `recruiter_id = auth.uid()` sin verificación de membresía.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Companies can insert vacancies" ON public.vacancies;
DROP POLICY IF EXISTS "Companies can update own vacancies" ON public.vacancies;
DROP POLICY IF EXISTS "Companies can delete own vacancies" ON public.vacancies;

CREATE POLICY "Companies can insert vacancies"
  ON public.vacancies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
  );

CREATE POLICY "Companies can update own vacancies"
  ON public.vacancies
  FOR UPDATE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
  )
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
  );

CREATE POLICY "Companies can delete own vacancies"
  ON public.vacancies
  FOR DELETE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text])
  );

-- ----------------------------------------------------------------------------
-- 5. Corrección brecha RLS en notifications (#N2)
--    Bloquea a `viewer` de enviar notificaciones a candidatos/empleados.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Companies can send notifications to candidates" ON public.notifications;

CREATE POLICY "Companies can send notifications to candidates"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.vacancies v ON v.id = a.vacancy_id
      WHERE a.candidate_id = notifications.user_id
        AND (
          v.company_id = (SELECT auth.uid())
          OR public.user_has_company_access(v.company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.company_employees ce
      WHERE ce.employee_id = notifications.user_id
        AND (
          ce.company_id = (SELECT auth.uid())
          OR public.user_has_company_access(ce.company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.company_profiles cp
      WHERE (
        cp.id = (SELECT auth.uid())
        OR public.user_has_company_access(cp.id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
      )
      AND notifications.type = 'vacancy_invitation'
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Estados durables para Webhook Facturapi recuperable (#6)
-- ----------------------------------------------------------------------------
ALTER TABLE public.payroll_item_cfdi_events
  ADD COLUMN IF NOT EXISTS processing_status text NOT NULL DEFAULT 'PROCESSED',
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS processed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'payroll_item_cfdi_events_processing_status_check'
  ) THEN
    ALTER TABLE public.payroll_item_cfdi_events
      ADD CONSTRAINT payroll_item_cfdi_events_processing_status_check
      CHECK (processing_status IN ('RECEIVED', 'PROCESSING', 'PROCESSED', 'RETRYABLE', 'FAILED'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_payroll_item_cfdi_events_recoverable
  ON public.payroll_item_cfdi_events (processing_status, next_attempt_at, locked_until)
  WHERE processing_status IN ('RECEIVED', 'PROCESSING', 'RETRYABLE');
