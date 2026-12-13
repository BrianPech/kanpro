-- =============================================================================
-- Migration: 20261211021500_candidate_nearby_companies_map_rpc.sql
-- Description: Exposes sanitized hiring-company branch coordinates to
--              authenticated candidates for the nearby jobs map without
--              weakening company_branches RLS (never exposes radius_meters,
--              phone, source_hash, or companies without active vacancies).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_hiring_companies_map_pins()
RETURNS TABLE (
  company_id uuid,
  branch_name text,
  address text,
  lat double precision,
  lng double precision,
  is_headquarters boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT ON (cb.company_id)
    cb.company_id,
    cb.name AS branch_name,
    cb.address,
    cb.lat::double precision AS lat,
    cb.lng::double precision AS lng,
    cb.is_headquarters
  FROM public.company_branches cb
  WHERE cb.lat IS NOT NULL
    AND cb.lng IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.vacancies v
      WHERE v.company_id = cb.company_id
        AND (
          v.is_active = true
          OR v.status IN ('Activa', 'activa', 'published')
        )
    )
  ORDER BY cb.company_id, cb.is_headquarters DESC, cb.updated_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_hiring_companies_map_pins() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_hiring_companies_map_pins() TO authenticated;
