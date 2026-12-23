-- =============================================================================
-- Migración: Candidate & Employee Portal Production Hardening (Bloque 1)
-- Fecha: 2026-12-20
-- Alcance:
--   1. Endurecer INSERT RLS en public.company_leaves (evitar auto-aprobación
--      y validar pertenencia activa a company_employees).
--   2. Triggers SECURITY DEFINER para notificaciones candidato/empleado -> empresa
--      en company_contracts (firma), applications (respuesta entrevista) y
--      company_leaves (nueva solicitud).
--   3. Agregar qr_token persistido en public.company_branches para validación
--      server-side del checador QR (kiosco e impreso).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Endurecer INSERT RLS en public.company_leaves
-- -----------------------------------------------------------------------------
ALTER TABLE public.company_leaves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Employees can insert own leave requests" ON public.company_leaves;
CREATE POLICY "Employees can insert own leave requests"
  ON public.company_leaves
  FOR INSERT
  TO authenticated
  WITH CHECK (
    status = 'pendiente'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND (candidate_id IS NULL OR candidate_id = (SELECT auth.uid()))
    AND EXISTS (
      SELECT 1
      FROM public.company_employees ce
      WHERE ce.id = company_leaves.employee_id
        AND ce.company_id = company_leaves.company_id
        AND ce.employee_id = (SELECT auth.uid())
        AND ce.status = 'active'
    )
  );

-- -----------------------------------------------------------------------------
-- 2. Triggers SECURITY DEFINER para notificaciones candidato/empleado -> empresa
-- -----------------------------------------------------------------------------

-- 2a. Nueva solicitud de permiso/vacaciones -> notificar a miembros de la empresa
CREATE OR REPLACE FUNCTION app_private.handle_new_leave_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_employee_name text;
BEGIN
  IF NEW.status = 'pendiente' AND NEW.company_id IS NOT NULL THEN
    SELECT COALESCE(p.full_name, ce.full_name, 'Un colaborador')
      INTO v_employee_name
      FROM public.company_employees ce
      LEFT JOIN public.profiles p ON p.id = COALESCE(NEW.candidate_id, ce.employee_id)
      WHERE ce.id = NEW.employee_id
      LIMIT 1;

    PERFORM app_private.notify_company_members(
      NEW.company_id,
      'Nueva solicitud de vacaciones / permiso',
      COALESCE(v_employee_name, 'Un colaborador') || ' envió una solicitud (' ||
        COALESCE(NEW.request_type, 'permiso') || ') del ' ||
        NEW.start_date::text || ' al ' || NEW.end_date::text || '.',
      'leave_requested',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_company_on_new_leave ON public.company_leaves;
CREATE TRIGGER trg_notify_company_on_new_leave
  AFTER INSERT ON public.company_leaves
  FOR EACH ROW
  EXECUTE FUNCTION app_private.handle_new_leave_notification();

-- 2b. Firma de contrato por parte del empleado -> notificar a miembros de la empresa
CREATE OR REPLACE FUNCTION app_private.handle_contract_signed_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_employee_name text;
BEGIN
  IF OLD.employee_signed_at IS NULL
     AND NEW.employee_signed_at IS NOT NULL
     AND NEW.company_id IS NOT NULL THEN
    SELECT COALESCE(full_name, 'El colaborador')
      INTO v_employee_name
      FROM public.profiles
      WHERE id = NEW.candidate_id
      LIMIT 1;

    PERFORM app_private.notify_company_members(
      NEW.company_id,
      'Contrato laboral firmado por colaborador',
      COALESCE(v_employee_name, 'El colaborador') || ' firmó digitalmente el contrato folio ' ||
        COALESCE(NEW.contract_folio, NEW.id::text) || '.',
      'contract_signed',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_company_on_contract_signed ON public.company_contracts;
CREATE TRIGGER trg_notify_company_on_contract_signed
  AFTER UPDATE OF employee_signed_at ON public.company_contracts
  FOR EACH ROW
  EXECUTE FUNCTION app_private.handle_contract_signed_notification();

-- 2c. Respuesta o reprogramación de entrevista por candidato -> notificar a miembros de la empresa
CREATE OR REPLACE FUNCTION app_private.handle_interview_response_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_vac record;
  v_cand_name text;
  v_new_status text;
  v_old_status text;
BEGIN
  v_new_status := NEW.interview_details->>'status';
  v_old_status := OLD.interview_details->>'status';

  IF v_new_status IS NOT NULL
     AND v_new_status IS DISTINCT FROM v_old_status
     AND v_new_status IN ('confirmed', 'reschedule_requested', 'declined') THEN
    SELECT id, title, company_id INTO v_vac FROM public.vacancies WHERE id = NEW.vacancy_id;
    IF v_vac.company_id IS NOT NULL THEN
      SELECT full_name INTO v_cand_name FROM public.profiles WHERE id = NEW.candidate_id;

      PERFORM app_private.notify_company_members(
        v_vac.company_id,
        CASE v_new_status
          WHEN 'confirmed' THEN 'Entrevista confirmada por candidato'
          WHEN 'reschedule_requested' THEN 'Solicitud de reprogramación de entrevista'
          ELSE 'Entrevista declinada por candidato'
        END,
        COALESCE(v_cand_name, 'Un candidato') || ' actualizó su entrevista para "' ||
          COALESCE(v_vac.title, 'Vacante') || '".',
        'interview_response',
        NEW.id
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_company_on_interview_response ON public.applications;
CREATE TRIGGER trg_notify_company_on_interview_response
  AFTER UPDATE OF interview_details ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION app_private.handle_interview_response_notification();

-- -----------------------------------------------------------------------------
-- 3. Token QR persistido en public.company_branches para validación server-side
-- -----------------------------------------------------------------------------
ALTER TABLE public.company_branches
  ADD COLUMN IF NOT EXISTS qr_token text NOT NULL DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);

UPDATE public.company_branches
SET qr_token = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
WHERE qr_token IS NULL OR btrim(qr_token) = '';

CREATE INDEX IF NOT EXISTS idx_company_branches_company_qr_token
  ON public.company_branches (company_id, qr_token);
