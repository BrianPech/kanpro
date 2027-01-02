-- ============================================================================
-- Migration: 20270101212500_create_ops_error_events.sql
-- Description: Minimal critical error tracking table for Ops Home attention
--              queue. Read/update restricted to admins; inserts via service_role.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ops_error_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  severity text NOT NULL DEFAULT 'critical' CHECK (
    severity IN ('critical', 'error', 'warning')
  ),
  source text NOT NULL,
  message text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'resolved')
  ),
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ops_error_events_status_severity_created
  ON public.ops_error_events (status, severity, created_at DESC);

ALTER TABLE public.ops_error_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE, DELETE ON public.ops_error_events TO authenticated;
GRANT ALL ON public.ops_error_events TO service_role;

DROP POLICY IF EXISTS "Admins can read ops_error_events" ON public.ops_error_events;
CREATE POLICY "Admins can read ops_error_events"
  ON public.ops_error_events
  FOR SELECT
  TO authenticated
  USING ((SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Admins can update ops_error_events" ON public.ops_error_events;
CREATE POLICY "Admins can update ops_error_events"
  ON public.ops_error_events
  FOR UPDATE
  TO authenticated
  USING ((SELECT app_private.is_admin()))
  WITH CHECK ((SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Admins can delete ops_error_events" ON public.ops_error_events;
CREATE POLICY "Admins can delete ops_error_events"
  ON public.ops_error_events
  FOR DELETE
  TO authenticated
  USING ((SELECT app_private.is_admin()));
