-- ============================================================================
-- Migration: 20270101204000_create_reports_table_and_rls.sql
-- Description: Minimal moderation reports queue table with strict RLS:
--   - Authenticated users can INSERT reports in their own name (reporter_id = auth.uid()).
--   - Only admins can SELECT, UPDATE, and DELETE reports.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL CHECK (target_type IN ('company', 'vacancy', 'profile')),
  target_id uuid NOT NULL,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (
    reason IN ('illegal', 'fraud', 'harassment', 'spam', 'inaccurate', 'other')
  ),
  comment text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'in_review', 'resolved')
  ),
  resolution text CHECK (
    resolution IS NULL OR resolution IN ('dismissed', 'hidden', 'warned', 'suspended')
  ),
  resolution_note text,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status_created_at
  ON public.reports (status, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_reports_target
  ON public.reports (target_type, target_id);

CREATE INDEX IF NOT EXISTS idx_reports_reporter
  ON public.reports (reporter_id);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;

DROP POLICY IF EXISTS "Authenticated users can create own reports" ON public.reports;
CREATE POLICY "Authenticated users can create own reports"
  ON public.reports
  FOR INSERT
  TO authenticated
  WITH CHECK (reporter_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Admins can read all reports" ON public.reports;
CREATE POLICY "Admins can read all reports"
  ON public.reports
  FOR SELECT
  TO authenticated
  USING ((SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports"
  ON public.reports
  FOR UPDATE
  TO authenticated
  USING ((SELECT app_private.is_admin()))
  WITH CHECK ((SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Admins can delete reports" ON public.reports;
CREATE POLICY "Admins can delete reports"
  ON public.reports
  FOR DELETE
  TO authenticated
  USING ((SELECT app_private.is_admin()));
