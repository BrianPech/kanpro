-- ============================================================================
-- Migration: 20261203190000_company_pac_secrets_multi_rfc.sql
-- Description:
--   Tabla 1:1 aislada (company_pac_secrets) para almacenar llaves API y webhook
--   secrets cifrados (AES-256-GCM) por organización Facturapi (Multi-RFC).
--   RLS bloquea por completo acceso desde anon/authenticated: solo service_role
--   en servidor puede leer o escribir.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.company_pac_secrets (
  company_id uuid PRIMARY KEY REFERENCES public.company_pac_configs(company_id) ON DELETE CASCADE,
  encrypted_test_api_key text,
  encrypted_live_api_key text,
  encrypted_webhook_secret text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.company_pac_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "company_pac_secrets_select_denied" ON public.company_pac_secrets;
CREATE POLICY "company_pac_secrets_select_denied"
  ON public.company_pac_secrets
  FOR SELECT
  TO authenticated, anon
  USING (false);

DROP POLICY IF EXISTS "company_pac_secrets_insert_denied" ON public.company_pac_secrets;
CREATE POLICY "company_pac_secrets_insert_denied"
  ON public.company_pac_secrets
  FOR INSERT
  TO authenticated, anon
  WITH CHECK (false);

DROP POLICY IF EXISTS "company_pac_secrets_update_denied" ON public.company_pac_secrets;
CREATE POLICY "company_pac_secrets_update_denied"
  ON public.company_pac_secrets
  FOR UPDATE
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "company_pac_secrets_delete_denied" ON public.company_pac_secrets;
CREATE POLICY "company_pac_secrets_delete_denied"
  ON public.company_pac_secrets
  FOR DELETE
  TO authenticated, anon
  USING (false);

COMMENT ON TABLE public.company_pac_secrets IS
  'Llaves API y webhook secrets cifrados (AES-256-GCM) por organización Facturapi (Multi-RFC). Acceso exclusivo de service_role en servidor.';
