-- ============================================================================
-- Migration: 20261204010000_employee_recurring_deductions.sql
-- Description:
--   1. Crea public.employee_recurring_deductions para créditos FONACOT (011),
--      préstamos internos (004), pensiones alimenticias (007) y otros descuentos
--      recurrentes con control de saldo amortizable.
--   2. Crea public.payroll_recurring_deduction_applications (idempotente por
--      payroll_item_id + recurring_deduction_id) y RPC atómico para amortizar
--      saldos al dispersar la nómina.
--   3. Agrega other_recurring_deductions a public.company_payroll_items.
--   Migración estrictamente aditiva.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.employee_recurring_deductions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.company_employees(id) ON DELETE CASCADE,
  deduction_type text NOT NULL CHECK (
    deduction_type IN ('fonacot', 'prestamo_empresa', 'pension_alimenticia', 'otro')
  ),
  sat_deduction_code text NOT NULL DEFAULT '004',
  reference_number text,
  description text NOT NULL,
  calculation_mode text NOT NULL CHECK (
    calculation_mode IN ('fixed_amount', 'percentage_gross', 'percentage_net')
  ),
  amount_or_rate numeric(12, 4) NOT NULL CHECK (amount_or_rate >= 0),
  total_amount numeric(12, 2) CHECK (total_amount IS NULL OR total_amount >= 0),
  remaining_balance numeric(12, 2) CHECK (remaining_balance IS NULL OR remaining_balance >= 0),
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emp_recurring_deductions_company_active
  ON public.employee_recurring_deductions (company_id, employee_id, is_active);

CREATE TABLE IF NOT EXISTS public.payroll_recurring_deduction_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  payroll_item_id uuid NOT NULL REFERENCES public.company_payroll_items(id) ON DELETE CASCADE,
  recurring_deduction_id uuid NOT NULL REFERENCES public.employee_recurring_deductions(id) ON DELETE CASCADE,
  applied_amount numeric(12, 2) NOT NULL CHECK (applied_amount >= 0),
  balance_before numeric(12, 2),
  balance_after numeric(12, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_payroll_item_recurring_deduction UNIQUE (payroll_item_id, recurring_deduction_id)
);

CREATE INDEX IF NOT EXISTS idx_payroll_recurring_apps_company_item
  ON public.payroll_recurring_deduction_applications (company_id, payroll_item_id);

ALTER TABLE public.company_payroll_items
ADD COLUMN IF NOT EXISTS other_recurring_deductions numeric(12, 2) NOT NULL DEFAULT 0;

COMMENT ON TABLE public.employee_recurring_deductions IS
  'Créditos FONACOT (SAT 011), préstamos empresa (SAT 004), pensiones alimenticias (SAT 007) y otros descuentos recurrentes.';
COMMENT ON COLUMN public.company_payroll_items.other_recurring_deductions IS
  'Total de descuentos recurrentes (FONACOT, préstamos, pensión) aplicados en el periodo.';

-- RLS multitenant estricta
ALTER TABLE public.employee_recurring_deductions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_recurring_deduction_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS emp_recurring_deductions_company_all ON public.employee_recurring_deductions;
CREATE POLICY emp_recurring_deductions_company_all
  ON public.employee_recurring_deductions
  FOR ALL
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  )
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS payroll_recurring_apps_company_all ON public.payroll_recurring_deduction_applications;
CREATE POLICY payroll_recurring_apps_company_all
  ON public.payroll_recurring_deduction_applications
  FOR ALL
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  )
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

-- RPC idempotente y atómico para amortizar descuentos recurrentes de un recibo dispersado
CREATE OR REPLACE FUNCTION public.apply_payroll_recurring_deductions_atomic(
  p_company_id uuid,
  p_payroll_item_id uuid,
  p_applications jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_elem jsonb;
  v_deduction_id uuid;
  v_amount numeric(12, 2);
  v_balance numeric(12, 2);
  v_new_balance numeric(12, 2);
  v_applied_count integer := 0;
BEGIN
  IF NOT (
    p_company_id = (SELECT auth.uid())
    OR public.user_has_company_access(p_company_id, ARRAY['owner', 'admin'])
  ) THEN
    RAISE EXCEPTION 'No autorizado para aplicar descuentos recurrentes en esta empresa.' USING ERRCODE = '42501';
  END IF;

  IF p_applications IS NULL OR jsonb_typeof(p_applications) <> 'array' THEN
    RETURN 0;
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_applications)
  LOOP
    v_deduction_id := (v_elem ->> 'recurring_deduction_id')::uuid;
    v_amount := ROUND(GREATEST(0, COALESCE((v_elem ->> 'amount')::numeric, 0)), 2);

    IF v_deduction_id IS NULL OR v_amount <= 0 THEN
      CONTINUE;
    END IF;

    -- Idempotencia: si ya se aplicó este descuento en este recibo, no volver a descontar saldo
    IF EXISTS (
      SELECT 1
      FROM public.payroll_recurring_deduction_applications
      WHERE payroll_item_id = p_payroll_item_id
        AND recurring_deduction_id = v_deduction_id
    ) THEN
      CONTINUE;
    END IF;

    SELECT remaining_balance
    INTO v_balance
    FROM public.employee_recurring_deductions
    WHERE id = v_deduction_id
      AND company_id = p_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    IF v_balance IS NOT NULL THEN
      v_new_balance := GREATEST(0, ROUND(v_balance - v_amount, 2));
      UPDATE public.employee_recurring_deductions
      SET remaining_balance = v_new_balance,
          is_active = CASE WHEN v_new_balance <= 0 THEN false ELSE is_active END,
          updated_at = now()
      WHERE id = v_deduction_id
        AND company_id = p_company_id;
    ELSE
      v_new_balance := NULL;
    END IF;

    INSERT INTO public.payroll_recurring_deduction_applications (
      company_id,
      payroll_item_id,
      recurring_deduction_id,
      applied_amount,
      balance_before,
      balance_after
    ) VALUES (
      p_company_id,
      p_payroll_item_id,
      v_deduction_id,
      v_amount,
      v_balance,
      v_new_balance
    );

    v_applied_count := v_applied_count + 1;
  END LOOP;

  RETURN v_applied_count;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_payroll_recurring_deductions_atomic(uuid, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_payroll_recurring_deductions_atomic(uuid, uuid, jsonb) TO authenticated, service_role;
