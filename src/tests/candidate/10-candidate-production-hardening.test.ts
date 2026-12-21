import { describe, test, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CandidateApplicationsService } from "@/modules/candidate/services/candidate-applications";
import { CandidateContractsService } from "@/modules/candidate/services/candidate-contracts";
import { CandidateLeavesService } from "@/modules/candidate/services/candidate-leaves";
import { CompanyAttendanceService } from "@/modules/company/services/company-attendance";
import { buildContractPdfBytes } from "@/modules/candidate/utils/contract-pdf-exporter";

describe("Candidate Module Production Hardening (P0/P1 Regressions)", () => {
  test("applyToVacancy rechaza vacantes inactivas (is_active = false)", async () => {
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "candidate_profiles") {
          return {
            select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "cand-1" }, error: null }) }) }),
          };
        }
        if (table === "vacancies") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: "vac-closed", title: "Cerrada", is_active: false, company_id: "comp-1" },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {};
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      CandidateApplicationsService.applyToVacancy(supabase, "cand-1", "vac-closed")
    ).rejects.toThrow("ya no está activa");
  });

  test("signContract rechaza contratos con estado cancelado", async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: {
                id: "ctr-1",
                folio: "KAN-CTR-2026-001",
                company_id: "comp-1",
                candidate_id: "cand-1",
                employee_id: "emp-1",
                job_title: "Recepcionista",
                employee_signed: false,
                status: "cancelado",
              },
              error: null,
            }),
          }),
        }),
      })),
    } as unknown as SupabaseClient<Database>;

    await expect(
      CandidateContractsService.signContract(supabase, "cand-1", {
        contractId: "ctr-1",
        signatureData: "data:image/png;base64,abc",
      })
    ).rejects.toThrow("cancelado");
  });

  test("buildContractPdfBytes genera un PDF válido con folio y partes", () => {
    const bytes = buildContractPdfBytes({
      folio: "KAN-CTR-2026-777",
      companyName: "Hotel Cenote",
      companyLegalName: "Hotelera Cenote S.A. de C.V.",
      companyRfc: "HCE240101AB1",
      companyAddress: "Cancún, Q. Roo",
      companyLegalRep: "Lic. Valeria Mendoza",
      employeeName: "Sofía Hernández",
      employeeCurp: "HERS960514MDFNRR09",
      jobTitle: "Recepcionista",
      department: "Operaciones",
      salary: 10500,
      paymentFrequency: "quincenal",
      startDate: "2026-01-15",
      endDate: null,
      templateType: "indeterminado",
      status: "vigente",
      companySigned: true,
      employeeSigned: true,
      notes: "SHA256:abc123",
    });

    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("KAN-CTR-2026-777");
    expect(text).toContain("HERS960514MDFNRR09");
  });

  test("submitLeaveRequest rechaza solicitudes si el usuario no es empleado activo de la empresa", async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
                order: () => ({ limit: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
              }),
            }),
          }),
        }),
      })),
    } as unknown as SupabaseClient<Database>;

    await expect(
      CandidateLeavesService.submitLeaveRequest(supabase, "user-terminated", {
        companyId: "comp-1",
        employeeId: "emp-1",
        requestType: "vacaciones",
        startDate: "2026-12-22",
        endDate: "2026-12-23",
        reason: "Descanso",
      })
    ).rejects.toThrow("relación laboral activa");
  });

  test("recordMobileCheckIn rechaza token QR inválido y exige GPS cuando la sucursal tiene geocerca", async () => {
    const makeSupabase = (branch: { lat: number; lng: number; radius_meters: number; qr_token: string }) =>
      ({
        from: vi.fn((table: string) => {
          if (table === "company_employees") {
            return {
              select: () => ({
                eq: () => ({
                  single: async () => ({
                    data: {
                      id: "emp-1",
                      company_id: "comp-1",
                      full_name: "Ana",
                      job_title: "Staff",
                      department: "Ops",
                      work_schedule: "08:00 - 17:00",
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "company_branches") {
            return {
              select: () => ({
                eq: async () => ({ data: [branch], error: null }),
              }),
            };
          }
          return {};
        }),
      }) as unknown as SupabaseClient<Database>;

    const branch = { lat: 21.1619, lng: -86.8515, radius_meters: 150, qr_token: "REAL-TOKEN-99" };

    // 1. Token QR inválido
    const svc1 = new CompanyAttendanceService(makeSupabase(branch));
    await expect(
      svc1.recordMobileCheckIn("comp-1", {
        employeeId: "emp-1",
        actionType: "auto",
        method: "qr",
        qrToken: "FAKE-TOKEN",
        coordinates: { lat: 21.1619, lng: -86.8515 },
      })
    ).rejects.toThrow("Código QR inválido");

    // 2. Token válido pero sin GPS cuando hay geocerca en sucursal
    const svc2 = new CompanyAttendanceService(makeSupabase(branch));
    await expect(
      svc2.recordMobileCheckIn("comp-1", {
        employeeId: "emp-1",
        actionType: "auto",
        method: "qr",
        qrToken: "REAL-TOKEN-99",
      })
    ).rejects.toThrow("permiso de ubicación (GPS)");
  });
});
