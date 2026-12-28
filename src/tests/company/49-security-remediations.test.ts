import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { buildDossierPrintableHtml } from "@/modules/company/utils/dossier-exporter";
import { sanitizeSafeImageUrl } from "@/modules/company/utils/payroll-receipt-exporter";
import {
  buildSafeCsvContent,
  escapeCsvCell,
} from "@/modules/company/utils/csv-sanitizer";
import { sanitizeActionError } from "@/modules/company/actions/_shared/action-guard";
import { CompanyEmployeeService } from "@/modules/company/services/company-service";
import { uploadEmployeeDossierDocument } from "@/modules/company/services/company-dossier";
import type { EmployeeDossier } from "@/modules/company/types/employee-dossier";

describe("Security Remediations (SEC-01 a SEC-06)", () => {
  it("SEC-01: buildDossierPrintableHtml escapa etiquetas HTML/XSS en todos los campos del expediente", () => {
    const xssPayload = '<img src=x onerror="alert(1)"><script>evil()</script>';
    const dossier: EmployeeDossier = {
      id: "emp-1",
      candidateId: "cand-1",
      fullName: xssPayload,
      email: "user@test.com",
      phone: "9991112233",
      avatarUrl: null,
      rfc: "XAXX010101000",
      curp: "XXXX010101HXXXXX01",
      nss: "12345678901",
      birthDate: "1990-01-01",
      nationality: "Mexicana",
      address: `Calle 1 ${xssPayload}`,
      emergencyContact: { name: "N/A", phone: "N/A", relationship: "N/A" },
      jobTitle: `Gerente ${xssPayload}`,
      department: "Operaciones",
      branchName: `Sucursal ${xssPayload}`,
      contractType: "indeterminado",
      contractTypeLabel: "Tiempo Indeterminado",
      contractStartDate: "2025-01-01",
      hireDate: "2025-01-01",
      yearsOfServiceFormatted: "1 año",
      paymentFrequency: "quincenal",
      baseSalaryMonthly: 15000,
      dailyIntegratedSalary: 524.65,
      workSchedule: "Lunes a Viernes",
      status: "activo",
      documents: [
        {
          id: "doc-1",
          docType: "ine",
          title: `INE ${xssPayload}`,
          fileName: `ine_${xssPayload}.pdf`,
          fileUrl: "#",
          fileSizeBytes: 1000,
          uploadedAt: "2025-01-01",
          status: "validado",
        },
      ],
      positionHistory: [],
      performanceReviews: [],
      vacationBalance: {
        hireDate: "2025-01-01",
        yearsOfService: 1,
        totalDaysAccruedLFT: 12,
        daysTaken: 0,
        daysPendingApproval: 0,
        daysAvailable: 12,
        nextPeriodDate: "2027-01-01",
      },
      vacationRequests: [],
      attendanceSummary: {
        punctualityRate: 100,
        totalDaysPresent: 20,
        totalLateArrivals: 0,
        totalAbsences: 0,
        totalOvertimeHours: 0,
      },
    };

    const html = buildDossierPrintableHtml(dossier);
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>evil()</script>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("SEC-02: CompanyEmployeeService bloquea fallback sobre applications de otra empresa (IDOR)", async () => {
    const appUpdateSpy = vi.fn();
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === "company_employees") {
          return {
            update: () => ({
              eq: () => ({
                eq: () => ({
                  select: () => ({
                    maybeSingle: async () => ({ data: null, error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        // applications: select ownership retorna null (pertenece a Empresa B)
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
          update: appUpdateSpy,
        };
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      CompanyEmployeeService.terminateEmployee(mockSupabase, "comp-a", {
        employeeId: "app-of-comp-b",
        reason: "renuncia_voluntaria",
      })
    ).rejects.toThrow(/no pertenece a la empresa activa/i);

    await expect(
      CompanyEmployeeService.reactivateEmployee(mockSupabase, "comp-a", "app-of-comp-b")
    ).rejects.toThrow(/no pertenece a la empresa activa/i);

    expect(appUpdateSpy).not.toHaveBeenCalled();
  });

  it("SEC-03: escapeCsvCell y buildSafeCsvContent neutralizan CSV Formula Injection", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Juan, "El Pro"')).toBe('"Juan, ""El Pro"""');

    const csv = buildSafeCsvContent(["Nombre", "Nota"], [["=HYPERLINK(\"http://evil\")", "Normal"]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("\"'=HYPERLINK(\"\"http://evil\"\")\"");
  });

  it("SEC-04: sanitizeActionError filtra errores internos de Postgres y conserva mensajes de negocio", () => {
    const pgErr = new Error('new row violates row-level security policy for table "company_employees"');
    expect(
      sanitizeActionError(pgErr, "No se pudo guardar.", { action: "test_pg" })
    ).toBe("No se pudo guardar.");

    const bizErr = new Error("El colaborador no pertenece a la empresa activa.");
    expect(
      sanitizeActionError(bizErr, "No se pudo guardar.", { action: "test_biz" })
    ).toBe("El colaborador no pertenece a la empresa activa.");
  });

  it("SEC-05: uploadEmployeeDossierDocument rechaza employeeId malicioso antes de construir .or()", async () => {
    const fromSpy = vi.fn();
    const mockSupabase = { from: fromSpy } as unknown as SupabaseClient<Database>;
    const file = new File(["pdf"], "doc.pdf", { type: "application/pdf" });

    await expect(
      uploadEmployeeDossierDocument(
        mockSupabase,
        "11111111-1111-4111-8111-111111111111",
        {
          employeeId: "1,id.neq.00000000-0000-0000-0000-000000000000",
          docType: "ine_identificacion",
          title: "INE",
          fileSize: 100,
          fileType: "application/pdf",
        },
        file
      )
    ).rejects.toThrow(/Identificador de colaborador inválido/i);

    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("SEC-06: sanitizeSafeImageUrl solo permite http(s) y rutas relativas seguras", () => {
    expect(sanitizeSafeImageUrl("https://cdn.kanpro.mx/logo.png")).toBe("https://cdn.kanpro.mx/logo.png");
    expect(sanitizeSafeImageUrl("/images/logo.png")).toBe("/images/logo.png");
    expect(sanitizeSafeImageUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeSafeImageUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBeNull();
    expect(sanitizeSafeImageUrl("//evil.com/logo.png")).toBeNull();
  });
});
