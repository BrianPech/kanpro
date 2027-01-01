-- ==============================================================================
-- Migration: 20270101040032_reconcile_production_schema_drift.sql
-- Description:
--   Reconciles schema drift detected via `supabase db diff --remote` between
--   supabase/migrations/ and production (kanpro / jlousiupvazrhhhclfxe).
--   All operations are idempotent and safe to run on both production and fresh
--   environments.
--
--   1. Security: Revoke CREATE privilege on schema `public` from PUBLIC, anon,
--      and authenticated (preserving USAGE).
--   2. Security: Restrict `Authenticated users can view demo_rollout` RLS policy
--      on `public.system_settings` to `TO authenticated` (was `TO PUBLIC` in prod).
--   3. Security: Drop obsolete `Employees can sign own contracts` UPDATE policy
--      on `public.company_contracts` (replaced by `sign_employee_contract` RPC).
--   4. Security: Revoke EXECUTE on `public.auto_confirm_user_email()` from
--      PUBLIC, anon, and authenticated if present (preserves trigger behavior).
--   5. 3NF / PII: Safely backfill any remaining values (guard) and drop obsolete
--      PII columns (`curp`, `rfc`, `birth_date`, `cedula_profesional`) from
--      `public.candidate_profiles`.
--   6. Data Integrity: Restore missing `trigger_<table>_updated_at` BEFORE UPDATE
--      triggers across `public` tables with an `updated_at` column.
--   7. Schema Alignment: Standardize `public.profiles.whatsapp_number` default
--      to `''::text` (matching production).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Harden `public` schema privileges (no CREATE for anon/authenticated/PUBLIC)
-- ------------------------------------------------------------------------------
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. Restrict `demo_rollout` read policy to authenticated users only
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can view demo_rollout" ON public.system_settings;
CREATE POLICY "Authenticated users can view demo_rollout"
  ON public.system_settings
  FOR SELECT
  TO authenticated
  USING (key = 'demo_rollout');

-- ------------------------------------------------------------------------------
-- 3. Remove obsolete UPDATE policy on `public.company_contracts`
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employees can sign own contracts" ON public.company_contracts;

-- ------------------------------------------------------------------------------
-- 4. Harden `public.auto_confirm_user_email()` privileges if present in DB
--    (Does NOT drop the trigger so signup flow is unaffected.)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.auto_confirm_user_email()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.auto_confirm_user_email() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. Backfill guard & drop obsolete PII columns from `public.candidate_profiles`
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'candidate_profiles'
      AND column_name IN ('curp', 'rfc', 'birth_date', 'cedula_profesional')
  ) THEN
    EXECUTE $sql$
      INSERT INTO public.candidate_private_profiles (id, curp, rfc, birth_date, cedula_profesional)
      SELECT
        cp.id,
        cp.curp,
        cp.rfc,
        cp.birth_date,
        cp.cedula_profesional
      FROM public.candidate_profiles cp
      WHERE cp.curp IS NOT NULL
         OR cp.rfc IS NOT NULL
         OR cp.birth_date IS NOT NULL
         OR cp.cedula_profesional IS NOT NULL
      ON CONFLICT (id) DO UPDATE SET
        curp = COALESCE(public.candidate_private_profiles.curp, EXCLUDED.curp),
        rfc = COALESCE(public.candidate_private_profiles.rfc, EXCLUDED.rfc),
        birth_date = COALESCE(public.candidate_private_profiles.birth_date, EXCLUDED.birth_date),
        cedula_profesional = COALESCE(public.candidate_private_profiles.cedula_profesional, EXCLUDED.cedula_profesional),
        updated_at = NOW();
    $sql$;
  END IF;
END $$;

ALTER TABLE public.candidate_profiles
  DROP COLUMN IF EXISTS curp CASCADE,
  DROP COLUMN IF EXISTS rfc CASCADE,
  DROP COLUMN IF EXISTS birth_date CASCADE,
  DROP COLUMN IF EXISTS cedula_profesional CASCADE;

-- ------------------------------------------------------------------------------
-- 6. Restore missing `trigger_<table>_updated_at` triggers in `public`
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT c.table_name
    FROM information_schema.columns c
    LEFT JOIN information_schema.triggers t
      ON t.event_object_table = c.table_name
      AND t.trigger_schema = 'public'
      AND t.action_timing = 'BEFORE'
      AND t.event_manipulation = 'UPDATE'
    WHERE c.table_schema = 'public'
      AND c.column_name = 'updated_at'
      AND t.trigger_name IS NULL
  ) LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trigger_%I_updated_at ON public.%I;
       CREATE TRIGGER trigger_%I_updated_at
       BEFORE UPDATE ON public.%I
       FOR EACH ROW
       EXECUTE FUNCTION public.set_updated_at();',
      r.table_name, r.table_name, r.table_name, r.table_name
    );
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 7. Standardize `public.profiles.whatsapp_number` default
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ALTER COLUMN whatsapp_number SET DEFAULT ''::text;
