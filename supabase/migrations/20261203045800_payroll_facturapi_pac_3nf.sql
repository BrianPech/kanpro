-- ============================================================================
-- Migration: 20261203045800_payroll_facturapi_pac_3nf.sql
-- Description:
--   Migración estrictamente aditiva (0 pérdida de datos) y normalizada en 3NF
--   (con FKs compuestas BCNF multi-tenant) para habilitar Facturapi (API v2 /
--   CFDI 4.0 + Complemento de Nómina 1.2) como PAC productivo en KanPro:
--     1. Atributos fiscales atómicos del emisor (company_profiles) y del
--        trabajador (company_employees).
--     2. Tabla 1:1 de configuración PAC / Multi-RFC (company_pac_configs).
--     3. Tipo de nómina ('O'/'E') en company_payrolls y metadatos de timbrado,
--        idempotencia y cancelación en company_payroll_items.
--     4. Tablas hijas 1NF/3NF:
--        - payroll_item_concepts (percepciones, deducciones y otros pagos)
--        - payroll_item_incapacities (incapacidades SAT del recibo)
--        - payroll_item_cfdi_events (bitácora append-only de timbrado/webhooks)
-- ============================================================================

-- ============================================================================
-- 1. Emisor: atributos fiscales atómicos en public.company_profiles (1NF/3NF)
-- ============================================================================
ALTER TABLE public.company_profiles
  ADD COLUMN IF NOT EXISTS fiscal_regime_code text,
  ADD COLUMN IF NOT EXISTS fiscal_zip text,
  ADD COLUMN IF NOT EXISTS employer_curp text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_profiles_fiscal_regime_code_check'
  ) THEN
    ALTER TABLE public.company_profiles
      ADD CONSTRAINT company_profiles_fiscal_regime_code_check
      CHECK (fiscal_regime_code IS NULL OR fiscal_regime_code ~ '^\d{3}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_profiles_fiscal_zip_check'
  ) THEN
    ALTER TABLE public.company_profiles
      ADD CONSTRAINT company_profiles_fiscal_zip_check
      CHECK (fiscal_zip IS NULL OR fiscal_zip ~ '^\d{5}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_profiles_employer_curp_check'
  ) THEN
    ALTER TABLE public.company_profiles
      ADD CONSTRAINT company_profiles_employer_curp_check
      CHECK (employer_curp IS NULL OR char_length(trim(employer_curp)) = 18);
  END IF;
END $$;

-- Backfill seguro y no destructivo del código postal fiscal desde fiscal_address
UPDATE public.company_profiles
SET fiscal_zip = (regexp_match(fiscal_address, '\m(\d{5})\M'))[1]
WHERE fiscal_zip IS NULL
  AND fiscal_address IS NOT NULL
  AND fiscal_address ~ '\m\d{5}\M';

COMMENT ON COLUMN public.company_profiles.fiscal_regime_code IS
  'Clave de régimen fiscal SAT del emisor (3 dígitos, ej. 601, 612, 626).';
COMMENT ON COLUMN public.company_profiles.fiscal_zip IS
  'Código postal fiscal del lugar de expedición SAT (5 dígitos).';
COMMENT ON COLUMN public.company_profiles.employer_curp IS
  'CURP del patrón persona física (18 caracteres). Requerido por SAT/Facturapi solo cuando el emisor es persona física.';

-- ============================================================================
-- 2. Configuración PAC / Multi-RFC 1:1 por empresa (2NF/3NF)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.company_pac_configs (
  company_id uuid PRIMARY KEY REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'sandbox',
  environment text NOT NULL DEFAULT 'test',
  facturapi_organization_id text,
  csd_status text NOT NULL DEFAULT 'pending',
  csd_valid_until timestamptz,
  manifiesto_signed_at timestamptz,
  default_payroll_series text NOT NULL DEFAULT 'NOM',
  next_payroll_folio integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_pac_configs_provider_check
    CHECK (provider IN ('sandbox', 'facturapi')),
  CONSTRAINT company_pac_configs_environment_check
    CHECK (environment IN ('test', 'live')),
  CONSTRAINT company_pac_configs_csd_status_check
    CHECK (csd_status IN ('pending', 'uploaded', 'verified', 'expired')),
  CONSTRAINT company_pac_configs_next_folio_check
    CHECK (next_payroll_folio >= 1),
  CONSTRAINT company_pac_configs_series_check
    CHECK (char_length(trim(default_payroll_series)) BETWEEN 1 AND 25)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_pac_configs_facturapi_org_id
  ON public.company_pac_configs (facturapi_organization_id)
  WHERE facturapi_organization_id IS NOT NULL;

ALTER TABLE public.company_pac_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "company_pac_configs_select" ON public.company_pac_configs;
CREATE POLICY "company_pac_configs_select"
  ON public.company_pac_configs
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "company_pac_configs_insert" ON public.company_pac_configs;
CREATE POLICY "company_pac_configs_insert"
  ON public.company_pac_configs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "company_pac_configs_update" ON public.company_pac_configs;
CREATE POLICY "company_pac_configs_update"
  ON public.company_pac_configs
  FOR UPDATE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  )
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "company_pac_configs_delete" ON public.company_pac_configs;
CREATE POLICY "company_pac_configs_delete"
  ON public.company_pac_configs
  FOR DELETE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

COMMENT ON TABLE public.company_pac_configs IS
  'Configuración PAC / Multi-RFC (1:1 con company_profiles) para timbrado CFDI 4.0 con Facturapi. No almacena llaves secretas en texto plano.';

-- ============================================================================
-- 3. Receptor (Trabajador): atributos fiscales SAT en public.company_employees
-- ============================================================================
ALTER TABLE public.company_employees
  ADD COLUMN IF NOT EXISTS fiscal_zip text,
  ADD COLUMN IF NOT EXISTS sat_state_code text,
  ADD COLUMN IF NOT EXISTS sat_contract_type text,
  ADD COLUMN IF NOT EXISTS sat_regime_type text,
  ADD COLUMN IF NOT EXISTS sat_workday_type text,
  ADD COLUMN IF NOT EXISTS sat_risk_class text,
  ADD COLUMN IF NOT EXISTS sat_bank_code text,
  ADD COLUMN IF NOT EXISTS is_unionized boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sbc_daily numeric(12, 2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_fiscal_zip_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_fiscal_zip_check
      CHECK (fiscal_zip IS NULL OR fiscal_zip ~ '^\d{5}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sat_state_code_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sat_state_code_check
      CHECK (sat_state_code IS NULL OR sat_state_code ~ '^[A-Z]{3}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sat_contract_type_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sat_contract_type_check
      CHECK (sat_contract_type IS NULL OR sat_contract_type ~ '^\d{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sat_regime_type_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sat_regime_type_check
      CHECK (sat_regime_type IS NULL OR sat_regime_type ~ '^\d{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sat_workday_type_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sat_workday_type_check
      CHECK (sat_workday_type IS NULL OR sat_workday_type ~ '^\d{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sat_risk_class_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sat_risk_class_check
      CHECK (sat_risk_class IS NULL OR sat_risk_class IN ('1', '2', '3', '4', '5'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sat_bank_code_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sat_bank_code_check
      CHECK (sat_bank_code IS NULL OR sat_bank_code ~ '^\d{3}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_employees_sbc_daily_check'
  ) THEN
    ALTER TABLE public.company_employees
      ADD CONSTRAINT company_employees_sbc_daily_check
      CHECK (sbc_daily IS NULL OR sbc_daily >= 0);
  END IF;
END $$;

COMMENT ON COLUMN public.company_employees.fiscal_zip IS
  'Código postal del domicilio fiscal del trabajador según CSF (5 dígitos, obligatorio en CFDI 4.0).';
COMMENT ON COLUMN public.company_employees.sat_state_code IS
  'Clave SAT de entidad federativa donde presta servicios (c_Estado, 3 letras ej. CMX, ROO, JAL).';
COMMENT ON COLUMN public.company_employees.sat_contract_type IS
  'Clave SAT TipoContrato (c_TipoContrato, 2 dígitos ej. 01 Tiempo indeterminado).';
COMMENT ON COLUMN public.company_employees.sat_regime_type IS
  'Clave SAT TipoRegimen de contratación (c_TipoRegimen, 2 dígitos ej. 02 Sueldos).';
COMMENT ON COLUMN public.company_employees.sat_workday_type IS
  'Clave SAT TipoJornada (c_TipoJornada, 2 dígitos ej. 01 Diurna).';
COMMENT ON COLUMN public.company_employees.sat_risk_class IS
  'Clave SAT RiesgoPuesto IMSS (1 a 5).';
COMMENT ON COLUMN public.company_employees.sat_bank_code IS
  'Clave SAT de institución bancaria (3 dígitos, c_Banco).';
COMMENT ON COLUMN public.company_employees.sbc_daily IS
  'Salario Base de Cotización / Salario Diario Integrado (SDI) vigente del colaborador.';

-- ============================================================================
-- 4. Corrida y Recibo: tipo de nómina, trazabilidad Facturapi e idempotencia
-- ============================================================================
ALTER TABLE public.company_payrolls
  ADD COLUMN IF NOT EXISTS payroll_kind text NOT NULL DEFAULT 'O';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_payrolls_payroll_kind_check'
  ) THEN
    ALTER TABLE public.company_payrolls
      ADD CONSTRAINT company_payrolls_payroll_kind_check
      CHECK (payroll_kind IN ('O', 'E'));
  END IF;
END $$;

COMMENT ON COLUMN public.company_payrolls.payroll_kind IS
  'Tipo de nómina SAT: O (Ordinaria) o E (Extraordinaria: aguinaldo, PTU, finiquito).';

ALTER TABLE public.company_payroll_items
  ADD COLUMN IF NOT EXISTS facturapi_invoice_id text,
  ADD COLUMN IF NOT EXISTS cfdi_idempotency_key text,
  ADD COLUMN IF NOT EXISTS cfdi_series text,
  ADD COLUMN IF NOT EXISTS cfdi_folio_number integer,
  ADD COLUMN IF NOT EXISTS cfdi_cancellation_status text,
  ADD COLUMN IF NOT EXISTS cfdi_cancellation_motive text,
  ADD COLUMN IF NOT EXISTS cfdi_replacement_uuid text,
  ADD COLUMN IF NOT EXISTS cfdi_cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cfdi_error_code text,
  ADD COLUMN IF NOT EXISTS cfdi_error_message text,
  ADD COLUMN IF NOT EXISTS cfdi_log_id text;

-- Ampliar cfdi_status de forma aditiva para soportar HTTP 202 / async ('procesando')
ALTER TABLE public.company_payroll_items
  DROP CONSTRAINT IF EXISTS company_payroll_items_cfdi_status_check;

ALTER TABLE public.company_payroll_items
  ADD CONSTRAINT company_payroll_items_cfdi_status_check
  CHECK (cfdi_status IN ('pendiente', 'procesando', 'timbrado', 'error', 'cancelado'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_payroll_items_cfdi_idempotency_key_check'
  ) THEN
    ALTER TABLE public.company_payroll_items
      ADD CONSTRAINT company_payroll_items_cfdi_idempotency_key_check
      CHECK (cfdi_idempotency_key IS NULL OR char_length(cfdi_idempotency_key) <= 100);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_payroll_items_cfdi_folio_number_check'
  ) THEN
    ALTER TABLE public.company_payroll_items
      ADD CONSTRAINT company_payroll_items_cfdi_folio_number_check
      CHECK (cfdi_folio_number IS NULL OR cfdi_folio_number >= 1);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_payroll_items_cfdi_cancellation_status_check'
  ) THEN
    ALTER TABLE public.company_payroll_items
      ADD CONSTRAINT company_payroll_items_cfdi_cancellation_status_check
      CHECK (
        cfdi_cancellation_status IS NULL
        OR cfdi_cancellation_status IN ('pending', 'verifying', 'accepted', 'rejected')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'company_payroll_items_cfdi_cancellation_motive_check'
  ) THEN
    ALTER TABLE public.company_payroll_items
      ADD CONSTRAINT company_payroll_items_cfdi_cancellation_motive_check
      CHECK (
        cfdi_cancellation_motive IS NULL
        OR cfdi_cancellation_motive IN ('01', '02', '03', '04')
      );
  END IF;
END $$;

-- Superllave compuesta (id, company_id) para FKs BCNF multi-tenant en tablas hijas
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_payroll_items_id_company
  ON public.company_payroll_items (id, company_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_payroll_items_facturapi_invoice_id
  ON public.company_payroll_items (facturapi_invoice_id)
  WHERE facturapi_invoice_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_company_payroll_items_idempotency_key
  ON public.company_payroll_items (company_id, cfdi_idempotency_key)
  WHERE cfdi_idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_company_payroll_items_cfdi_status
  ON public.company_payroll_items (company_id, cfdi_status);

-- ============================================================================
-- 5. Tabla hija 1NF/3NF: Conceptos fiscales del recibo (Percepciones,
--    Deducciones y Otros Pagos — evita columnas repetitivas y JSONB)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_item_concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_item_id uuid NOT NULL,
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  category text NOT NULL,
  sat_type_code text NOT NULL,
  internal_key text NOT NULL,
  description text NOT NULL,
  taxable_amount numeric(12, 2) NOT NULL DEFAULT 0,
  exempt_amount numeric(12, 2) NOT NULL DEFAULT 0,
  amount numeric(12, 2) NOT NULL DEFAULT 0,
  subsidy_caused numeric(12, 2),
  overtime_days integer,
  overtime_type_code text,
  overtime_hours integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_payroll_item_concepts_item_tenant
    FOREIGN KEY (payroll_item_id, company_id)
    REFERENCES public.company_payroll_items (id, company_id)
    ON DELETE CASCADE,
  CONSTRAINT payroll_item_concepts_category_check
    CHECK (category IN ('percepcion', 'deduccion', 'otro_pago')),
  CONSTRAINT payroll_item_concepts_sat_type_code_check
    CHECK (sat_type_code ~ '^\d{3}$'),
  CONSTRAINT payroll_item_concepts_amounts_check
    CHECK (
      taxable_amount >= 0
      AND exempt_amount >= 0
      AND amount >= 0
      AND (subsidy_caused IS NULL OR subsidy_caused >= 0)
    ),
  CONSTRAINT payroll_item_concepts_overtime_type_check
    CHECK (overtime_type_code IS NULL OR overtime_type_code IN ('01', '02', '03')),
  CONSTRAINT payroll_item_concepts_overtime_values_check
    CHECK (
      (overtime_days IS NULL OR overtime_days >= 0)
      AND (overtime_hours IS NULL OR overtime_hours >= 0)
    ),
  CONSTRAINT payroll_item_concepts_subsidy_required_check
    CHECK (
      NOT (category = 'otro_pago' AND sat_type_code = '002')
      OR subsidy_caused IS NOT NULL
    )
);

CREATE INDEX IF NOT EXISTS idx_payroll_item_concepts_item_id
  ON public.payroll_item_concepts (payroll_item_id);

CREATE INDEX IF NOT EXISTS idx_payroll_item_concepts_company_id
  ON public.payroll_item_concepts (company_id);

CREATE INDEX IF NOT EXISTS idx_payroll_item_concepts_item_category
  ON public.payroll_item_concepts (payroll_item_id, category);

ALTER TABLE public.payroll_item_concepts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payroll_item_concepts_select" ON public.payroll_item_concepts;
CREATE POLICY "payroll_item_concepts_select"
  ON public.payroll_item_concepts
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
    OR EXISTS (
      SELECT 1
      FROM public.company_payroll_items cpi
      JOIN public.company_employees ce ON ce.id = cpi.employee_id
      WHERE cpi.id = payroll_item_concepts.payroll_item_id
        AND cpi.company_id = payroll_item_concepts.company_id
        AND ce.employee_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "payroll_item_concepts_insert" ON public.payroll_item_concepts;
CREATE POLICY "payroll_item_concepts_insert"
  ON public.payroll_item_concepts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "payroll_item_concepts_update" ON public.payroll_item_concepts;
CREATE POLICY "payroll_item_concepts_update"
  ON public.payroll_item_concepts
  FOR UPDATE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  )
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "payroll_item_concepts_delete" ON public.payroll_item_concepts;
CREATE POLICY "payroll_item_concepts_delete"
  ON public.payroll_item_concepts
  FOR DELETE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

COMMENT ON TABLE public.payroll_item_concepts IS
  'Desglose normalizado (1NF/3NF) de percepciones (gravado/exento), deducciones y otros pagos (ej. Subsidio al Empleo 002) por recibo de nómina.';

-- ============================================================================
-- 6. Tabla hija 1NF/3NF: Incapacidades SAT del recibo
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_item_incapacities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_item_id uuid NOT NULL,
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  sat_incapacity_type_code text NOT NULL,
  days integer NOT NULL,
  monetary_amount numeric(12, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_payroll_item_incapacities_item_tenant
    FOREIGN KEY (payroll_item_id, company_id)
    REFERENCES public.company_payroll_items (id, company_id)
    ON DELETE CASCADE,
  CONSTRAINT payroll_item_incapacities_type_check
    CHECK (sat_incapacity_type_code IN ('01', '02', '03', '04')),
  CONSTRAINT payroll_item_incapacities_days_check
    CHECK (days >= 1),
  CONSTRAINT payroll_item_incapacities_amount_check
    CHECK (monetary_amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_payroll_item_incapacities_item_id
  ON public.payroll_item_incapacities (payroll_item_id);

CREATE INDEX IF NOT EXISTS idx_payroll_item_incapacities_company_id
  ON public.payroll_item_incapacities (company_id);

ALTER TABLE public.payroll_item_incapacities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payroll_item_incapacities_select" ON public.payroll_item_incapacities;
CREATE POLICY "payroll_item_incapacities_select"
  ON public.payroll_item_incapacities
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
    OR EXISTS (
      SELECT 1
      FROM public.company_payroll_items cpi
      JOIN public.company_employees ce ON ce.id = cpi.employee_id
      WHERE cpi.id = payroll_item_incapacities.payroll_item_id
        AND cpi.company_id = payroll_item_incapacities.company_id
        AND ce.employee_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "payroll_item_incapacities_insert" ON public.payroll_item_incapacities;
CREATE POLICY "payroll_item_incapacities_insert"
  ON public.payroll_item_incapacities
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "payroll_item_incapacities_update" ON public.payroll_item_incapacities;
CREATE POLICY "payroll_item_incapacities_update"
  ON public.payroll_item_incapacities
  FOR UPDATE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  )
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "payroll_item_incapacities_delete" ON public.payroll_item_incapacities;
CREATE POLICY "payroll_item_incapacities_delete"
  ON public.payroll_item_incapacities
  FOR DELETE
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

COMMENT ON TABLE public.payroll_item_incapacities IS
  'Incapacidades SAT (c_TipoIncapacidad 01-04) reportadas en el Complemento de Nómina 1.2 por recibo.';

-- ============================================================================
-- 7. Tabla hija append-only: Eventos de timbrado, reintentos y webhooks PAC
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_item_cfdi_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_item_id uuid NOT NULL,
  company_id uuid NOT NULL REFERENCES public.company_profiles(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'facturapi',
  event_type text NOT NULL,
  facturapi_event_id text,
  facturapi_invoice_id text,
  http_status integer,
  facturapi_log_id text,
  error_code text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_payroll_item_cfdi_events_item_tenant
    FOREIGN KEY (payroll_item_id, company_id)
    REFERENCES public.company_payroll_items (id, company_id)
    ON DELETE CASCADE,
  CONSTRAINT payroll_item_cfdi_events_provider_check
    CHECK (provider IN ('sandbox', 'facturapi')),
  CONSTRAINT payroll_item_cfdi_events_type_check
    CHECK (
      event_type IN (
        'stamp_requested',
        'stamp_pending_202',
        'stamp_succeeded',
        'stamp_failed',
        'cancel_requested',
        'cancel_succeeded',
        'cancel_failed',
        'webhook_status_updated'
      )
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payroll_item_cfdi_events_facturapi_event_id
  ON public.payroll_item_cfdi_events (facturapi_event_id)
  WHERE facturapi_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payroll_item_cfdi_events_item_id
  ON public.payroll_item_cfdi_events (payroll_item_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payroll_item_cfdi_events_company_id
  ON public.payroll_item_cfdi_events (company_id, created_at DESC);

ALTER TABLE public.payroll_item_cfdi_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payroll_item_cfdi_events_select" ON public.payroll_item_cfdi_events;
CREATE POLICY "payroll_item_cfdi_events_select"
  ON public.payroll_item_cfdi_events
  FOR SELECT
  TO authenticated
  USING (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

DROP POLICY IF EXISTS "payroll_item_cfdi_events_insert" ON public.payroll_item_cfdi_events;
CREATE POLICY "payroll_item_cfdi_events_insert"
  ON public.payroll_item_cfdi_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id = (SELECT auth.uid())
    OR public.user_has_company_access(company_id, ARRAY['owner', 'admin'])
  );

-- Bitácora append-only: UPDATE y DELETE denegados explícitamente para authenticated
DROP POLICY IF EXISTS "payroll_item_cfdi_events_update_denied" ON public.payroll_item_cfdi_events;
CREATE POLICY "payroll_item_cfdi_events_update_denied"
  ON public.payroll_item_cfdi_events
  FOR UPDATE
  TO authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "payroll_item_cfdi_events_delete_denied" ON public.payroll_item_cfdi_events;
CREATE POLICY "payroll_item_cfdi_events_delete_denied"
  ON public.payroll_item_cfdi_events
  FOR DELETE
  TO authenticated
  USING (false);

COMMENT ON TABLE public.payroll_item_cfdi_events IS
  'Historial append-only de intentos de timbrado, recuperaciones 202, cancelaciones y webhooks de Facturapi (deduplicado por facturapi_event_id).';
