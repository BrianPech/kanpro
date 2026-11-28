-- =============================================================================
-- Migration: 20261128150000_phase1_security_rls_and_multitenant_fks.sql
-- Description: Fase 1 (P0) — Remediación de Seguridad RLS, Storage, FKs
--              Multi-Tenant y Drift de Esquema bajo garantía Cero Pérdida de Datos.
-- =============================================================================

-- 1. Ajustar privilegios por defecto para objetos futuros (principio de mínimo privilegio)
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated, anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM authenticated, anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

-- 2. Resolver drift de columna contact_channel usada por CompanySettingsService.updateContactChannel
ALTER TABLE public.company_profiles
  ADD COLUMN IF NOT EXISTS contact_channel text DEFAULT 'whatsapp';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_status_domain') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_status_domain
      CHECK (status IN ('active', 'suspended', 'pending_deletion')) NOT VALID;
  END IF;
END $$;

-- 3. Endurecer app_private.is_admin() y crear helper app_private.is_company_actor()
CREATE SCHEMA IF NOT EXISTS app_private;
GRANT USAGE ON SCHEMA app_private TO authenticated, anon, service_role;

CREATE OR REPLACE FUNCTION app_private.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'::public.user_role
      AND COALESCE(p.status, 'active') <> 'suspended'
      AND (
        NOT EXISTS (SELECT 1 FROM public.admin_staff_members)
        OR EXISTS (
          SELECT 1
          FROM public.admin_staff_members s
          WHERE s.profile_id = p.id
            AND s.status = 'active'
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_company_actor()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role IN ('company'::public.user_role, 'admin'::public.user_role)
      AND COALESCE(p.status, 'active') <> 'suspended'
  )
  OR EXISTS (
    SELECT 1
    FROM public.company_members cm
    WHERE cm.user_id = (SELECT auth.uid())
  );
$$;

GRANT EXECUTE ON FUNCTION app_private.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION app_private.is_company_actor() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION app_private.is_service_or_superuser()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
  SELECT COALESCE((SELECT auth.role()), '') = 'service_role'
      OR (
        (SELECT auth.uid()) IS NULL
        AND COALESCE((SELECT auth.role()), '') NOT IN ('authenticated', 'anon')
      );
$$;

GRANT EXECUTE ON FUNCTION app_private.is_service_or_superuser() TO authenticated, anon, service_role;

-- 4. Guardia a nivel columna en company_profiles contra auto-escalación de plan/créditos/aprobación
CREATE OR REPLACE FUNCTION app_private.protect_company_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT app_private.is_service_or_superuser())
     OR current_setting('app.bypass_company_guard', true) = 'on'
     OR (SELECT app_private.is_admin()) THEN
    RETURN NEW;
  END IF;

  IF (NEW.credits_available IS DISTINCT FROM OLD.credits_available)
     OR (NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan)
     OR (NEW.subscription_status IS DISTINCT FROM OLD.subscription_status)
     OR (NEW.subscription_period_end IS DISTINCT FROM OLD.subscription_period_end)
     OR (NEW.featured_vacancies_allowance IS DISTINCT FROM OLD.featured_vacancies_allowance)
     OR (NEW.featured_vacancies_used IS DISTINCT FROM OLD.featured_vacancies_used)
     OR (NEW.rating IS DISTINCT FROM OLD.rating)
     OR (NEW.owner_id IS DISTINCT FROM OLD.owner_id) THEN
    RAISE EXCEPTION 'Operación denegada: columnas de suscripción, créditos, calificación y propiedad requieren autorización de sistema.'
      USING ERRCODE = '42501';
  END IF;

  -- Permitir a la empresa enviar a revisión ('pending') o desbloquear borrador (NULL) mientras no esté aprobada,
  -- pero prohibir auto-aprobarse ('approved') o alterar una aprobación ya otorgada.
  IF (NEW.verification_status IS DISTINCT FROM OLD.verification_status) THEN
    IF OLD.verification_status = 'approved'::public.verification_status
       OR (NEW.verification_status IS NOT NULL AND NEW.verification_status <> 'pending'::public.verification_status) THEN
      RAISE EXCEPTION 'Operación denegada: solo un administrador puede aprobar o dictaminar la verificación empresarial.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_company_privileged_columns ON public.company_profiles;
CREATE TRIGGER trg_protect_company_privileged_columns
  BEFORE UPDATE ON public.company_profiles
  FOR EACH ROW
  EXECUTE FUNCTION app_private.protect_company_privileged_columns();

CREATE OR REPLACE FUNCTION public.adjust_company_credits(
  p_company_id uuid,
  p_amount int
)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_credits int;
BEGIN
  IF NOT (SELECT app_private.is_admin()) THEN
    RAISE EXCEPTION 'Acceso denegado: Se requieren permisos administrativos activos.';
  END IF;

  PERFORM set_config('app.bypass_company_guard', 'on', true);

  UPDATE public.company_profiles
  SET credits_available = GREATEST(0, COALESCE(credits_available, 0) + p_amount),
      updated_at = now()
  WHERE id = p_company_id
  RETURNING credits_available INTO v_new_credits;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Empresa no encontrada.';
  END IF;

  RETURN v_new_credits;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.adjust_company_credits(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_company_credits(uuid, int) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.downgrade_company_to_basic(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    p_company_id = (SELECT auth.uid())
    OR public.user_has_company_access(p_company_id, ARRAY['owner', 'admin'])
  ) THEN
    RAISE EXCEPTION 'No autorizado para modificar la suscripción de esta empresa.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('app.bypass_company_guard', 'on', true);

  UPDATE public.company_profiles
  SET subscription_plan = 'basic',
      subscription_status = 'active',
      featured_vacancies_allowance = 0,
      updated_at = now()
  WHERE id = p_company_id;
END;
$$;

REVOKE ALL ON FUNCTION public.downgrade_company_to_basic(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.downgrade_company_to_basic(uuid) TO authenticated, service_role;

-- 5. Guardia a nivel columna en company_attendance contra auto-autorización de horas extra
CREATE OR REPLACE FUNCTION app_private.protect_attendance_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT app_private.is_service_or_superuser())
     OR NEW.company_id = (SELECT auth.uid())
     OR public.user_has_company_access(NEW.company_id, ARRAY['owner', 'admin'])
     OR (SELECT app_private.is_admin()) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.overtime_status = 'autorizado'
       OR NEW.justification_status = 'aprobada'
       OR COALESCE(NEW.overtime_hours, 0) > 0 THEN
      RAISE EXCEPTION 'Operación denegada: el colaborador no puede auto-autorizar tiempo extra ni justificantes.'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF (NEW.company_id IS DISTINCT FROM OLD.company_id)
     OR (NEW.employee_id IS DISTINCT FROM OLD.employee_id)
     OR (NEW.work_date IS DISTINCT FROM OLD.work_date)
     OR (NEW.scheduled_check_in IS DISTINCT FROM OLD.scheduled_check_in)
     OR (NEW.scheduled_check_out IS DISTINCT FROM OLD.scheduled_check_out)
     OR (NEW.overtime_hours IS DISTINCT FROM OLD.overtime_hours)
     OR (NEW.overtime_status IS DISTINCT FROM OLD.overtime_status)
     OR (NEW.overtime_rate_type IS DISTINCT FROM OLD.overtime_rate_type)
     OR (NEW.justification_reviewed_by IS DISTINCT FROM OLD.justification_reviewed_by)
     OR (NEW.justification_reviewed_at IS DISTINCT FROM OLD.justification_reviewed_at)
     OR (NEW.justification_status IS DISTINCT FROM OLD.justification_status AND NEW.justification_status IS DISTINCT FROM 'pendiente')
     OR (OLD.status IN ('falta_injustificada', 'incapacidad', 'vacaciones') AND NEW.status IS DISTINCT FROM OLD.status) THEN
    RAISE EXCEPTION 'Operación denegada: modificación de campos administrativos de asistencia no permitida.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_attendance_admin_columns ON public.company_attendance;
CREATE TRIGGER trg_protect_attendance_admin_columns
  BEFORE INSERT OR UPDATE ON public.company_attendance
  FOR EACH ROW
  EXECUTE FUNCTION app_private.protect_attendance_admin_columns();

DROP POLICY IF EXISTS "Employees can update own check-in attendance" ON public.company_attendance;
CREATE POLICY "Employees can update own check-in attendance"
  ON public.company_attendance
  FOR UPDATE
  TO authenticated
  USING (
    employee_id IN (
      SELECT id FROM public.company_employees
      WHERE email = (SELECT email FROM public.profiles WHERE id = (SELECT auth.uid()))
         OR employee_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    employee_id IN (
      SELECT id FROM public.company_employees
      WHERE email = (SELECT email FROM public.profiles WHERE id = (SELECT auth.uid()))
         OR employee_id = (SELECT auth.uid())
    )
  );

-- 6. Cerrar fuga de documentos privados en storage.objects y habilitar multi-company en CVs
DROP POLICY IF EXISTS "Companies can view applicant and employee documents storage" ON storage.objects;
DROP POLICY IF EXISTS "Companies can view authorized candidate documents storage" ON storage.objects;

CREATE POLICY "Companies can view authorized candidate documents storage"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'profile_documents'
    AND EXISTS (
      SELECT 1
      FROM public.profile_documents pd
      WHERE pd.file_url = storage.objects.name
        AND (
          (
            pd.doc_type = 'cv'::public.document_type
            AND EXISTS (
              SELECT 1
              FROM public.applications a
              JOIN public.vacancies v ON v.id = a.vacancy_id
              WHERE a.candidate_id = pd.owner_id
                AND (
                  v.company_id = (SELECT auth.uid())
                  OR v.recruiter_id = (SELECT auth.uid())
                  OR public.user_has_company_access(v.company_id)
                )
            )
          )
          OR EXISTS (
            SELECT 1
            FROM public.document_access_requests dar
            WHERE dar.candidate_id = pd.owner_id
              AND dar.status = 'approved'
              AND dar.rejected_at IS NULL
              AND (pd.doc_type)::text = ANY (dar.requested_documents)
              AND (
                dar.company_id = (SELECT auth.uid())
                OR public.user_has_company_access(dar.company_id)
              )
          )
        )
    )
  );

-- 7. Cerrar lectura masiva entre candidatos en candidate_profiles y tablas hijas 1NF
DROP POLICY IF EXISTS "Authenticated view candidate profiles directory" ON public.candidate_profiles;
DROP POLICY IF EXISTS "Company actors view active candidate profiles" ON public.candidate_profiles;
CREATE POLICY "Company actors view active candidate profiles"
  ON public.candidate_profiles
  FOR SELECT
  TO authenticated
  USING (
    (SELECT app_private.is_company_actor())
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = candidate_profiles.id
        AND COALESCE(p.status, 'active') <> 'suspended'
    )
  );

DROP POLICY IF EXISTS "Public read candidate experiences" ON public.candidate_experiences;
DROP POLICY IF EXISTS "Company actors read candidate experiences" ON public.candidate_experiences;
CREATE POLICY "Company actors read candidate experiences"
  ON public.candidate_experiences FOR SELECT TO authenticated
  USING ((SELECT app_private.is_company_actor()) OR (SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Public read candidate educations" ON public.candidate_educations;
DROP POLICY IF EXISTS "Company actors read candidate educations" ON public.candidate_educations;
CREATE POLICY "Company actors read candidate educations"
  ON public.candidate_educations FOR SELECT TO authenticated
  USING ((SELECT app_private.is_company_actor()) OR (SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Public read candidate certifications" ON public.candidate_certifications;
DROP POLICY IF EXISTS "Company actors read candidate certifications" ON public.candidate_certifications;
CREATE POLICY "Company actors read candidate certifications"
  ON public.candidate_certifications FOR SELECT TO authenticated
  USING ((SELECT app_private.is_company_actor()) OR (SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Public read candidate languages" ON public.candidate_languages;
DROP POLICY IF EXISTS "Company actors read candidate languages" ON public.candidate_languages;
CREATE POLICY "Company actors read candidate languages"
  ON public.candidate_languages FOR SELECT TO authenticated
  USING ((SELECT app_private.is_company_actor()) OR (SELECT app_private.is_admin()));

-- 8. Reparación NO DESTRUCTIVA de document_access_requests (Heal -> Trigger Canonizador -> FK company_profiles)
UPDATE public.document_access_requests dar
SET company_id = v.company_id
FROM public.applications a
JOIN public.vacancies v ON v.id = a.vacancy_id
WHERE dar.application_id = a.id
  AND NOT EXISTS (SELECT 1 FROM public.company_profiles cp WHERE cp.id = dar.company_id);

UPDATE public.document_access_requests
SET requested_documents = ARRAY(
  SELECT CASE lower(btrim(elem))
    WHEN 'ine' THEN 'ine_passport'
    WHEN 'rfc' THEN 'constancia_situacion_fiscal'
    ELSE lower(btrim(elem))
  END
  FROM unnest(requested_documents) AS elem
)
WHERE requested_documents && ARRAY['ine', 'rfc'];

CREATE OR REPLACE FUNCTION app_private.normalize_document_access_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.requested_documents IS NOT NULL THEN
    NEW.requested_documents := ARRAY(
      SELECT DISTINCT CASE lower(btrim(elem))
        WHEN 'ine' THEN 'ine_passport'
        WHEN 'rfc' THEN 'constancia_situacion_fiscal'
        ELSE lower(btrim(elem))
      END
      FROM unnest(NEW.requested_documents) AS elem
      WHERE btrim(elem) <> ''
    );
  END IF;

  IF TG_OP = 'UPDATE' AND (SELECT auth.uid()) = OLD.candidate_id AND NOT (SELECT app_private.is_admin()) THEN
    IF (NEW.company_id IS DISTINCT FROM OLD.company_id)
       OR (NEW.candidate_id IS DISTINCT FROM OLD.candidate_id)
       OR (NEW.application_id IS DISTINCT FROM OLD.application_id)
       OR (NEW.requested_documents IS DISTINCT FROM OLD.requested_documents) THEN
      RAISE EXCEPTION 'Operación denegada: el candidato solo puede aprobar o rechazar la solicitud.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_document_access_request ON public.document_access_requests;
CREATE TRIGGER trg_normalize_document_access_request
  BEFORE INSERT OR UPDATE ON public.document_access_requests
  FOR EACH ROW
  EXECUTE FUNCTION app_private.normalize_document_access_request();

ALTER TABLE public.document_access_requests
  ALTER COLUMN requested_documents SET DEFAULT ARRAY['curp', 'constancia_situacion_fiscal', 'ine_passport'];

ALTER TABLE public.document_access_requests
  DROP CONSTRAINT IF EXISTS document_access_requests_company_id_fkey;

ALTER TABLE public.document_access_requests
  ADD CONSTRAINT document_access_requests_company_id_fkey
  FOREIGN KEY (company_id) REFERENCES public.company_profiles(id) ON DELETE CASCADE NOT VALID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.document_access_requests dar
    WHERE NOT EXISTS (SELECT 1 FROM public.company_profiles cp WHERE cp.id = dar.company_id)
  ) THEN
    ALTER TABLE public.document_access_requests
      VALIDATE CONSTRAINT document_access_requests_company_id_fkey;
  END IF;
END $$;

DROP POLICY IF EXISTS "Candidates can update their document requests" ON public.document_access_requests;
CREATE POLICY "Candidates can update their document requests"
  ON public.document_access_requests
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = candidate_id)
  WITH CHECK ((SELECT auth.uid()) = candidate_id AND status IN ('approved', 'rejected'));

-- 9. Reparar notificaciones multi-tenant en invitaciones y postulaciones
CREATE OR REPLACE FUNCTION app_private.notify_company_members(
  p_company_id uuid,
  p_title text,
  p_description text,
  p_type text,
  p_target_vacancy_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, description, type, target_vacancy_id, is_read)
  SELECT DISTINCT recipient_id, p_title, p_description, p_type, p_target_vacancy_id, false
  FROM (
    SELECT cm.user_id AS recipient_id
    FROM public.company_members cm
    WHERE cm.company_id = p_company_id
      AND cm.role IN ('owner', 'admin', 'recruiter')
    UNION
    SELECT cp.owner_id AS recipient_id
    FROM public.company_profiles cp
    WHERE cp.id = p_company_id
      AND cp.owner_id IS NOT NULL
    UNION
    SELECT p.id AS recipient_id
    FROM public.profiles p
    WHERE p.id = p_company_id
  ) r
  WHERE r.recipient_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = r.recipient_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_employee_invitation_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invitation RECORD;
BEGIN
  FOR v_invitation IN
    SELECT *
    FROM public.employee_invitations
    WHERE lower(email) = lower(NEW.email)
      AND status IN ('pending', 'sent')
      AND expires_at > now()
    ORDER BY created_at DESC
  LOOP
    INSERT INTO public.candidate_profiles (id)
    VALUES (NEW.id)
    ON CONFLICT (id) DO NOTHING;

    IF v_invitation.employee_id IS NOT NULL THEN
      UPDATE public.company_employees
      SET employee_id = NEW.id,
          status = 'active',
          full_name = COALESCE(NULLIF(company_employees.full_name, ''), v_invitation.full_name),
          updated_at = now()
      WHERE id = v_invitation.employee_id;
    ELSE
      UPDATE public.company_employees
      SET employee_id = NEW.id,
          status = 'active',
          updated_at = now()
      WHERE company_id = v_invitation.company_id
        AND employee_id IS NULL
        AND lower(email) = lower(NEW.email);
    END IF;

    UPDATE public.employee_invitations
    SET status = 'accepted',
        accepted_at = now(),
        updated_at = now()
    WHERE id = v_invitation.id;

    PERFORM app_private.notify_company_members(
      v_invitation.company_id,
      'Colaborador se ha unido',
      v_invitation.full_name || ' ha completado su registro y se incorporó a tu plantilla de colaboradores.',
      'employee_joined',
      NULL
    );
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.handle_new_application_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_vac record;
  v_cand_name text;
BEGIN
  SELECT id, title, company_id INTO v_vac FROM public.vacancies WHERE id = NEW.vacancy_id;
  IF v_vac.company_id IS NOT NULL THEN
    SELECT full_name INTO v_cand_name FROM public.profiles WHERE id = NEW.candidate_id;
    PERFORM app_private.notify_company_members(
      v_vac.company_id,
      '¡Nueva postulación recibida!',
      COALESCE(v_cand_name, 'Un nuevo candidato') || ' se ha postulado para la vacante "' || COALESCE(v_vac.title, 'Vacante') || '".',
      'new_application',
      v_vac.id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_company_on_new_application ON public.applications;
CREATE TRIGGER trg_notify_company_on_new_application
  AFTER INSERT ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION app_private.handle_new_application_notification();

CREATE OR REPLACE FUNCTION public.employee_respond_to_incident(
  p_incident_id uuid,
  p_acknowledge boolean,
  p_statement text
)
RETURNS public.company_incidents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.company_incidents;
  v_statement text := NULLIF(btrim(p_statement), '');
BEGIN
  UPDATE public.company_incidents i
  SET
    acknowledged_at = CASE WHEN p_acknowledge THEN COALESCE(i.acknowledged_at, now()) ELSE i.acknowledged_at END,
    employee_statement = COALESCE(v_statement, i.employee_statement),
    employee_statement_at = CASE WHEN v_statement IS NOT NULL THEN now() ELSE i.employee_statement_at END,
    updated_at = now()
  WHERE i.id = p_incident_id
    AND i.employee_id IN (
      SELECT e.id FROM public.company_employees e
      WHERE e.employee_id = (SELECT auth.uid())
         OR lower(e.email) = (SELECT lower(p.email) FROM public.profiles p WHERE p.id = (SELECT auth.uid()))
    )
  RETURNING i.* INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Incidencia no encontrada o no autorizada.';
  END IF;

  RETURN v_row;
END;
$$;

-- 10. Reparar RLS en support_ticket_messages, vacancy_reports, notifications, applications y catálogos admin
DROP POLICY IF EXISTS "Users reply to own support tickets" ON public.support_ticket_messages;
CREATE POLICY "Users reply to own support tickets"
  ON public.support_ticket_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND is_internal_note = false
    AND EXISTS (
      SELECT 1 FROM public.support_tickets st
      WHERE st.id = support_ticket_messages.ticket_id
        AND st.user_id = (SELECT auth.uid())
        AND st.status <> 'cerrado'
    )
  );

DROP POLICY IF EXISTS "Authenticated users create reports" ON public.vacancy_reports;
CREATE POLICY "Authenticated users create reports"
  ON public.vacancy_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (reporter_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users view own submitted reports" ON public.vacancy_reports;
CREATE POLICY "Users view own submitted reports"
  ON public.vacancy_reports
  FOR SELECT
  TO authenticated
  USING (reporter_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Companies can send notifications to candidates" ON public.notifications;
CREATE POLICY "Companies can send notifications to candidates"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin())
    OR (
      (SELECT app_private.is_company_actor())
      AND (
        EXISTS (
          SELECT 1 FROM public.applications a
          JOIN public.vacancies v ON v.id = a.vacancy_id
          WHERE a.candidate_id = notifications.user_id
            AND (
              v.company_id = (SELECT auth.uid())
              OR v.recruiter_id = (SELECT auth.uid())
              OR public.user_has_company_access(v.company_id)
            )
        )
        OR EXISTS (
          SELECT 1 FROM public.company_employees ce
          WHERE ce.employee_id = notifications.user_id
            AND (
              ce.company_id = (SELECT auth.uid())
              OR public.user_has_company_access(ce.company_id)
            )
        )
        OR EXISTS (
          SELECT 1 FROM public.connections c
          WHERE c.candidate_id = notifications.user_id
            AND c.recruiter_id = (SELECT auth.uid())
        )
      )
    )
  );

DROP POLICY IF EXISTS "applications_candidate_insert" ON public.applications;
CREATE POLICY "applications_candidate_insert"
  ON public.applications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    candidate_id = (SELECT auth.uid())
    AND (status IS NULL OR status IN ('Pendiente', 'applied'))
    AND hired_at IS NULL
    AND rating IS NULL
    AND EXISTS (
      SELECT 1 FROM public.vacancies v
      WHERE v.id = applications.vacancy_id
        AND v.is_active = true
        AND v.status = 'Activa'
    )
  );

DROP POLICY IF EXISTS "Admins manage all arco requests" ON public.arco_requests;
CREATE POLICY "Admins manage all arco requests"
  ON public.arco_requests FOR ALL TO authenticated
  USING ((SELECT app_private.is_admin()))
  WITH CHECK ((SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Users view own arco requests" ON public.arco_requests;
CREATE POLICY "Users view own arco requests"
  ON public.arco_requests FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own arco requests" ON public.arco_requests;
CREATE POLICY "Users insert own arco requests"
  ON public.arco_requests FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Admins can view system_settings" ON public.system_settings;
DROP POLICY IF EXISTS "Admins can insert system_settings" ON public.system_settings;
DROP POLICY IF EXISTS "Admins can update system_settings" ON public.system_settings;
DROP POLICY IF EXISTS "Admins can delete system_settings" ON public.system_settings;
DROP POLICY IF EXISTS "Admins manage system_settings" ON public.system_settings;
CREATE POLICY "Admins manage system_settings"
  ON public.system_settings FOR ALL TO authenticated
  USING ((SELECT app_private.is_admin()))
  WITH CHECK ((SELECT app_private.is_admin()));

DROP POLICY IF EXISTS "Admins can insert fiscal_parameters" ON public.fiscal_parameters;
DROP POLICY IF EXISTS "Admins can update fiscal_parameters" ON public.fiscal_parameters;
DROP POLICY IF EXISTS "Admins can delete fiscal_parameters" ON public.fiscal_parameters;
DROP POLICY IF EXISTS "Admins manage fiscal_parameters" ON public.fiscal_parameters;
CREATE POLICY "Admins manage fiscal_parameters"
  ON public.fiscal_parameters FOR ALL TO authenticated
  USING ((SELECT app_private.is_admin()))
  WITH CHECK ((SELECT app_private.is_admin()));

-- 11. Formalizar admin_staff_audit_log preservando historial aún si se borra un perfil (ON DELETE SET NULL)
CREATE TABLE IF NOT EXISTS public.admin_staff_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  operation text NOT NULL,
  previous_state jsonb,
  next_state jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_staff_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins read staff audit log" ON public.admin_staff_audit_log;
CREATE POLICY "Super admins read staff audit log"
  ON public.admin_staff_audit_log
  FOR SELECT
  TO authenticated
  USING ((SELECT app_private.is_active_super_admin()));
