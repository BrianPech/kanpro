-- ============================================================================
-- Migration: 20270101161500_public_read_maintenance_setting.sql
-- Description: Allow public read of maintenance & company_registration flags
--              in public.system_settings without exposing private admin keys.
-- ============================================================================

GRANT SELECT ON public.system_settings TO anon;

DROP POLICY IF EXISTS "Public can read maintenance and registration flags" ON public.system_settings;
CREATE POLICY "Public can read maintenance and registration flags"
  ON public.system_settings
  FOR SELECT
  TO anon, authenticated
  USING (key IN ('maintenance', 'company_registration'));

INSERT INTO public.system_settings (key, value, description)
VALUES
  (
    'maintenance',
    '{"enabled": false, "message": "Estamos realizando mejoras en K''anPro. Volveremos muy pronto.", "estimatedEnd": null}'::jsonb,
    'Configuración de modo mantenimiento de la plataforma'
  ),
  (
    'company_registration',
    '{"open": true}'::jsonb,
    'Control de apertura del registro de nuevas empresas'
  )
ON CONFLICT (key) DO NOTHING;
