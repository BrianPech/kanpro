-- ============================================================================
-- Migration: 20261206214500_payroll_stamping_jobs.sql
-- Description:
--   Crea public.payroll_stamping_jobs para orquestar el timbrado masivo CFDI 4.0
--   en lotes (chunks) persistentes, reanudables y a prueba de timeouts en
--   entornos serverless (Vercel).
--   Migración estrictamente aditiva con RLS multitenant.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payroll_stamping_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  payroll_id uuid NOT NULL REFERENCES public.company_payrolls(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'running', 'completed', 'completed_with_errors', 'failed', 'cancelled')
  ),
  batch_size integer NOT NULL DEFAULT 10 CHECK (batch_size BETWEEN 1 AND 50),
  item_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  cursor_index integer NOT NULL DEFAULT 0 CHECK (cursor_index >= 0),
  total_items integer NOT NULL DEFAULT 0 CHECK (total_items >= 0),
  processed_items integer NOT NULL DEFAULT 0 CHECK (processed_items >= 0),
  stamped_count integer NOT NULL DEFAULT 0 CHECK (stamped_count >= 0),
  pending_count integer NOT NULL DEFAULT 0 CHECK (pending_count >= 0),
  failed_count integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  skipped_count integer NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_stamping_jobs_company_payroll
  ON public.payroll_stamping_jobs (company_id, payroll_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payroll_stamping_jobs_active
  ON public.payroll_stamping_jobs (company_id, status)
  WHERE status IN ('queued', 'running');

COMMENT ON TABLE public.payroll_stamping_jobs IS
  'Jobs persistentes de timbrado masivo CFDI 4.0 por lotes (chunks) con progreso en vivo y reanudación idempotente.';

ALTER TABLE public.payroll_stamping_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payroll_stamping_jobs_company_all ON public.payroll_stamping_jobs;
CREATE POLICY payroll_stamping_jobs_company_all
  ON public.payroll_stamping_jobs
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
