-- ============================================================================
-- Migration: 20270101163500_admin_manage_job_categories_rls.sql
-- Description: Allow authenticated admins to insert, update, and delete
--              public.job_categories from the Ops panel.
-- ============================================================================

GRANT INSERT, UPDATE, DELETE ON public.job_categories TO authenticated;

DROP POLICY IF EXISTS "Admins can insert job_categories" ON public.job_categories;
CREATE POLICY "Admins can insert job_categories"
  ON public.job_categories
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  );

DROP POLICY IF EXISTS "Admins can update job_categories" ON public.job_categories;
CREATE POLICY "Admins can update job_categories"
  ON public.job_categories
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  );

DROP POLICY IF EXISTS "Admins can delete job_categories" ON public.job_categories;
CREATE POLICY "Admins can delete job_categories"
  ON public.job_categories
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.role = 'admin'::public.user_role
    )
  );
