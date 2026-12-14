-- Allow authenticated employees to read their own employer profile and non-draft payroll headers
-- Fixes empty /dashboard/candidate/payroll view and "Mi Empresa" / "Empresa Contratante" placeholders.

DROP POLICY IF EXISTS "company_payrolls_employee_read" ON public.company_payrolls;
CREATE POLICY "company_payrolls_employee_read"
  ON public.company_payrolls
  FOR SELECT
  TO authenticated
  USING (
    status <> 'borrador'
    AND EXISTS (
      SELECT 1
      FROM public.company_payroll_items cpi
      JOIN public.company_employees ce ON ce.id = cpi.employee_id
      WHERE cpi.payroll_id = company_payrolls.id
        AND ce.employee_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "company_profiles_employee_read" ON public.company_profiles;
CREATE POLICY "company_profiles_employee_read"
  ON public.company_profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.company_employees ce
      WHERE ce.company_id = company_profiles.id
        AND ce.employee_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1
      FROM public.company_contracts cc
      WHERE cc.company_id = company_profiles.id
        AND cc.candidate_id = (SELECT auth.uid())
    )
  );
