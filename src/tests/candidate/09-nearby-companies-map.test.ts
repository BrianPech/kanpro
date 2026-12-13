import { describe, expect, it } from "vitest";
import { nearbyMapFilterSchema } from "@/modules/candidate/schemas/nearby-companies.schema";
import {
  filterCompaniesWithinRadius,
  groupVacanciesByCompany,
  type CompanyBranchPinRow,
  type RawMapVacancyRow,
} from "@/modules/candidate/services/nearby-companies";

describe("nearby-companies map service", () => {
  const sampleVacancies: RawMapVacancyRow[] = [
    {
      id: "vac-1",
      title: "Recepcionista bilingüe",
      location: "Mérida, Yucatán",
      zone: "Altabrisa",
      modality: "Presencial",
      employment_type: "Tiempo completo",
      salary_min: 12000,
      salary_max: 15000,
      category: "Hotelería",
      company_id: "comp-1",
      created_at: "2026-12-10T12:00:00Z",
      company: {
        id: "comp-1",
        company_name: "Hotel Maya",
        logo_url: null,
        industry: "Hospitalidad",
        verification_status: "approved",
      },
    },
    {
      id: "vac-2",
      title: "Auxiliar contable",
      location: "Mérida, Yucatán",
      zone: "Altabrisa",
      modality: "Presencial",
      employment_type: "Tiempo completo",
      salary_min: 14000,
      salary_max: null,
      category: "Administración",
      company_id: "comp-1",
      created_at: "2026-12-10T14:00:00Z",
      company: {
        id: "comp-1",
        company_name: "Hotel Maya",
        logo_url: null,
        industry: "Hospitalidad",
        verification_status: "approved",
      },
    },
    {
      id: "vac-3",
      title: "Cajero",
      location: "Playa del Carmen",
      zone: "Centro",
      modality: "Presencial",
      employment_type: "Medio tiempo",
      salary_min: null,
      salary_max: null,
      category: "Comercio",
      company_id: "comp-2",
      created_at: "2026-12-09T10:00:00Z",
      company: {
        id: "comp-2",
        company_name: "Tienda Caribe",
        logo_url: null,
        industry: "Retail",
        verification_status: "pending",
      },
    },
    {
      id: "vac-4",
      title: "Soporte remoto sin zona",
      location: "Remoto",
      zone: "",
      modality: "Remoto",
      employment_type: "Tiempo completo",
      salary_min: 18000,
      salary_max: 22000,
      category: "Tecnología",
      company_id: "comp-3",
      created_at: "2026-12-08T10:00:00Z",
      company: {
        id: "comp-3",
        company_name: "Remoto Inc",
        logo_url: null,
        industry: "Tech",
        verification_status: "approved",
      },
    },
  ];

  const branchPins: CompanyBranchPinRow[] = [
    {
      company_id: "comp-1",
      branch_name: "Sucursal Altabrisa",
      address: "Calle 20 #100, Altabrisa, Mérida",
      lat: 21.017,
      lng: -89.589,
      is_headquarters: true,
    },
  ];

  it("groups multiple vacancies by company and prefers exact branch coordinates over zone fallback", () => {
    const pins = groupVacanciesByCompany(sampleVacancies, branchPins);

    expect(pins).toHaveLength(2);

    const hotel = pins.find((p) => p.companyId === "comp-1");
    expect(hotel).toBeDefined();
    expect(hotel?.vacancies).toHaveLength(2);
    expect(hotel?.isApproximateCoords).toBe(false);
    expect(hotel?.lat).toBe(21.017);
    expect(hotel?.lng).toBe(-89.589);
    expect(hotel?.isVerified).toBe(true);

    const tienda = pins.find((p) => p.companyId === "comp-2");
    expect(tienda).toBeDefined();
    expect(tienda?.vacancies).toHaveLength(1);
    expect(tienda?.isApproximateCoords).toBe(true);
    expect(tienda?.isVerified).toBe(false);
  });

  it("filters companies strictly within the selected km radius and sorts by distance", () => {
    const pins = groupVacanciesByCompany(sampleVacancies, branchPins);

    // User located in Centro Mérida (~6.6 km from Altabrisa, ~260 km from Playa del Carmen)
    const within10Km = filterCompaniesWithinRadius(pins, 20.9676, -89.6241, 10);
    expect(within10Km).toHaveLength(1);
    expect(within10Km[0].companyId).toBe("comp-1");
    expect(within10Km[0].distanceKm).toBeGreaterThan(0);
    expect(within10Km[0].distanceKm).toBeLessThanOrEqual(10);

    // Tighter radius of 2 km excludes Altabrisa
    const within2Km = filterCompaniesWithinRadius(pins, 20.9676, -89.6241, 2);
    expect(within2Km).toHaveLength(0);

    // Non-positive radius returns empty
    expect(filterCompaniesWithinRadius(pins, 20.9676, -89.6241, 0)).toEqual([]);
  });

  it("validates radius filter bounds via Zod schema", () => {
    expect(nearbyMapFilterSchema.safeParse({ radiusKm: 10 }).success).toBe(true);
    expect(nearbyMapFilterSchema.safeParse({ radiusKm: 0 }).success).toBe(false);
    expect(nearbyMapFilterSchema.safeParse({ radiusKm: 150 }).success).toBe(false);
  });
});
