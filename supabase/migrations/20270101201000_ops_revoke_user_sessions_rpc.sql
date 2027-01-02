-- ============================================================================
-- Migration: 20270101201000_ops_revoke_user_sessions_rpc.sql
-- Description: Service-role-only RPC to revoke all active sessions and
--              refresh tokens for a given user from the Ops admin panel.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.ops_revoke_user_sessions(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  DELETE FROM auth.refresh_tokens WHERE user_id = p_user_id::text;
  DELETE FROM auth.sessions WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ops_revoke_user_sessions(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ops_revoke_user_sessions(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_revoke_user_sessions(uuid) TO service_role;
