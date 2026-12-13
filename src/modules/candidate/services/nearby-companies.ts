import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cleanCityName,
  GEO_CONFIG,
  getCoordsForZone,
  haversineDistanceKm,
  type GeoCoordinate,
} from "@/config/geo";
import type { Database } from "@/types/supabase";

export interface NearbyCompanyVacancy {
  id: string;
  title: string;
  formattedSalary: string;
  employmentType: string;
  modality: string;
  location: string;
  zone: string;
  category: string;
  createdAt: string;
}

export interface NearbyCompanyPin {
  companyId: string;
  companyName: string;
  logoUrl: string | null;
  industry: string | null;
  isVerified: boolean;
  address: string;
  lat: number;
  lng: number;
  isApproximateCoords: boolean;
  vacancies: NearbyCompanyVacancy[];
}

export interface NearbyCompanyPinWithDistance extends NearbyCompanyPin {
  distanceKm: number;
}

export interface RawMapVacancyRow {
  id: string;
  title: string;
  location: string | null;
  zone: string | null;
  modality: string | null;
  employment_type: string | null;
  salary_min: number | null;
  salary_max: number | null;
  category: string | null;
  company_id: string;
  created_at: string;
  company?:
    | {
        id: string;
        company_name: string | null;
        logo_url: string | null;
        industry: string | null;
        verification_status: string | null;
      }
    | Array<{
        id: string;
        company_name: string | null;
        logo_url: string | null;
        industry: string | null;
        verification_status: string | null;
      }>
    | null;
}

export interface CompanyBranchPinRow {
  company_id: string;
  branch_name: string | null;
  address: string | null;
  lat: number;
  lng: number;
  is_headquarters?: boolean;
}

export interface CandidateMapInitialData {
  companies: NearbyCompanyPin[];
  fallbackCenter: GeoCoordinate;
  fallbackLabel: string;
}

const DEFAULT_FALLBACK_CENTER: GeoCoordinate = GEO_CONFIG["Mérida"].coords;
const DEFAULT_FALLBACK_LABEL = "Mérida, Yucatán";

function formatVacancySalary(
  salaryMin: number | null,
  salaryMax: number | null
): string {
  const min = Number(salaryMin);
  const max = Number(salaryMax);
  if (min > 0 && max > 0) {
    return `$${min.toLocaleString("es-MX")} - $${max.toLocaleString("es-MX")} MXN`;
  }
  if (min > 0) {
    return `Desde $${min.toLocaleString("es-MX")} MXN`;
  }
  if (max > 0) {
    return `Hasta $${max.toLocaleString("es-MX")} MXN`;
  }
  return "Sueldo a convenir";
}

function resolveFallbackCoords(
  location: string | null,
  zone: string | null
): GeoCoordinate | null {
  const city = location ? cleanCityName(location) : "";
  return (
    (city && zone ? getCoordsForZone(`${city} - ${zone}`) : null) ||
    getCoordsForZone(zone) ||
    getCoordsForZone(location) ||
    (city ? getCoordsForZone(city) : null)
  );
}

/**
 * Groups active vacancies by company and attaches precise branch coordinates
 * when available, falling back to zone/city coordinates from GEO_CONFIG.
 */
export function groupVacanciesByCompany(
  vacancies: RawMapVacancyRow[],
  branchPins: CompanyBranchPinRow[]
): NearbyCompanyPin[] {
  const branchByCompany = new Map<string, CompanyBranchPinRow>();
  for (const pin of branchPins) {
    if (
      typeof pin.lat === "number" &&
      typeof pin.lng === "number" &&
      Number.isFinite(pin.lat) &&
      Number.isFinite(pin.lng)
    ) {
      branchByCompany.set(pin.company_id, pin);
    }
  }

  const grouped = new Map<string, NearbyCompanyPin>();

  for (const vac of vacancies) {
    const companyInfo = Array.isArray(vac.company)
      ? vac.company[0]
      : vac.company;
    const vacancyItem: NearbyCompanyVacancy = {
      id: vac.id,
      title: vac.title || "Vacante disponible",
      formattedSalary: formatVacancySalary(vac.salary_min, vac.salary_max),
      employmentType: vac.employment_type || "Tiempo completo",
      modality: vac.modality || "Presencial",
      location: vac.location || "Ubicación por confirmar",
      zone: vac.zone || "",
      category: vac.category || "General",
      createdAt: vac.created_at,
    };

    const existing = grouped.get(vac.company_id);
    if (existing) {
      existing.vacancies.push(vacancyItem);
      continue;
    }

    const exactPin = branchByCompany.get(vac.company_id);
    const fallbackCoords = exactPin
      ? null
      : resolveFallbackCoords(vac.location, vac.zone);

    if (!exactPin && !fallbackCoords) {
      continue;
    }

    const lat = exactPin ? exactPin.lat : fallbackCoords!.lat;
    const lng = exactPin ? exactPin.lng : fallbackCoords!.lng;
    const address =
      exactPin?.address?.trim() ||
      [vac.zone, vac.location].filter(Boolean).join(", ") ||
      "Ubicación aproximada";

    grouped.set(vac.company_id, {
      companyId: vac.company_id,
      companyName: companyInfo?.company_name?.trim() || "Empresa",
      logoUrl: companyInfo?.logo_url || null,
      industry: companyInfo?.industry || null,
      isVerified: companyInfo?.verification_status === "approved",
      address,
      lat,
      lng,
      isApproximateCoords: !exactPin,
      vacancies: [vacancyItem],
    });
  }

  return Array.from(grouped.values());
}

/**
 * Filters company pins to those within `radiusKm` of the candidate's coordinates,
 * returning them sorted from closest to farthest.
 */
export function filterCompaniesWithinRadius(
  companies: NearbyCompanyPin[],
  userLat: number,
  userLng: number,
  radiusKm: number
): NearbyCompanyPinWithDistance[] {
  if (
    !Number.isFinite(userLat) ||
    !Number.isFinite(userLng) ||
    !Number.isFinite(radiusKm) ||
    radiusKm <= 0
  ) {
    return [];
  }

  return companies
    .map((company) => ({
      ...company,
      distanceKm: haversineDistanceKm(
        userLat,
        userLng,
        company.lat,
        company.lng
      ),
    }))
    .filter((company) => company.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

interface DynamicRpcClient {
  rpc: (
    fn: string
  ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

/**
 * Loads active vacancies grouped by hiring company along with exact branch
 * coordinates (via sanitized SECURITY DEFINER RPC) and candidate fallback center.
 */
export async function getHiringCompaniesForMap(
  supabase: SupabaseClient<Database>
): Promise<CandidateMapInitialData> {
  const [userResult, vacanciesResult, pinsResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("vacancies")
      .select(
        `
        id,
        title,
        location,
        zone,
        modality,
        employment_type,
        salary_min,
        salary_max,
        category,
        company_id,
        created_at,
        company:company_directory (
          id,
          company_name,
          logo_url,
          industry,
          verification_status
        )
      `
      )
      .or(
        "status.eq.Activa,status.eq.activa,status.eq.published,is_active.eq.true"
      )
      .order("created_at", { ascending: false })
      .limit(300),
    // shortcut: RPC is defined in new migration not yet reflected in generated supabase.ts types; remove cast after regenerating types
    Promise.resolve(
      (supabase as unknown as DynamicRpcClient).rpc(
        "get_hiring_companies_map_pins"
      )
    ).catch(() => ({ data: null, error: null })),
  ]);

  let fallbackCenter = DEFAULT_FALLBACK_CENTER;
  let fallbackLabel = DEFAULT_FALLBACK_LABEL;

  const user = userResult.data.user;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("location")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.location) {
      const profileCoords = getCoordsForZone(profile.location);
      if (profileCoords) {
        fallbackCenter = profileCoords;
        fallbackLabel = profile.location;
      }
    }
  }

  if (vacanciesResult.error) {
    console.error(
      "[getHiringCompaniesForMap] Error fetching active vacancies:",
      vacanciesResult.error.message
    );
    return { companies: [], fallbackCenter, fallbackLabel };
  }

  const rawVacancies = (vacanciesResult.data ?? []) as unknown as RawMapVacancyRow[];
  const branchPins =
    !pinsResult.error && Array.isArray(pinsResult.data)
      ? (pinsResult.data as CompanyBranchPinRow[])
      : [];

  return {
    companies: groupVacanciesByCompany(rawVacancies, branchPins),
    fallbackCenter,
    fallbackLabel,
  };
}
