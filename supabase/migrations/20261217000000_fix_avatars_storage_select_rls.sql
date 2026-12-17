-- ============================================================================
-- K'anPro Migration: 20261217000000_fix_avatars_storage_select_rls.sql
-- Purpose: Restore owner-scoped SELECT policy on storage.objects for `avatars`
--          so `upsert: true` uploads succeed without exposing public bucket
--          enumeration (preserving the 20260915000000 linter fix).
-- ============================================================================

DROP POLICY IF EXISTS "Users Select Own Avatar" ON storage.objects;
CREATE POLICY "Users Select Own Avatar" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
  );
