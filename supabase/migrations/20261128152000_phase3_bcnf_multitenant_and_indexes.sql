-- =============================================================================
-- Migration: 20261128152000_phase3_bcnf_multitenant_and_indexes.sql
-- Description: Fase 3 (P2) — Superllaves y FKs Compuestas BCNF Multi-Tenant,
--              Historial Append-Only ATS e Indexación de Alto Rendimiento.
-- =============================================================================

-- 1. Superllaves compuestas (id, company_id) en tablas padre para FKs compuestas BCNF
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_employees_id_company
  ON public.company_employees (id, company_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_payrolls_id_company
  ON public.company_payrolls (id, company_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_vacancies_id_company
  ON public.vacancies (id, company_id);

-- Reconciliar desalineaciones históricas de company_id antes de enlazar FKs compuestas
UPDATE public.company_payroll_items cpi
SET company_id = cp.company_id
FROM public.company_payrolls cp
WHERE cp.id = cpi.payroll_id AND cpi.company_id <> cp.company_id;

UPDATE public.company_attendance ca
SET company_id = ce.company_id
FROM public.company_employees ce
WHERE ce.id = ca.employee_id AND ca.company_id <> ce.company_id;

ALTER TABLE public.company_payroll_items
  DROP CONSTRAINT IF EXISTS fk_payroll_items_payroll_tenant,
  ADD CONSTRAINT fk_payroll_items_payroll_tenant
    FOREIGN KEY (payroll_id, company_id) REFERENCES public.company_payrolls (id, company_id) ON DELETE CASCADE NOT VALID;

ALTER TABLE public.company_payroll_items
  DROP CONSTRAINT IF EXISTS fk_payroll_items_employee_tenant,
  ADD CONSTRAINT fk_payroll_items_employee_tenant
    FOREIGN KEY (employee_id, company_id) REFERENCES public.company_employees (id, company_id) ON DELETE CASCADE NOT VALID;

ALTER TABLE public.company_attendance
  DROP CONSTRAINT IF EXISTS fk_attendance_employee_tenant,
  ADD CONSTRAINT fk_attendance_employee_tenant
    FOREIGN KEY (employee_id, company_id) REFERENCES public.company_employees (id, company_id) ON DELETE CASCADE NOT VALID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.company_payroll_items cpi
    LEFT JOIN public.company_payrolls cp ON cp.id = cpi.payroll_id AND cp.company_id = cpi.company_id
    WHERE cp.id IS NULL
  ) THEN
    ALTER TABLE public.company_payroll_items VALIDATE CONSTRAINT fk_payroll_items_payroll_tenant;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.company_payroll_items cpi
    LEFT JOIN public.company_employees ce ON ce.id = cpi.employee_id AND ce.company_id = cpi.company_id
    WHERE ce.id IS NULL
  ) THEN
    ALTER TABLE public.company_payroll_items VALIDATE CONSTRAINT fk_payroll_items_employee_tenant;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.company_attendance ca
    LEFT JOIN public.company_employees ce ON ce.id = ca.employee_id AND ce.company_id = ca.company_id
    WHERE ce.id IS NULL
  ) THEN
    ALTER TABLE public.company_attendance VALIDATE CONSTRAINT fk_attendance_employee_tenant;
  END IF;
END $$;

-- 2. Propagación aditiva de company_id a applications y connections + sincronización automática
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES public.company_profiles(id) ON DELETE CASCADE;

UPDATE public.applications a
SET company_id = v.company_id
FROM public.vacancies v
WHERE v.id = a.vacancy_id AND a.company_id IS NULL;

CREATE OR REPLACE FUNCTION app_private.sync_application_company_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.company_id IS NULL OR (TG_OP = 'UPDATE' AND NEW.vacancy_id IS DISTINCT FROM OLD.vacancy_id) THEN
    SELECT v.company_id INTO NEW.company_id FROM public.vacancies v WHERE v.id = NEW.vacancy_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_application_company_id ON public.applications;
CREATE TRIGGER trg_sync_application_company_id
  BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION app_private.sync_application_company_id();

ALTER TABLE public.connections
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES public.company_profiles(id) ON DELETE SET NULL;

UPDATE public.connections c
SET company_id = v.company_id
FROM public.vacancies v
WHERE v.id = c.vacancy_id AND c.company_id IS NULL;

-- 3. Historial Append-Only de transiciones de etapa en postulaciones (application_stage_events)
CREATE TABLE IF NOT EXISTS public.application_stage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_status text,
  next_status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.application_stage_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Candidates and company members read application events" ON public.application_stage_events;
CREATE POLICY "Candidates and company members read application events"
  ON public.application_stage_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_stage_events.application_id
        AND (
          a.candidate_id = (SELECT auth.uid())
          OR a.company_id IN (SELECT public.get_user_company_ids())
          OR a.company_id = (SELECT auth.uid())
        )
    )
    OR (SELECT app_private.is_admin())
  );

CREATE OR REPLACE FUNCTION app_private.record_application_stage_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status) THEN
    INSERT INTO public.application_stage_events (
      application_id, company_id, actor_id, previous_status, next_status
    ) VALUES (
      NEW.id, NEW.company_id, (SELECT auth.uid()),
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.status ELSE NULL END,
      NEW.status
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_record_application_stage_transition ON public.applications;
CREATE TRIGGER trg_record_application_stage_transition
  AFTER INSERT OR UPDATE OF status ON public.applications
  FOR EACH ROW EXECUTE FUNCTION app_private.record_application_stage_transition();

-- 4. Índices de Alto Rendimiento (RLS, FKs, Inbox ATS, Feed Público y Módulos RH)
CREATE INDEX IF NOT EXISTS idx_company_employees_email_lower
  ON public.company_employees (lower(email))
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_company_members_rls_cover
  ON public.company_members (user_id, company_id, role);

CREATE INDEX IF NOT EXISTS idx_notifications_unread_feed
  ON public.notifications (user_id, created_at DESC)
  WHERE is_read = false;

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_applications_company_status_applied
  ON public.applications (company_id, status, applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_applications_vacancy_status_applied
  ON public.applications (vacancy_id, status, applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_applications_candidate_applied
  ON public.applications (candidate_id, applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_app_stage_events_app_created
  ON public.application_stage_events (application_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vacancies_company_active_created
  ON public.vacancies (company_id, is_active, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vacancies_public_active_feed
  ON public.vacancies (is_featured DESC, created_at DESC)
  WHERE is_active = true AND status = 'Activa';

CREATE INDEX IF NOT EXISTS idx_company_incidents_company_date
  ON public.company_incidents (company_id, incident_date DESC);

CREATE INDEX IF NOT EXISTS idx_company_evaluations_company_date
  ON public.company_evaluations (company_id, evaluation_date DESC);

CREATE INDEX IF NOT EXISTS idx_company_nom035_company_date
  ON public.company_nom035_surveys (company_id, survey_date DESC);

CREATE INDEX IF NOT EXISTS idx_support_ticket_messages_ticket_created
  ON public.support_ticket_messages (ticket_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_system_settings_updated_by
  ON public.system_settings (updated_by)
  WHERE updated_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admin_staff_audit_target_created
  ON public.admin_staff_audit_log (target_profile_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_staff_audit_actor
  ON public.admin_staff_audit_log (actor_profile_id);

-- 5. Eliminación segura de índices B-Tree redundantes (NO toca datos de tablas)
DROP INDEX IF EXISTS public.idx_employee_invitations_token_hash;
DROP INDEX IF EXISTS public.idx_admin_staff_profile_id;
DROP INDEX IF EXISTS public.idx_candidate_lang_candidate;
DROP INDEX IF EXISTS public.idx_profiles_is_early_access;
