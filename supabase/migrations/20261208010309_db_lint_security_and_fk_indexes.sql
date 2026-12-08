-- ============================================================================
-- Migration: 20261208010309_db_lint_security_and_fk_indexes.sql
-- Description:
--   Correcciones de alto impacto y bajo riesgo reportadas por Supabase Advisors:
--   1. Fija search_path en public.lft_vacation_days_for_year.
--   2. Revoca permisos DML innecesarios en vistas de directorio (solo SELECT).
--   3. Elimina políticas RLS duplicadas/redundantes y acota roles TO public
--      en admin_staff_audit_log, admin_staff_members, company_employees y
--      vacancies preservando permisos efectivos idénticos.
--   4. Agrega índices de cobertura en las 14 foreign keys sin índice.
-- ============================================================================

-- 1. Function search_path mutable (security)
ALTER FUNCTION public.lft_vacation_days_for_year(integer) SET search_path = '';

-- 2. Least-privilege grants on read-only directory views
-- (Se mantienen como security_barrier views para no romper lecturas públicas/directorio)
REVOKE ALL ON public.candidate_directory FROM anon, authenticated;
GRANT SELECT ON public.candidate_directory TO authenticated;

REVOKE ALL ON public.company_directory FROM anon, authenticated;
GRANT SELECT ON public.company_directory TO anon, authenticated;

-- 3. RLS cleanup: eliminar duplicados exactos y acotar políticas TO public

-- 3a. public.admin_staff_audit_log (duplicado exacto de SELECT)
DROP POLICY IF EXISTS "Super admins read staff audit" ON public.admin_staff_audit_log;

-- 3b. public.admin_staff_members (consolidar SELECT y evitar solapamiento con FOR ALL)
DROP POLICY IF EXISTS "Active super admins read staff directory" ON public.admin_staff_members;
DROP POLICY IF EXISTS "Super admins can manage admin staff members" ON public.admin_staff_members;
DROP POLICY IF EXISTS "Staff can view staff members" ON public.admin_staff_members;
DROP POLICY IF EXISTS "Staff read own membership" ON public.admin_staff_members;

CREATE POLICY "Staff and super admins read staff members"
  ON public.admin_staff_members
  FOR SELECT
  TO authenticated
  USING (
    (SELECT app_private.is_active_super_admin())
    OR (SELECT app_private.is_admin())
    OR profile_id = (SELECT auth.uid())
  );

CREATE POLICY "Super admins insert admin staff members"
  ON public.admin_staff_members
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT app_private.is_active_super_admin()));

CREATE POLICY "Super admins update admin staff members"
  ON public.admin_staff_members
  FOR UPDATE
  TO authenticated
  USING ((SELECT app_private.is_active_super_admin()))
  WITH CHECK ((SELECT app_private.is_active_super_admin()));

CREATE POLICY "Super admins delete admin staff members"
  ON public.admin_staff_members
  FOR DELETE
  TO authenticated
  USING ((SELECT app_private.is_active_super_admin()));

-- 3c. public.company_employees (eliminar redundantes y acotar a authenticated)
DROP POLICY IF EXISTS "Companies can manage own employees" ON public.company_employees;
DROP POLICY IF EXISTS "Employees can view own employment record" ON public.company_employees;
DROP POLICY IF EXISTS "Companies can view employees" ON public.company_employees;
DROP POLICY IF EXISTS "Companies can insert employees" ON public.company_employees;
DROP POLICY IF EXISTS "Companies can update employees" ON public.company_employees;

CREATE POLICY "Companies and employees can view employment records"
  ON public.company_employees
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id)
    OR employee_id = (SELECT auth.uid())
  );

CREATE POLICY "Companies can insert employees"
  ON public.company_employees
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text])
  );

CREATE POLICY "Companies can update employees"
  ON public.company_employees
  FOR UPDATE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text])
  );

CREATE POLICY "Companies can delete own employees"
  ON public.company_employees
  FOR DELETE
  TO authenticated
  USING (company_id = (SELECT auth.uid()));

-- 3d. public.vacancies (acotar roles de TO public a anon/authenticated sin cambiar visibilidad)
DROP POLICY IF EXISTS "Anyone can view active vacancies" ON public.vacancies;
DROP POLICY IF EXISTS "Companies can view all own vacancies" ON public.vacancies;
DROP POLICY IF EXISTS "Companies can insert vacancies" ON public.vacancies;
DROP POLICY IF EXISTS "Companies can update own vacancies" ON public.vacancies;
DROP POLICY IF EXISTS "Companies can delete own vacancies" ON public.vacancies;

CREATE POLICY "Anon can view active vacancies"
  ON public.vacancies
  FOR SELECT
  TO anon
  USING (is_active = true AND status::text = 'Activa'::text);

CREATE POLICY "Authenticated can view active or own company vacancies"
  ON public.vacancies
  FOR SELECT
  TO authenticated
  USING (
    (is_active = true AND status::text = 'Activa'::text)
    OR recruiter_id = (SELECT auth.uid())
    OR company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id)
  );

CREATE POLICY "Companies can insert vacancies"
  ON public.vacancies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    recruiter_id = (SELECT auth.uid())
    OR company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
  );

CREATE POLICY "Companies can update own vacancies"
  ON public.vacancies
  FOR UPDATE
  TO authenticated
  USING (
    recruiter_id = (SELECT auth.uid())
    OR company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text, 'recruiter'::text])
  );

CREATE POLICY "Companies can delete own vacancies"
  ON public.vacancies
  FOR DELETE
  TO authenticated
  USING (
    recruiter_id = (SELECT auth.uid())
    OR company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner'::text, 'admin'::text])
  );

-- 4. Unindexed foreign keys (14 FKs en 11 tablas)
CREATE INDEX IF NOT EXISTS idx_application_stage_events_actor_id
  ON public.application_stage_events (actor_id);

CREATE INDEX IF NOT EXISTS idx_application_stage_events_company_id
  ON public.application_stage_events (company_id);

CREATE INDEX IF NOT EXISTS idx_company_attendance_employee_company
  ON public.company_attendance (employee_id, company_id);

CREATE INDEX IF NOT EXISTS idx_company_payroll_cfdi_payloads_company_id
  ON public.company_payroll_cfdi_payloads (company_id);

CREATE INDEX IF NOT EXISTS idx_company_payroll_items_employee_company
  ON public.company_payroll_items (employee_id, company_id);

CREATE INDEX IF NOT EXISTS idx_company_payroll_items_payroll_company
  ON public.company_payroll_items (payroll_id, company_id);

CREATE INDEX IF NOT EXISTS idx_connections_company_id
  ON public.connections (company_id);

CREATE INDEX IF NOT EXISTS idx_employee_recurring_deductions_employee_id
  ON public.employee_recurring_deductions (employee_id);

CREATE INDEX IF NOT EXISTS idx_payroll_item_cfdi_events_item_company
  ON public.payroll_item_cfdi_events (payroll_item_id, company_id);

CREATE INDEX IF NOT EXISTS idx_payroll_item_concepts_item_company
  ON public.payroll_item_concepts (payroll_item_id, company_id);

CREATE INDEX IF NOT EXISTS idx_payroll_item_incapacities_item_company
  ON public.payroll_item_incapacities (payroll_item_id, company_id);

CREATE INDEX IF NOT EXISTS idx_payroll_recurring_apps_deduction_id
  ON public.payroll_recurring_deduction_applications (recurring_deduction_id);

CREATE INDEX IF NOT EXISTS idx_payroll_stamping_jobs_payroll_id
  ON public.payroll_stamping_jobs (payroll_id);

CREATE INDEX IF NOT EXISTS idx_payroll_stamping_jobs_created_by
  ON public.payroll_stamping_jobs (created_by);
