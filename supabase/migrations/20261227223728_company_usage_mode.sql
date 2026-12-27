-- Migration: 20261227223728_company_usage_mode.sql
-- Description: Agrega la columna usage_mode ('operativa' | 'laboral') en public.company_profiles
--   para registrar la modalidad elegida por la empresa durante su registro/onboarding y adaptar
--   los módulos visibles del panel corporativo.

ALTER TABLE public.company_profiles
  ADD COLUMN IF NOT EXISTS usage_mode text NOT NULL DEFAULT 'laboral';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.company_profiles'::regclass
      AND conname = 'company_profiles_usage_mode_check'
  ) THEN
    ALTER TABLE public.company_profiles
      ADD CONSTRAINT company_profiles_usage_mode_check
      CHECK (usage_mode IN ('operativa', 'laboral'));
  END IF;
END $$;

COMMENT ON COLUMN public.company_profiles.usage_mode IS
  'Modo de uso del panel empresarial: operativa (operaciones y administración básica de empleados) o laboral (incluye herramientas adicionales de administración y seguimiento laboral).';

ALTER TABLE public.company_profiles ENABLE ROW LEVEL SECURITY;
