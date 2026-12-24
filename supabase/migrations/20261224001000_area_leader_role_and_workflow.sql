-- Migration: 20261224001000_area_leader_role_and_workflow.sql
-- Description: Agrega el rol 'area_leader' (Jefe de Área) en company_members,
--   vincula company_departments.manager_user_id, habilita RLS acotado por departamento
--   para permisos e incidencias y enruta notificaciones de nuevas solicitudes al Jefe de Área.

-- 1. Extender CHECK de role en public.company_members para incluir 'area_leader'
DO $$
DECLARE
  c text;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.company_members'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.company_members DROP CONSTRAINT %I', c);
  END LOOP;
END $$;

ALTER TABLE public.company_members
  ADD CONSTRAINT company_members_role_check
  CHECK (role IN ('owner', 'admin', 'recruiter', 'area_leader', 'viewer'));

-- 2. Vincular usuario responsable real en public.company_departments
ALTER TABLE public.company_departments
  ADD COLUMN IF NOT EXISTS manager_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_company_departments_manager_user
  ON public.company_departments (company_id, manager_user_id)
  WHERE manager_user_id IS NOT NULL;

-- 3. Función helper SECURITY DEFINER: verifica si el usuario autenticado gestiona al empleado
CREATE OR REPLACE FUNCTION public.user_manages_employee(
  p_company_id uuid,
  p_employee_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_departments d
    JOIN public.company_employees e
      ON e.company_id = d.company_id
     AND (
       e.department_id = d.id
       OR (
         e.department IS NOT NULL
         AND lower(trim(e.department)) = lower(trim(d.name))
       )
     )
    WHERE d.company_id = p_company_id
      AND d.manager_user_id = (SELECT auth.uid())
      AND d.is_active = true
      AND e.id = p_employee_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.user_manages_employee(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_manages_employee(uuid, uuid) TO authenticated;

-- 4. Políticas RLS acotadas por área para area_leader
-- 4a. company_departments: el jefe puede leer los departamentos que gestiona
DROP POLICY IF EXISTS "area_leader_select_own_departments" ON public.company_departments;
CREATE POLICY "area_leader_select_own_departments"
  ON public.company_departments
  FOR SELECT
  TO authenticated
  USING (
    manager_user_id = (SELECT auth.uid())
    AND public.user_has_company_access(company_id, ARRAY['owner', 'admin', 'area_leader'])
  );

-- 4b. company_employees: el jefe solo puede leer colaboradores de sus áreas
DROP POLICY IF EXISTS "area_leader_select_managed_employees" ON public.company_employees;
CREATE POLICY "area_leader_select_managed_employees"
  ON public.company_employees
  FOR SELECT
  TO authenticated
  USING (
    public.user_has_company_access(company_id, ARRAY['area_leader'])
    AND public.user_manages_employee(company_id, id)
  );

-- 4c. company_leaves: el jefe solo lee y da Vo.Bo./rechazo en solicitudes pendientes de su área
DROP POLICY IF EXISTS "area_leader_select_managed_leaves" ON public.company_leaves;
CREATE POLICY "area_leader_select_managed_leaves"
  ON public.company_leaves
  FOR SELECT
  TO authenticated
  USING (
    public.user_has_company_access(company_id, ARRAY['area_leader'])
    AND employee_id IS NOT NULL
    AND public.user_manages_employee(company_id, employee_id)
  );

DROP POLICY IF EXISTS "area_leader_update_managed_leaves" ON public.company_leaves;
CREATE POLICY "area_leader_update_managed_leaves"
  ON public.company_leaves
  FOR UPDATE
  TO authenticated
  USING (
    public.user_has_company_access(company_id, ARRAY['area_leader'])
    AND employee_id IS NOT NULL
    AND status = 'pendiente'
    AND candidate_id IS DISTINCT FROM (SELECT auth.uid())
    AND public.user_manages_employee(company_id, employee_id)
  )
  WITH CHECK (
    public.user_has_company_access(company_id, ARRAY['area_leader'])
    AND employee_id IS NOT NULL
    AND status IN ('visto_bueno', 'rechazada')
    AND candidate_id IS DISTINCT FROM (SELECT auth.uid())
    AND public.user_manages_employee(company_id, employee_id)
  );

-- 4d. company_incidents: el jefe solo lee y reporta (status='pendiente') incidencias de su área
DROP POLICY IF EXISTS "area_leader_select_managed_incidents" ON public.company_incidents;
CREATE POLICY "area_leader_select_managed_incidents"
  ON public.company_incidents
  FOR SELECT
  TO authenticated
  USING (
    public.user_has_company_access(company_id, ARRAY['area_leader'])
    AND employee_id IS NOT NULL
    AND public.user_manages_employee(company_id, employee_id)
  );

DROP POLICY IF EXISTS "area_leader_insert_managed_incidents" ON public.company_incidents;
CREATE POLICY "area_leader_insert_managed_incidents"
  ON public.company_incidents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.user_has_company_access(company_id, ARRAY['area_leader'])
    AND employee_id IS NOT NULL
    AND status = 'pendiente'
    AND public.user_manages_employee(company_id, employee_id)
  );

-- 5. Actualizar trigger de notificación de nuevas solicitudes de permisos:
--    En modo 'two_step' con jefe de área asignado, notificar primero al Jefe de Área.
CREATE OR REPLACE FUNCTION app_private.handle_new_leave_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_employee_name text;
  v_approval_mode text;
  v_manager_user_id uuid;
BEGIN
  IF NEW.status = 'pendiente' AND NEW.company_id IS NOT NULL THEN
    SELECT COALESCE(p.full_name, ce.full_name, 'Un colaborador')
      INTO v_employee_name
      FROM public.company_employees ce
      LEFT JOIN public.profiles p ON p.id = COALESCE(NEW.candidate_id, ce.employee_id)
      WHERE ce.id = NEW.employee_id
      LIMIT 1;

    SELECT COALESCE(leave_approval_config->>'approvalMode', 'single_step')
      INTO v_approval_mode
      FROM public.company_profiles
      WHERE id = NEW.company_id
      LIMIT 1;

    IF v_approval_mode = 'two_step' AND NEW.employee_id IS NOT NULL THEN
      SELECT d.manager_user_id
        INTO v_manager_user_id
        FROM public.company_employees e
        JOIN public.company_departments d
          ON d.company_id = e.company_id
         AND d.is_active = true
         AND (
           e.department_id = d.id
           OR (e.department IS NOT NULL AND lower(trim(e.department)) = lower(trim(d.name)))
         )
        WHERE e.id = NEW.employee_id
          AND d.manager_user_id IS NOT NULL
          AND d.manager_user_id IS DISTINCT FROM NEW.candidate_id
        LIMIT 1;
    END IF;

    IF v_manager_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, description, type, target_vacancy_id, is_read)
      VALUES (
        v_manager_user_id,
        'Solicitud de permiso pendiente de Vo.Bo.',
        COALESCE(v_employee_name, 'Un colaborador') || ' de tu área solicitó (' ||
          COALESCE(NEW.request_type, 'permiso') || ') del ' ||
          NEW.start_date::text || ' al ' || NEW.end_date::text || '.',
        'leave_requested_area_leader',
        NEW.id,
        false
      );
    ELSE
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
  END IF;
  RETURN NEW;
END;
$$;
