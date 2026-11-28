-- =============================================================================
-- Migration: 20261128153000_phase4_additive_1nf_sync_toast_and_cold_archive.sql
-- Description: Fase 4 (P3) — Consolidación 1NF/3NF Aditiva Sin DROP COLUMN,
--              Desacoplamiento TOAST CFDI 4.0 y Archivo en Frío de Notificaciones.
-- =============================================================================

-- 1. Enriquecer company_branches con geocerca y migrar/sincronizar desde branch_addresses JSONB (sin DROP COLUMN)
ALTER TABLE public.company_branches
  ADD COLUMN IF NOT EXISTS radius_meters integer NOT NULL DEFAULT 150
    CHECK (radius_meters BETWEEN 10 AND 5000),
  ADD COLUMN IF NOT EXISTS source_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_branches_source_hash
  ON public.company_branches (company_id, source_hash)
  WHERE source_hash IS NOT NULL;

CREATE OR REPLACE FUNCTION app_private.sync_company_branches_from_jsonb(
  p_company_id uuid,
  p_branches jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_branches IS NULL OR jsonb_typeof(p_branches) <> 'array' THEN
    RETURN;
  END IF;

  INSERT INTO public.company_branches (
    company_id, name, address, lat, lng, radius_meters, is_headquarters, source_hash
  )
  SELECT
    p_company_id,
    COALESCE(NULLIF(btrim(elem->>'branchName'), ''), NULLIF(btrim(elem->>'name'), ''), 'Sucursal ' || ord::text),
    COALESCE(NULLIF(btrim(elem->>'address'), ''), 'Dirección pendiente'),
    CASE WHEN (elem->>'latitude') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (elem->>'latitude')::numeric ELSE NULL END,
    CASE WHEN (elem->>'longitude') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (elem->>'longitude')::numeric ELSE NULL END,
    CASE
      WHEN (elem->>'radiusMeters') ~ '^[0-9]+$'
      THEN LEAST(5000, GREATEST(10, (elem->>'radiusMeters')::integer))
      ELSE 150
    END,
    (ord = 1),
    md5(COALESCE(elem->>'branchName', elem->>'name', '') || '|' || COALESCE(elem->>'address', ''))
  FROM jsonb_array_elements(p_branches) WITH ORDINALITY AS t(elem, ord)
  WHERE jsonb_typeof(elem) = 'object'
  ON CONFLICT (company_id, source_hash) WHERE source_hash IS NOT NULL
  DO UPDATE SET
    lat = COALESCE(EXCLUDED.lat, public.company_branches.lat),
    lng = COALESCE(EXCLUDED.lng, public.company_branches.lng),
    radius_meters = EXCLUDED.radius_meters,
    updated_at = now();
END;
$$;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id, branch_addresses FROM public.company_profiles WHERE branch_addresses IS NOT NULL LOOP
    PERFORM app_private.sync_company_branches_from_jsonb(r.id, r.branch_addresses);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION app_private.trg_sync_company_branches()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.branch_addresses IS NOT NULL AND jsonb_typeof(NEW.branch_addresses) = 'array' THEN
    PERFORM app_private.sync_company_branches_from_jsonb(NEW.id, NEW.branch_addresses);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_company_branches_jsonb ON public.company_profiles;
CREATE TRIGGER trg_sync_company_branches_jsonb
  AFTER INSERT OR UPDATE OF branch_addresses ON public.company_profiles
  FOR EACH ROW EXECUTE FUNCTION app_private.trg_sync_company_branches();

-- 2. Normalización 3NF aditiva de Departamentos en company_employees (conserva columna texto department)
ALTER TABLE public.company_employees
  ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES public.company_departments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_company_employees_department_id
  ON public.company_employees (department_id)
  WHERE department_id IS NOT NULL;

INSERT INTO public.company_departments (company_id, name)
SELECT DISTINCT ce.company_id, btrim(ce.department)
FROM public.company_employees ce
WHERE ce.department IS NOT NULL AND btrim(ce.department) <> ''
ON CONFLICT (company_id, name) DO NOTHING;

UPDATE public.company_employees ce
SET department_id = cd.id
FROM public.company_departments cd
WHERE cd.company_id = ce.company_id
  AND cd.name = btrim(ce.department)
  AND ce.department_id IS NULL;

CREATE OR REPLACE FUNCTION app_private.sync_employee_department_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_dept_id uuid;
BEGIN
  IF NEW.department IS NOT NULL AND btrim(NEW.department) <> '' THEN
    INSERT INTO public.company_departments (company_id, name)
    VALUES (NEW.company_id, btrim(NEW.department))
    ON CONFLICT (company_id, name) DO NOTHING;

    SELECT id INTO v_dept_id
    FROM public.company_departments
    WHERE company_id = NEW.company_id AND name = btrim(NEW.department)
    LIMIT 1;

    NEW.department_id := v_dept_id;
  ELSE
    NEW.department_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_employee_department_id ON public.company_employees;
CREATE TRIGGER trg_sync_employee_department_id
  BEFORE INSERT OR UPDATE OF department ON public.company_employees
  FOR EACH ROW EXECUTE FUNCTION app_private.sync_employee_department_id();

-- 3. Tabla 1:1 para Payloads Pesados de CFDI 4.0 (evita lecturas TOAST en dashboard sin borrar cfdi_xml original)
CREATE TABLE IF NOT EXISTS public.company_payroll_cfdi_payloads (
  payroll_item_id uuid PRIMARY KEY REFERENCES public.company_payroll_items(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  cfdi_uuid text,
  cfdi_xml text,
  cfdi_sat_seal text,
  cfdi_pac_rfc text,
  cfdi_qr_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.company_payroll_cfdi_payloads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Company and employee read own cfdi payloads" ON public.company_payroll_cfdi_payloads;
CREATE POLICY "Company and employee read own cfdi payloads"
  ON public.company_payroll_cfdi_payloads
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
    OR EXISTS (
      SELECT 1 FROM public.company_payroll_items cpi
      JOIN public.company_employees ce ON ce.id = cpi.employee_id
      WHERE cpi.id = company_payroll_cfdi_payloads.payroll_item_id
        AND ce.employee_id = (SELECT auth.uid())
    )
  );

INSERT INTO public.company_payroll_cfdi_payloads (
  payroll_item_id, company_id, cfdi_uuid, cfdi_xml, cfdi_sat_seal, cfdi_pac_rfc, cfdi_qr_code
)
SELECT id, company_id, cfdi_uuid, cfdi_xml, cfdi_sat_seal, cfdi_pac_rfc, cfdi_qr_code
FROM public.company_payroll_items
WHERE cfdi_xml IS NOT NULL OR cfdi_sat_seal IS NOT NULL
ON CONFLICT (payroll_item_id) DO NOTHING;

CREATE OR REPLACE FUNCTION app_private.sync_cfdi_payload_table()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.cfdi_xml IS NOT NULL OR NEW.cfdi_sat_seal IS NOT NULL THEN
    INSERT INTO public.company_payroll_cfdi_payloads (
      payroll_item_id, company_id, cfdi_uuid, cfdi_xml, cfdi_sat_seal, cfdi_pac_rfc, cfdi_qr_code
    ) VALUES (
      NEW.id, NEW.company_id, NEW.cfdi_uuid, NEW.cfdi_xml, NEW.cfdi_sat_seal, NEW.cfdi_pac_rfc, NEW.cfdi_qr_code
    )
    ON CONFLICT (payroll_item_id) DO UPDATE SET
      cfdi_uuid = EXCLUDED.cfdi_uuid,
      cfdi_xml = COALESCE(EXCLUDED.cfdi_xml, public.company_payroll_cfdi_payloads.cfdi_xml),
      cfdi_sat_seal = COALESCE(EXCLUDED.cfdi_sat_seal, public.company_payroll_cfdi_payloads.cfdi_sat_seal),
      cfdi_pac_rfc = COALESCE(EXCLUDED.cfdi_pac_rfc, public.company_payroll_cfdi_payloads.cfdi_pac_rfc),
      cfdi_qr_code = COALESCE(EXCLUDED.cfdi_qr_code, public.company_payroll_cfdi_payloads.cfdi_qr_code);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_cfdi_payload_table ON public.company_payroll_items;
CREATE TRIGGER trg_sync_cfdi_payload_table
  AFTER INSERT OR UPDATE OF cfdi_xml, cfdi_sat_seal ON public.company_payroll_items
  FOR EACH ROW EXECUTE FUNCTION app_private.sync_cfdi_payload_table();

-- 4. Archivo en Frío de Notificaciones Leídas (Mueve a notifications_archive, CERO pérdida de datos)
CREATE TABLE IF NOT EXISTS public.notifications_archive (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL,
  type varchar(50) NOT NULL,
  target_vacancy_id uuid,
  is_read boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_archive_user_created
  ON public.notifications_archive (user_id, created_at DESC);

ALTER TABLE public.notifications_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own archived notifications" ON public.notifications_archive;
CREATE POLICY "Users read own archived notifications"
  ON public.notifications_archive
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT app_private.is_admin()));

CREATE OR REPLACE FUNCTION app_private.archive_read_notifications(p_older_than_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_moved_count integer;
BEGIN
  WITH moved AS (
    DELETE FROM public.notifications
    WHERE is_read = true
      AND created_at < now() - make_interval(days => GREATEST(30, p_older_than_days))
    RETURNING id, user_id, title, description, type, target_vacancy_id, is_read, created_at
  ),
  inserted AS (
    INSERT INTO public.notifications_archive (
      id, user_id, title, description, type, target_vacancy_id, is_read, created_at
    )
    SELECT id, user_id, title, description, type, target_vacancy_id, is_read, created_at
    FROM moved
    ON CONFLICT (id) DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*)::integer INTO v_moved_count FROM inserted;

  RETURN v_moved_count;
END;
$$;
