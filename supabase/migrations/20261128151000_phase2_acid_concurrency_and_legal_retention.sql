-- =============================================================================
-- Migration: 20261128151000_phase2_acid_concurrency_and_legal_retention.sql
-- Description: Fase 2 (P1) — Atomicidad ACID, Deduplicación Sin Borrado,
--              Prevención de Race Conditions y Resguardo Legal (LFT / SAT).
-- =============================================================================

-- 1. Reconciliación ADITIVA (Cero DELETE) previa a Índices Únicos

-- 1A. Desambiguar folios repetidos históricos en company_contracts sin borrar contratos
WITH ranked_folios AS (
  SELECT id,
         folio,
         ROW_NUMBER() OVER (PARTITION BY company_id, folio ORDER BY created_at ASC, id ASC) AS rn
  FROM public.company_contracts
)
UPDATE public.company_contracts c
SET folio = c.folio || '-HIST-' || substr(c.id::text, 1, 4)
FROM ranked_folios rf
WHERE c.id = rf.id AND rf.rn > 1;

-- 1B. Si existen múltiples solicitudes 'pending' duplicadas en document_access_requests,
-- conservar la más reciente como 'pending' y marcar las previas como 'rejected' (cero DELETE)
WITH ranked_dar AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY application_id, company_id ORDER BY created_at DESC, id DESC) AS rn
  FROM public.document_access_requests
  WHERE status = 'pending'
)
UPDATE public.document_access_requests dar
SET status = 'rejected',
    rejected_at = COALESCE(dar.rejected_at, now())
FROM ranked_dar r
WHERE dar.id = r.id AND r.rn > 1;

-- 1C. Si existen múltiples invitaciones 'pending'/'sent' para el mismo email en la misma empresa,
-- conservar la más reciente activa y transicionar las previas a 'cancelled' (cero DELETE)
WITH ranked_inv AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY company_id, lower(email) ORDER BY created_at DESC, id DESC) AS rn
  FROM public.employee_invitations
  WHERE status IN ('pending', 'sent')
)
UPDATE public.employee_invitations ei
SET status = 'cancelled',
    updated_at = now()
FROM ranked_inv r
WHERE ei.id = r.id AND r.rn > 1;

-- 1D. Reconciliación sin borrado de nóminas duplicadas por periodo (estado 'superseded')
ALTER TABLE public.company_payrolls
  DROP CONSTRAINT IF EXISTS company_payrolls_status_check;

ALTER TABLE public.company_payrolls
  ADD CONSTRAINT company_payrolls_status_check
  CHECK (status IN ('borrador', 'calculada', 'pagada', 'timbrada', 'superseded'));

DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN (
    SELECT company_id, period_type, start_date, end_date,
           (ARRAY_AGG(id ORDER BY
             CASE status WHEN 'timbrada' THEN 1 WHEN 'pagada' THEN 2 WHEN 'calculada' THEN 3 ELSE 4 END,
             created_at DESC, id DESC))[1] AS canonical_id
    FROM public.company_payrolls
    WHERE status <> 'superseded'
    GROUP BY company_id, period_type, start_date, end_date
    HAVING COUNT(*) > 1
  ) LOOP
    UPDATE public.company_payroll_items item
    SET payroll_id = rec.canonical_id
    WHERE item.payroll_id IN (
      SELECT p.id FROM public.company_payrolls p
      WHERE p.company_id = rec.company_id
        AND p.period_type = rec.period_type
        AND p.start_date = rec.start_date
        AND p.end_date = rec.end_date
        AND p.id <> rec.canonical_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.company_payroll_items existing
      WHERE existing.payroll_id = rec.canonical_id
        AND existing.employee_id = item.employee_id
    );

    UPDATE public.company_payrolls p
    SET status = 'superseded',
        notes = COALESCE(p.notes || ' | ', '') || 'Reconciliada automáticamente en canónica ' || rec.canonical_id::text,
        updated_at = now()
    WHERE p.company_id = rec.company_id
      AND p.period_type = rec.period_type
      AND p.start_date = rec.start_date
      AND p.end_date = rec.end_date
      AND p.id <> rec.canonical_id
      AND p.status <> 'superseded';
  END LOOP;
END $$;

-- 2. Índices Únicos Parciales y Totales contra Race Conditions
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_payrolls_active_period
  ON public.company_payrolls (company_id, period_type, start_date, end_date)
  WHERE status <> 'superseded';

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_contracts_folio
  ON public.company_contracts (company_id, folio);

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_contracts_active_application
  ON public.company_contracts (application_id)
  WHERE application_id IS NOT NULL AND status IN ('vigente', 'en_firma');

CREATE UNIQUE INDEX IF NOT EXISTS uq_document_access_requests_pending
  ON public.document_access_requests (application_id, company_id)
  WHERE status = 'pending';

DROP INDEX IF EXISTS public.uq_employee_invitations_active_email;

-- Serializar e invalidar automáticamente invitaciones previas vencidas/pendientes al emitir una nueva (Cero DELETE)
CREATE OR REPLACE FUNCTION app_private.supersede_prior_employee_invitations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status IN ('pending', 'sent') AND NEW.email IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('emp_inv:' || NEW.company_id::text || ':' || lower(btrim(NEW.email))));

    UPDATE public.employee_invitations
    SET status = CASE WHEN expires_at <= now() THEN 'expired' ELSE 'cancelled' END,
        updated_at = now()
    WHERE company_id = NEW.company_id
      AND lower(email) = lower(NEW.email)
      AND status IN ('pending', 'sent');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_supersede_prior_employee_invitations ON public.employee_invitations;
CREATE TRIGGER trg_supersede_prior_employee_invitations
  BEFORE INSERT ON public.employee_invitations
  FOR EACH ROW
  EXECUTE FUNCTION app_private.supersede_prior_employee_invitations();

CREATE UNIQUE INDEX IF NOT EXISTS uq_vacancy_reports_pending_per_user
  ON public.vacancy_reports (vacancy_id, reporter_id)
  WHERE reporter_id IS NOT NULL AND vacancy_id IS NOT NULL AND status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_payroll_items_cfdi_uuid
  ON public.company_payroll_items (cfdi_uuid)
  WHERE cfdi_uuid IS NOT NULL;

ALTER TABLE public.company_invoices
  ADD COLUMN IF NOT EXISTS external_transaction_id text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_invoices_external_tx
  ON public.company_invoices (external_transaction_id)
  WHERE external_transaction_id IS NOT NULL;

ALTER TABLE public.company_contracts
  ADD COLUMN IF NOT EXISTS document_sha256 text,
  ADD COLUMN IF NOT EXISTS company_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS employee_signed_at timestamptz;

-- 3. Onboarding Multi-Tenant Atómico + Idempotencia en company_members + Protección de último Owner
CREATE OR REPLACE FUNCTION app_private.absorb_identical_company_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.company_members
    WHERE company_id = NEW.company_id
      AND user_id = NEW.user_id
      AND role = NEW.role
  ) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_absorb_identical_company_membership ON public.company_members;
CREATE TRIGGER trg_absorb_identical_company_membership
  BEFORE INSERT ON public.company_members
  FOR EACH ROW
  EXECUTE FUNCTION app_private.absorb_identical_company_membership();

CREATE OR REPLACE FUNCTION app_private.ensure_company_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner uuid := COALESCE(NEW.owner_id, (SELECT auth.uid()));
BEGIN
  IF v_owner IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles WHERE id = v_owner) THEN
    INSERT INTO public.company_members (company_id, user_id, role)
    VALUES (NEW.id, v_owner, 'owner')
    ON CONFLICT (company_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_company_owner_membership ON public.company_profiles;
CREATE TRIGGER trg_ensure_company_owner_membership
  AFTER INSERT ON public.company_profiles
  FOR EACH ROW
  EXECUTE FUNCTION app_private.ensure_company_owner_membership();

CREATE OR REPLACE FUNCTION app_private.prevent_last_company_owner_removal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_other_owners int;
BEGIN
  IF (SELECT app_private.is_service_or_superuser()) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF (TG_OP = 'DELETE' AND OLD.role = 'owner')
     OR (TG_OP = 'UPDATE' AND OLD.role = 'owner' AND NEW.role <> 'owner') THEN
    IF NOT EXISTS (SELECT 1 FROM public.company_profiles WHERE id = OLD.company_id) THEN
      RETURN COALESCE(NEW, OLD);
    END IF;

    SELECT COUNT(*) INTO v_other_owners
    FROM public.company_members
    WHERE company_id = OLD.company_id
      AND role = 'owner'
      AND id <> OLD.id;

    IF v_other_owners < 1 THEN
      RAISE EXCEPTION 'Operación rechazada: la empresa debe conservar al menos un propietario (owner) activo.';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_company_owner_removal ON public.company_members;
CREATE TRIGGER trg_prevent_last_company_owner_removal
  BEFORE UPDATE OR DELETE ON public.company_members
  FOR EACH ROW
  EXECUTE FUNCTION app_private.prevent_last_company_owner_removal();

-- 4. Protección contra Eliminación en Cascada y Borrado Físico (LFT Art. 804 / CFF Art. 30)
ALTER TABLE public.vacancies
  ALTER COLUMN recruiter_id DROP NOT NULL,
  DROP CONSTRAINT IF EXISTS vacancies_recruiter_id_fkey,
  ADD CONSTRAINT vacancies_recruiter_id_fkey
    FOREIGN KEY (recruiter_id) REFERENCES public.profiles(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE public.company_nom035_surveys
  DROP CONSTRAINT IF EXISTS company_nom035_surveys_employee_id_fkey,
  ADD CONSTRAINT company_nom035_surveys_employee_id_fkey
    FOREIGN KEY (employee_id) REFERENCES public.company_employees(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE public.company_profiles
  DROP CONSTRAINT IF EXISTS company_profiles_owner_id_fkey,
  ADD CONSTRAINT company_profiles_owner_id_fkey
    FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE public.system_settings
  DROP CONSTRAINT IF EXISTS system_settings_updated_by_fkey,
  ADD CONSTRAINT system_settings_updated_by_fkey
    FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL NOT VALID;

-- Impedir borrado físico directo por usuarios autenticados en empleados y empresas (usar baja lógica)
DROP POLICY IF EXISTS "Companies can delete employees" ON public.company_employees;
DROP POLICY IF EXISTS "Company owners can delete own profile" ON public.company_profiles;

-- Inmutabilidad de recibos CFDI timbrados y contratos firmados ante mutaciones/borrados de usuarios autenticados
CREATE OR REPLACE FUNCTION app_private.guard_fiscal_and_contract_records()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_privileged_system boolean := (SELECT app_private.is_service_or_superuser());
BEGIN
  IF TG_TABLE_NAME = 'company_payroll_items' THEN
    IF TG_OP = 'DELETE' AND OLD.cfdi_status = 'timbrado' AND NOT v_is_privileged_system THEN
      RAISE EXCEPTION 'Prohibido eliminar un recibo CFDI timbrado ante el SAT (UUID: %).', OLD.cfdi_uuid;
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.cfdi_status = 'timbrado' THEN
      IF NEW.cfdi_status <> 'cancelado'
         OR NEW.net_pay IS DISTINCT FROM OLD.net_pay
         OR NEW.total_perceptions IS DISTINCT FROM OLD.total_perceptions
         OR NEW.total_deductions IS DISTINCT FROM OLD.total_deductions
         OR NEW.cfdi_uuid IS DISTINCT FROM OLD.cfdi_uuid THEN
        RAISE EXCEPTION 'Un recibo CFDI timbrado es inmutable; solo admite cancelación fiscal.';
      END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'company_contracts' THEN
    IF TG_OP = 'DELETE' AND OLD.employee_signed = true AND NOT v_is_privileged_system THEN
      RAISE EXCEPTION 'Prohibido eliminar un contrato laboral firmado por el colaborador (Folio: %). Utilice estado finalizado o cancelado.', OLD.folio;
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.employee_signed = true THEN
      IF NEW.salary IS DISTINCT FROM OLD.salary
         OR NEW.start_date IS DISTINCT FROM OLD.start_date
         OR NEW.contract_type IS DISTINCT FROM OLD.contract_type THEN
        RAISE EXCEPTION 'Las condiciones salariales y de vigencia de un contrato ya firmado son inmutables; emita una renovación.';
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_cfdi_items ON public.company_payroll_items;
CREATE TRIGGER trg_guard_cfdi_items
  BEFORE UPDATE OR DELETE ON public.company_payroll_items
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_fiscal_and_contract_records();

DROP TRIGGER IF EXISTS trg_guard_signed_contracts ON public.company_contracts;
CREATE TRIGGER trg_guard_signed_contracts
  BEFORE UPDATE OR DELETE ON public.company_contracts
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_fiscal_and_contract_records();

-- 5. Extender enforce_company_leave_integrity() con bloqueo atómico de traslape de fechas
CREATE OR REPLACE FUNCTION public.enforce_company_leave_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp_id uuid := NEW.employee_id;
  v_cand_id uuid := NEW.candidate_id;
  v_hire_date date;
  v_contract_start date;
  v_today date := (now() AT TIME ZONE 'America/Cancun')::date;
  v_age interval;
  v_completed_years integer := 0;
  v_completed_months integer := 0;
  v_accrued integer := 0;
  v_cycle_start date;
  v_committed integer := 0;
  v_approval_mode text := 'single_step';
  v_lock_key text;
BEGIN
  IF v_emp_id IS NOT NULL THEN
    SELECT
      COALESCE(e.hire_date, (e.created_at AT TIME ZONE 'America/Cancun')::date),
      COALESCE(v_cand_id, e.employee_id)
    INTO v_hire_date, v_cand_id
    FROM public.company_employees e
    WHERE e.id = v_emp_id AND e.company_id = NEW.company_id
    LIMIT 1;
  ELSIF v_cand_id IS NOT NULL THEN
    SELECT
      e.id,
      COALESCE(e.hire_date, (e.created_at AT TIME ZONE 'America/Cancun')::date)
    INTO v_emp_id, v_hire_date
    FROM public.company_employees e
    WHERE e.employee_id = v_cand_id AND e.company_id = NEW.company_id
    ORDER BY e.created_at DESC
    LIMIT 1;
  END IF;

  v_lock_key := 'company_leaves_integrity:' || NEW.company_id::text || ':' || COALESCE(v_emp_id::text, v_cand_id::text, NEW.id::text);
  PERFORM pg_advisory_xact_lock(hashtext(v_lock_key));

  -- A) Validar transiciones de estado en UPDATE
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF OLD.status IN ('aprobada', 'rechazada') THEN
      RAISE EXCEPTION 'La solicitud ya fue resuelta (%) y no puede cambiar de estado.', OLD.status USING ERRCODE = 'P0001';
    END IF;
    IF OLD.status = 'visto_bueno' AND NEW.status = 'pendiente' THEN
      RAISE EXCEPTION 'Transición de estado inválida de visto_bueno a pendiente.' USING ERRCODE = 'P0001';
    END IF;

    SELECT COALESCE(cp.leave_approval_config->>'approvalMode', 'single_step')
    INTO v_approval_mode
    FROM public.company_profiles cp WHERE cp.id = NEW.company_id LIMIT 1;

    IF v_approval_mode = 'two_step' AND OLD.status = 'pendiente' AND NEW.status = 'aprobada' THEN
      RAISE EXCEPTION 'Falta el Vo.Bo. del líder de área antes de la aprobación de RH.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- B) Impedir traslape de fechas entre solicitudes activas del mismo colaborador (excepto enlace al mismo incident_id IMSS)
  IF NEW.status IN ('pendiente', 'visto_bueno', 'aprobada') THEN
    IF EXISTS (
      SELECT 1
      FROM public.company_leaves l
      WHERE l.company_id = NEW.company_id
        AND l.status IN ('pendiente', 'visto_bueno', 'aprobada')
        AND (TG_OP = 'INSERT' OR l.id <> NEW.id)
        AND (NEW.incident_id IS NULL OR l.incident_id IS DISTINCT FROM NEW.incident_id)
        AND l.start_date <= NEW.end_date
        AND l.end_date >= NEW.start_date
        AND (
          (v_emp_id IS NOT NULL AND l.employee_id = v_emp_id)
          OR (v_cand_id IS NOT NULL AND l.candidate_id = v_cand_id)
        )
    ) THEN
      RAISE EXCEPTION 'Ya existe una solicitud activa o aprobada que se traslapa con las fechas seleccionadas (% al %).',
        NEW.start_date, NEW.end_date USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- C) Validar saldo de vacaciones en el ciclo anual actual
  IF NEW.request_type = 'vacaciones' AND NEW.status IN ('pendiente', 'visto_bueno', 'aprobada') THEN
    IF v_cand_id IS NOT NULL AND v_hire_date IS NULL THEN
      SELECT c.start_date INTO v_contract_start
      FROM public.company_contracts c
      WHERE c.company_id = NEW.company_id AND c.candidate_id = v_cand_id AND c.status <> 'cancelado'
      ORDER BY c.created_at DESC LIMIT 1;
      v_hire_date := v_contract_start;
    END IF;

    IF v_hire_date IS NULL OR v_today <= v_hire_date THEN
      v_accrued := 0;
      v_cycle_start := v_today;
    ELSE
      v_age := age(v_today, v_hire_date);
      v_completed_years := GREATEST(0, EXTRACT(YEAR FROM v_age)::integer);
      v_completed_months := GREATEST(0, EXTRACT(MONTH FROM v_age)::integer);
      IF v_completed_years = 0 THEN
        v_accrued := FLOOR((12 * v_completed_months)::numeric / 12)::integer;
      ELSE
        v_accrued := public.lft_vacation_days_for_year(v_completed_years);
      END IF;
      v_cycle_start := (v_hire_date + make_interval(years => v_completed_years))::date;
    END IF;

    SELECT COALESCE(SUM(l.total_working_days), 0)::integer INTO v_committed
    FROM public.company_leaves l
    WHERE l.company_id = NEW.company_id
      AND l.request_type = 'vacaciones'
      AND l.status IN ('pendiente', 'visto_bueno', 'aprobada')
      AND l.start_date >= v_cycle_start
      AND (TG_OP = 'INSERT' OR l.id <> NEW.id)
      AND ((v_emp_id IS NOT NULL AND l.employee_id = v_emp_id) OR (v_cand_id IS NOT NULL AND l.candidate_id = v_cand_id));

    IF v_committed + NEW.total_working_days > v_accrued THEN
      RAISE EXCEPTION 'Saldo de vacaciones insuficiente. Disponible: % día(s), solicitado: % día(s).',
        GREATEST(0, v_accrued - v_committed), NEW.total_working_days USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 6. RPC Transaccional Atómico: Contratación con validación de identidad y cupo (FOR UPDATE)
CREATE OR REPLACE FUNCTION public.hire_candidate_atomic(
  p_company_id uuid,
  p_application_id uuid,
  p_candidate_id uuid,
  p_job_title text,
  p_department text,
  p_start_date date,
  p_salary numeric,
  p_payment_frequency text,
  p_monthly_salary numeric,
  p_contract_type text,
  p_template_type text,
  p_folio text,
  p_signature_url text DEFAULT NULL,
  p_document_sha256 text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_app public.applications%ROWTYPE;
  v_vac public.vacancies%ROWTYPE;
  v_prof public.profiles%ROWTYPE;
  v_priv record;
  v_emp_id uuid;
  v_hired_count int;
  v_company_name text;
BEGIN
  IF NOT (
    p_company_id = (SELECT auth.uid())
    OR public.user_has_company_access(p_company_id, ARRAY['owner', 'admin', 'recruiter'])
  ) THEN
    RAISE EXCEPTION 'No tienes permisos para contratar candidatos para esta vacante.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_app FROM public.applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró la postulación a contratar.';
  END IF;

  IF v_app.candidate_id IS NULL OR v_app.candidate_id <> p_candidate_id THEN
    RAISE EXCEPTION 'El candidato especificado no corresponde a la postulación.';
  END IF;

  IF v_app.status IN ('Contratado', 'hired') THEN
    RAISE EXCEPTION 'Esta postulación ya fue contratada previamente.';
  END IF;

  SELECT * INTO v_vac FROM public.vacancies WHERE id = v_app.vacancy_id FOR UPDATE;
  IF NOT FOUND OR (v_vac.company_id <> p_company_id AND v_vac.recruiter_id IS DISTINCT FROM p_company_id) THEN
    RAISE EXCEPTION 'No tienes permisos para contratar candidatos para esta vacante.';
  END IF;

  SELECT COUNT(*) INTO v_hired_count
  FROM public.applications
  WHERE vacancy_id = v_vac.id AND status IN ('Contratado', 'hired');

  IF v_hired_count >= v_vac.positions_available THEN
    RAISE EXCEPTION 'Cupo agotado: las % plazas disponibles de esta vacante ya fueron cubiertas.', v_vac.positions_available;
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_app.candidate_id;
  SELECT curp, rfc INTO v_priv FROM public.candidate_private_profiles WHERE id = v_app.candidate_id;
  SELECT company_name INTO v_company_name FROM public.company_profiles WHERE id = p_company_id;

  UPDATE public.applications
  SET status = 'Contratado', hired_at = now(), updated_at = now()
  WHERE id = p_application_id;

  IF (v_hired_count + 1) >= v_vac.positions_available THEN
    UPDATE public.vacancies
    SET is_active = false, status = 'Cerrada', updated_at = now()
    WHERE id = v_vac.id;
  END IF;

  INSERT INTO public.company_employees (
    company_id, employee_id, full_name, phone, email, avatar_url,
    job_title, department, hire_date, base_salary_monthly, payment_frequency,
    curp, rfc, status
  ) VALUES (
    p_company_id, v_app.candidate_id, COALESCE(v_prof.full_name, 'Colaborador K''anPro'),
    v_prof.whatsapp_number, v_prof.email, v_prof.avatar_url,
    btrim(p_job_title), btrim(p_department), p_start_date, p_monthly_salary,
    p_payment_frequency, v_priv.curp, v_priv.rfc, 'active'
  )
  ON CONFLICT (company_id, employee_id) WHERE employee_id IS NOT NULL
  DO UPDATE SET
    job_title = EXCLUDED.job_title,
    department = EXCLUDED.department,
    hire_date = EXCLUDED.hire_date,
    base_salary_monthly = EXCLUDED.base_salary_monthly,
    payment_frequency = EXCLUDED.payment_frequency,
    curp = COALESCE(EXCLUDED.curp, public.company_employees.curp),
    rfc = COALESCE(EXCLUDED.rfc, public.company_employees.rfc),
    status = 'active',
    updated_at = now()
  RETURNING id INTO v_emp_id;

  INSERT INTO public.company_contracts (
    company_id, employee_id, candidate_id, application_id, employee_name, folio,
    job_title, department, contract_type, template_type, start_date,
    salary, payment_frequency, company_signed, company_signature_url, company_signed_at,
    employee_signed, status, document_sha256, notes
  ) VALUES (
    p_company_id, v_emp_id, v_app.candidate_id, p_application_id,
    COALESCE(v_prof.full_name, 'Colaborador K''anPro'), p_folio,
    btrim(p_job_title), btrim(p_department), p_contract_type, p_template_type, p_start_date,
    p_salary, p_payment_frequency, true, p_signature_url, now(),
    false, 'vigente', p_document_sha256, p_notes
  );

  INSERT INTO public.notifications (user_id, title, description, type, target_vacancy_id)
  VALUES (
    v_app.candidate_id,
    '¡Felicidades! Has sido contratado',
    COALESCE(v_company_name, 'La empresa') || ' te ha contratado formalmente para el puesto de "' || btrim(p_job_title) || '". ¡Mucho éxito en tu nueva etapa laboral!',
    'hired',
    v_vac.id
  );

  RETURN jsonb_build_object(
    'employee_record_id', v_emp_id,
    'folio', p_folio,
    'vacancy_closed', (v_hired_count + 1) >= v_vac.positions_available
  );
END;
$$;

REVOKE ALL ON FUNCTION public.hire_candidate_atomic(uuid,uuid,uuid,text,text,date,numeric,text,numeric,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hire_candidate_atomic(uuid,uuid,uuid,text,text,date,numeric,text,numeric,text,text,text,text,text,text) TO authenticated, service_role;

-- 7. RPC Transaccional Atómico: Dispersión de Nómina (encabezado + recibos en un solo bloque ACID)
CREATE OR REPLACE FUNCTION public.disperse_company_payroll_atomic(
  p_company_id uuid,
  p_period_name text,
  p_period_type text,
  p_start_date date,
  p_end_date date,
  p_payout_date date,
  p_total_gross numeric,
  p_total_overtime numeric,
  p_total_bonuses numeric,
  p_total_deductions numeric,
  p_total_net numeric,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_payroll_id uuid;
BEGIN
  IF NOT (
    p_company_id = (SELECT auth.uid())
    OR public.user_has_company_access(p_company_id, ARRAY['owner', 'admin'])
  ) THEN
    RAISE EXCEPTION 'No autorizado para dispersar nómina en esta empresa.' USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La nómina debe incluir al menos un recibo de colaborador.';
  END IF;

  INSERT INTO public.company_payrolls (
    company_id, period_name, period_type, start_date, end_date, payout_date,
    status, dispersed_at, total_gross, total_overtime, total_bonuses,
    total_deductions, total_net, employees_count, updated_at
  ) VALUES (
    p_company_id, p_period_name, COALESCE(p_period_type, 'quincenal'),
    p_start_date, p_end_date, p_payout_date,
    'pagada', now(), p_total_gross, p_total_overtime, p_total_bonuses,
    p_total_deductions, p_total_net, jsonb_array_length(p_items), now()
  )
  ON CONFLICT (company_id, period_type, start_date, end_date) WHERE status <> 'superseded'
  DO UPDATE SET
    status = CASE WHEN public.company_payrolls.status = 'timbrada' THEN 'timbrada' ELSE 'pagada' END,
    dispersed_at = COALESCE(public.company_payrolls.dispersed_at, now()),
    total_gross = EXCLUDED.total_gross,
    total_overtime = EXCLUDED.total_overtime,
    total_bonuses = EXCLUDED.total_bonuses,
    total_deductions = EXCLUDED.total_deductions,
    total_net = EXCLUDED.total_net,
    employees_count = EXCLUDED.employees_count,
    updated_at = now()
  RETURNING id INTO v_payroll_id;

  INSERT INTO public.company_payroll_items (
    payroll_id, company_id, employee_id, employee_name, job_title, department,
    base_salary_period, days_worked, overtime_hours, overtime_pay,
    punctuality_bonus, attendance_bonus, performance_bonus,
    unjustified_absences, absence_deductions, late_arrivals, delay_deductions,
    imss_deduction, isr_estimated, total_perceptions, total_deductions, net_pay,
    bank_name, clabe, updated_at
  )
  SELECT
    v_payroll_id,
    p_company_id,
    (it->>'employee_id')::uuid,
    COALESCE(it->>'employee_name', 'Colaborador'),
    it->>'job_title',
    it->>'department',
    COALESCE((it->>'base_salary_period')::numeric, 0),
    COALESCE((it->>'days_worked')::numeric, 15),
    COALESCE((it->>'overtime_hours')::numeric, 0),
    COALESCE((it->>'overtime_pay')::numeric, 0),
    COALESCE((it->>'punctuality_bonus')::numeric, 0),
    COALESCE((it->>'attendance_bonus')::numeric, 0),
    COALESCE((it->>'performance_bonus')::numeric, 0),
    COALESCE((it->>'unjustified_absences')::numeric, 0),
    COALESCE((it->>'absence_deductions')::numeric, 0),
    COALESCE((it->>'late_arrivals')::integer, 0),
    COALESCE((it->>'delay_deductions')::numeric, 0),
    COALESCE((it->>'imss_deduction')::numeric, 0),
    COALESCE((it->>'isr_estimated')::numeric, 0),
    COALESCE((it->>'total_perceptions')::numeric, 0),
    COALESCE((it->>'total_deductions')::numeric, 0),
    COALESCE((it->>'net_pay')::numeric, 0),
    NULLIF(it->>'bank_name', ''),
    NULLIF(it->>'clabe', ''),
    now()
  FROM jsonb_array_elements(p_items) AS it
  ON CONFLICT (payroll_id, employee_id)
  DO UPDATE SET
    employee_name = EXCLUDED.employee_name,
    job_title = EXCLUDED.job_title,
    department = EXCLUDED.department,
    base_salary_period = EXCLUDED.base_salary_period,
    days_worked = EXCLUDED.days_worked,
    overtime_hours = EXCLUDED.overtime_hours,
    overtime_pay = EXCLUDED.overtime_pay,
    punctuality_bonus = EXCLUDED.punctuality_bonus,
    attendance_bonus = EXCLUDED.attendance_bonus,
    performance_bonus = EXCLUDED.performance_bonus,
    unjustified_absences = EXCLUDED.unjustified_absences,
    absence_deductions = EXCLUDED.absence_deductions,
    late_arrivals = EXCLUDED.late_arrivals,
    delay_deductions = EXCLUDED.delay_deductions,
    imss_deduction = EXCLUDED.imss_deduction,
    isr_estimated = EXCLUDED.isr_estimated,
    total_perceptions = EXCLUDED.total_perceptions,
    total_deductions = EXCLUDED.total_deductions,
    net_pay = EXCLUDED.net_pay,
    bank_name = EXCLUDED.bank_name,
    clabe = EXCLUDED.clabe,
    updated_at = now();

  RETURN v_payroll_id;
END;
$$;

REVOKE ALL ON FUNCTION public.disperse_company_payroll_atomic(uuid,text,text,date,date,date,numeric,numeric,numeric,numeric,numeric,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.disperse_company_payroll_atomic(uuid,text,text,date,date,date,numeric,numeric,numeric,numeric,numeric,jsonb) TO authenticated, service_role;
