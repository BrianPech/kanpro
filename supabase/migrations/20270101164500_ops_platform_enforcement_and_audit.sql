-- ============================================================================
-- Migration: 20270101164500_ops_platform_enforcement_and_audit.sql
-- Description:
--   1. Helper functions for platform flags (maintenance, company_registration).
--   2. RESTRICTIVE RLS policies enforcing closed company registration on
--      public.company_profiles INSERT and blocking non-admin writes during
--      maintenance on public.vacancies and public.applications.
--   3. Automatic audit logging trigger on public.system_settings and
--      public.job_categories into public.admin_staff_audit_log.
-- ============================================================================

-- 1. Platform flag helpers
CREATE OR REPLACE FUNCTION app_private.is_company_registration_open()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (
      SELECT (value->>'open')::boolean
      FROM public.system_settings
      WHERE key = 'company_registration'
      LIMIT 1
    ),
    true
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_maintenance_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (
      SELECT (value->>'enabled')::boolean
      FROM public.system_settings
      WHERE key = 'maintenance'
      LIMIT 1
    ),
    false
  );
$$;

REVOKE ALL ON FUNCTION app_private.is_company_registration_open() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_private.is_maintenance_enabled() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.is_company_registration_open() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION app_private.is_maintenance_enabled() TO authenticated, anon;

-- 2. RESTRICTIVE RLS: enforce closed company registration at DB level
DROP POLICY IF EXISTS "Enforce open company registration on insert" ON public.company_profiles;
CREATE POLICY "Enforce open company registration on insert"
  ON public.company_profiles
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin())
    OR (SELECT app_private.is_company_registration_open())
  );

-- 3. RESTRICTIVE RLS: block non-admin writes during maintenance
DROP POLICY IF EXISTS "Block non-admin vacancy insert during maintenance" ON public.vacancies;
CREATE POLICY "Block non-admin vacancy insert during maintenance"
  ON public.vacancies
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin())
    OR NOT (SELECT app_private.is_maintenance_enabled())
  );

DROP POLICY IF EXISTS "Block non-admin vacancy update during maintenance" ON public.vacancies;
CREATE POLICY "Block non-admin vacancy update during maintenance"
  ON public.vacancies
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT app_private.is_admin())
    OR NOT (SELECT app_private.is_maintenance_enabled())
  )
  WITH CHECK (
    (SELECT app_private.is_admin())
    OR NOT (SELECT app_private.is_maintenance_enabled())
  );

DROP POLICY IF EXISTS "Block non-admin application insert during maintenance" ON public.applications;
CREATE POLICY "Block non-admin application insert during maintenance"
  ON public.applications
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin())
    OR NOT (SELECT app_private.is_maintenance_enabled())
  );

-- 4. Audit log trigger for system_settings and job_categories
CREATE OR REPLACE FUNCTION app_private.log_ops_config_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid;
BEGIN
  v_actor := auth.uid();

  INSERT INTO public.admin_staff_audit_log (
    actor_profile_id,
    target_profile_id,
    operation,
    previous_state,
    next_state
  )
  VALUES (
    v_actor,
    NULL,
    TG_TABLE_NAME || '.' || lower(TG_OP),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_system_settings ON public.system_settings;
CREATE TRIGGER trg_audit_system_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.system_settings
  FOR EACH ROW
  EXECUTE FUNCTION app_private.log_ops_config_change();

DROP TRIGGER IF EXISTS trg_audit_job_categories ON public.job_categories;
CREATE TRIGGER trg_audit_job_categories
  AFTER INSERT OR UPDATE OR DELETE ON public.job_categories
  FOR EACH ROW
  EXECUTE FUNCTION app_private.log_ops_config_change();
