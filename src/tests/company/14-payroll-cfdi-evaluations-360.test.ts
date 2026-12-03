import { describe, it, expect, vi } from "vitest";
import { buildCfdiPayrollXml } from "@/modules/company/utils/sat-cfdi-payroll-generator";
import {
  PacStampingService,
  type IPacProvider,
} from "@/modules/company/services/pac-stamping-service";
import { CompanyPayrollService } from "@/modules/company/services/company-payroll";
import {
  calculateNineBoxQuadrant,
  NINE_BOX_QUADRANTS,
  type NineBoxQuadrantType,
} from "@/modules/company/types/evaluations";
import { CompanyEvaluationsService } from "@/modules/company/services/company-evaluations";

describe("Fase 4 (P3) - Timbrado Fiscal SAT CFDI 4.0 y Matriz 9-Box 360", () => {
  describe("1. Generador de XML CFDI 4.0 con Complemento de Nómina 1.2", () => {
    it("debe generar un XML CFDI 4.0 válido con desglose de percepciones y deducciones", () => {
      const xml = buildCfdiPayrollXml({
        folio: "REC-001",
        serie: "NOM",
        fechaEmision: "2026-10-27T12:00:00",
        fechaPago: "2026-10-31",
        fechaInicioPeriodo: "2026-10-16",
        fechaFinPeriodo: "2026-10-31",
        emisor: {
          rfc: "KAN180101XYZ",
          nombre: "K'ANPRO SERVICES S.A. DE C.V.",
          regimenFiscal: "601",
          lugarExpedicion: "77500",
        },
        receptor: {
          rfc: "GABM850412XYZ",
          curp: "GABM850412HDFR09",
          nombre: "GABRIEL MONTEJO DZIB",
          codigoPostal: "77500",
          regimenFiscal: "605",
          numEmpleado: "EMP001",
          departamento: "Operaciones",
          puesto: "Coordinador de Logística",
          nss: "12345678901",
          clabe: "012180015678901234",
        },
        conceptos: {
          diasTrabajados: 15,
          sueldoBasePeriodo: 12500,
          horasExtras: 4,
          importeHorasExtras: 600,
          bonoPuntualidad: 500,
          bonoAsistencia: 500,
          bonoDesempeno: 1000,
          descuentoFaltas: 0,
          descuentoRetardos: 100,
          retencionImss: 450,
          retencionIsr: 1850,
          totalPercepciones: 15100,
          totalDeducciones: 2400,
          netoAPagar: 12700,
        },
      });

      expect(xml).toContain('Version="4.0"');
      expect(xml).toContain('TipoDeComprobante="N"');
      expect(xml).toContain('Moneda="MXN"');
      expect(xml).toContain('xmlns:nom12="http://www.sat.gob.mx/nomina12"');
      expect(xml).toContain('Rfc="KAN180101XYZ"');
      expect(xml).toContain('Rfc="GABM850412XYZ"');
      expect(xml).toContain('SubTotal="15100.00"');
      expect(xml).toContain('Descuento="2400.00"');
      expect(xml).toContain('Total="12700.00"');
      expect(xml).toContain('CuentaBancaria="012180015678901234"');
      expect(xml).toContain('NumSeguridadSocial="12345678901"');
    });

    it("debe mapear PeriodicidadPago dinámica, Art. 93 exentos, INFONAVIT (009), prima vacacional (021) y subsidio al empleo (OtrosPagos 002)", () => {
      const xmlSemanal = buildCfdiPayrollXml({
        folio: "REC-010",
        serie: "NOM",
        fechaEmision: "2026-11-30T12:00:00",
        fechaPago: "2026-11-30",
        fechaInicioPeriodo: "2026-11-24",
        fechaFinPeriodo: "2026-11-30",
        emisor: {
          rfc: "KAN180101XYZ",
          nombre: "HOTELERA QA S.A. DE C.V.",
          regimenFiscal: "601",
          lugarExpedicion: "77500",
        },
        receptor: {
          rfc: "GOMA900101ABC",
          nombre: "ANA GOMEZ",
          codigoPostal: "77500",
          regimenFiscal: "605",
          numEmpleado: "EMP010",
          departamento: "Recepción",
          puesto: "Recepcionista",
          fechaInicioRelaboral: "2024-03-01",
          periodicidadPago: "semanal",
        },
        conceptos: {
          diasTrabajados: 7,
          sueldoBasePeriodo: 2800,
          horasExtras: 2,
          importeHorasExtras: 200,
          importeExentoHorasExtras: 100,
          bonoPuntualidad: 0,
          bonoAsistencia: 0,
          bonoDesempeno: 0,
          primaVacacional: 500,
          importeExentoPrimaVacacional: 500,
          complementoImss: 150,
          descuentoFaltas: 0,
          descuentoRetardos: 0,
          retencionImss: 65,
          retencionIsr: 0,
          retencionInfonavit: 420,
          subsidioAlEmpleo: 120.5,
          totalPercepciones: 3650,
          totalDeducciones: 485,
          netoAPagar: 3165,
        },
      });

      expect(xmlSemanal).toContain('PeriodicidadPago="02"');
      expect(xmlSemanal).toContain('FechaInicioRelLaboral="2024-03-01"');
      expect(xmlSemanal).toContain('TotalExento="600.00"');
      expect(xmlSemanal).toContain('TotalGravado="3050.00"');
      expect(xmlSemanal).toContain('TipoPercepcion="021"');
      expect(xmlSemanal).toContain('TipoPercepcion="014"');
      expect(xmlSemanal).toContain('TipoDeduccion="009"');
      expect(xmlSemanal).toContain('Importe="420.00"');
      expect(xmlSemanal).toContain('TipoOtroPago="002"');
      expect(xmlSemanal).toContain('SubsidioCausado="120.50"');

      const xmlMensual = buildCfdiPayrollXml({
        folio: "REC-011",
        serie: "NOM",
        fechaEmision: "2026-11-30T12:00:00",
        fechaPago: "2026-11-30",
        fechaInicioPeriodo: "2026-11-01",
        fechaFinPeriodo: "2026-11-30",
        emisor: {
          rfc: "KAN180101XYZ",
          nombre: "HOTELERA QA S.A. DE C.V.",
          regimenFiscal: "601",
          lugarExpedicion: "77500",
        },
        receptor: {
          rfc: "GOMA900101ABC",
          nombre: "ANA GOMEZ",
          codigoPostal: "77500",
          regimenFiscal: "605",
          numEmpleado: "EMP011",
          departamento: "Gerencia",
          puesto: "Gerente",
          periodicidadPago: "mensual",
        },
        conceptos: {
          diasTrabajados: 30,
          sueldoBasePeriodo: 25000,
          horasExtras: 0,
          importeHorasExtras: 0,
          bonoPuntualidad: 0,
          bonoAsistencia: 0,
          bonoDesempeno: 0,
          descuentoFaltas: 0,
          descuentoRetardos: 0,
          retencionImss: 600,
          retencionIsr: 3400,
          totalPercepciones: 25000,
          totalDeducciones: 4000,
          netoAPagar: 21000,
        },
      });

      expect(xmlMensual).toContain('PeriodicidadPago="05"');
      expect(xmlMensual).not.toContain("<nom12:OtrosPagos>");
    });
  });

  describe("2. Certificación y Timbrado Digital con PAC (Timbre Fiscal Digital 1.1)", () => {
    it("debe permitir inyectar un IPacProvider personalizado en CompanyPayrollService", async () => {
      const capturedInputs: Array<{
        periodicidadPago?: string;
        fechaInicioRelaboral?: string;
        nss?: string;
        retencionInfonavit?: number;
      }> = [];

      const customPac: IPacProvider = {
        mode: "production",
        stampPayrollReceipt: vi.fn(async (input) => {
          capturedInputs.push({
            periodicidadPago: input.receptor.periodicidadPago,
            fechaInicioRelaboral: input.receptor.fechaInicioRelaboral,
            nss: input.receptor.nss,
            retencionInfonavit: input.conceptos.retencionInfonavit,
          });
          return {
            uuid: "11111111-2222-4333-8444-555555555555",
            stampDate: "2026-11-30T12:00:00",
            cfdSeal: "SEAL_CFD",
            satSeal: "SEAL_SAT",
            satCertNumber: "00001000000504465028",
            pacRfc: "PAC010101AAA",
            qrCode: "https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=11111111",
            xml: "<cfdi:Comprobante />",
          };
        }),
      };

      const makeChain = (result: { data: unknown; error: null }) => ({
        select: vi.fn(() => makeChain(result)),
        eq: vi.fn(() => makeChain(result)),
        in: vi.fn(async () => result),
        single: vi.fn(async () => result),
        update: vi.fn(() => makeChain({ data: null, error: null })),
        then: (resolve: (val: unknown) => void) => resolve(result),
      });

      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === "company_profiles") {
            return makeChain({
              data: { id: "comp-1", company_name: "Hotel QA", legal_name: "Hotel QA SA", rfc: "HQA200101AA1", fiscal_address: "Cancún 77500" },
              error: null,
            });
          }
          if (table === "company_payrolls") {
            return makeChain({
              data: { id: "pay-1", start_date: "2026-11-16", end_date: "2026-11-30", payout_date: "2026-11-30", period_name: "2da Qna", period_type: "semanal", status: "pagada" },
              error: null,
            });
          }
          if (table === "company_payroll_items") {
            return makeChain({
              data: [
                {
                  id: "item-12345678",
                  employee_id: "emp-123456",
                  employee_name: "Laura Chí",
                  department: "Cocina",
                  job_title: "Cocinera",
                  days_worked: 7,
                  base_salary_period: 3500,
                  overtime_hours: 0,
                  overtime_pay: 0,
                  punctuality_bonus: 0,
                  attendance_bonus: 0,
                  performance_bonus: 0,
                  absence_deductions: 0,
                  delay_deductions: 0,
                  imss_deduction: 80,
                  isr_estimated: 120,
                  infonavit_deduction: 450,
                  total_perceptions: 3500,
                  total_deductions: 650,
                  net_pay: 2850,
                  bank_name: "BBVA",
                  clabe: "012180015678901234",
                },
              ],
              error: null,
            });
          }
          if (table === "company_employees") {
            return makeChain({
              data: [
                {
                  id: "emp-123456",
                  rfc: "CHIL900101AA1",
                  curp: "CHIL900101MYN01001",
                  fiscal_zip: "77500",
                  sat_state_code: "ROO",
                  nss: "98765432101",
                  hire_date: "2023-05-10",
                  payment_frequency: "semanal",
                  bank_name: "BBVA",
                  clabe_account: "012180015678901234",
                },
              ],
              error: null,
            });
          }
          return makeChain({ data: [], error: null });
        }),
      } as unknown as ConstructorParameters<typeof CompanyPayrollService>[0];

      const service = new CompanyPayrollService(mockSupabase, undefined, undefined, customPac);
      const res = await service.stampPayrollPeriod("comp-1", { payrollId: "pay-1" });

      expect(res.stampedCount).toBe(1);
      expect(capturedInputs).toEqual([
        {
          periodicidadPago: "semanal",
          fechaInicioRelaboral: "2023-05-10",
          nss: "98765432101",
          retencionInfonavit: 450,
        },
      ]);
    });
    it("debe timbrar con PAC emitiendo UUID fiscal RFC 4122 v4, sellos SHA-256 y QR oficial del SAT", async () => {
      const stampResult = await PacStampingService.stampPayrollReceipt({
        folio: "REC-002",
        serie: "NOM",
        fechaEmision: "2026-10-27T12:00:00",
        fechaPago: "2026-10-31",
        fechaInicioPeriodo: "2026-10-16",
        fechaFinPeriodo: "2026-10-31",
        emisor: {
          rfc: "KAN180101XYZ",
          nombre: "K'ANPRO SERVICES S.A. DE C.V.",
          regimenFiscal: "601",
          lugarExpedicion: "77500",
        },
        receptor: {
          rfc: "HERL920101ABC",
          nombre: "LUCIA HERRERA POOT",
          codigoPostal: "77500",
          regimenFiscal: "605",
          numEmpleado: "EMP002",
          departamento: "Administración",
          puesto: "Especialista de RH",
        },
        conceptos: {
          diasTrabajados: 15,
          sueldoBasePeriodo: 9000,
          horasExtras: 0,
          importeHorasExtras: 0,
          bonoPuntualidad: 450,
          bonoAsistencia: 450,
          bonoDesempeno: 0,
          descuentoFaltas: 0,
          descuentoRetardos: 0,
          retencionImss: 320,
          retencionIsr: 950,
          totalPercepciones: 9900,
          totalDeducciones: 1270,
          netoAPagar: 8630,
        },
      });

      // Valida UUID v4 oficial
      const uuidV4Regex = /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i;
      expect(stampResult.uuid).toMatch(uuidV4Regex);

      // Valida sellos y XML timbrado
      expect(stampResult.cfdSeal).toBeTruthy();
      expect(stampResult.satSeal).toBeTruthy();
      expect(stampResult.pacRfc).toBe("SAT970701NN3");
      expect(stampResult.xml).toContain("<tfd:TimbreFiscalDigital");
      expect(stampResult.xml).toContain(`UUID="${stampResult.uuid}"`);

      // Valida URL de consulta QR del SAT
      expect(stampResult.qrCode).toContain("https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx");
      expect(stampResult.qrCode).toContain(`id=${stampResult.uuid}`);
      expect(stampResult.qrCode).toContain("re=KAN180101XYZ");
      expect(stampResult.qrCode).toContain("rr=HERL920101ABC");
      expect(stampResult.qrCode).toContain("tt=8630.00");
    });
  });

  describe("3. Motor de Matriz de Talento 9-Box (Desempeño vs. Potencial)", () => {
    it("debe clasificar con exactitud matemática los 9 cuadrantes del modelo 9-Box", () => {
      // 1. Alto Potencial (>= 3.8)
      expect(calculateNineBoxQuadrant(4.5, 4.5)).toBe("estrella");
      expect(calculateNineBoxQuadrant(3.2, 4.2)).toBe("alto_potencial");
      expect(calculateNineBoxQuadrant(2.1, 4.0)).toBe("enigma");

      // 2. Medio Potencial (2.8 a 3.7)
      expect(calculateNineBoxQuadrant(4.2, 3.2)).toBe("alto_desempeno");
      expect(calculateNineBoxQuadrant(3.5, 3.5)).toBe("clave");
      expect(calculateNineBoxQuadrant(2.4, 3.0)).toBe("en_desarrollo");

      // 3. Bajo Potencial (< 2.8)
      expect(calculateNineBoxQuadrant(4.0, 2.0)).toBe("pilar_solido");
      expect(calculateNineBoxQuadrant(3.0, 2.2)).toBe("efectivo");
      expect(calculateNineBoxQuadrant(2.0, 1.8)).toBe("riesgo");
    });

    it("debe contar con metadatos descriptivos y recomendaciones estratégicas para cada cuadrante", () => {
      const quadrants: NineBoxQuadrantType[] = [
        "estrella",
        "alto_potencial",
        "enigma",
        "alto_desempeno",
        "clave",
        "en_desarrollo",
        "pilar_solido",
        "efectivo",
        "riesgo",
      ];

      quadrants.forEach((q) => {
        const meta = NINE_BOX_QUADRANTS[q];
        expect(meta).toBeDefined();
        expect(meta.title).toBeTruthy();
        expect(meta.recommendation).toBeTruthy();
        expect(meta.badgeClass).toBeTruthy();
      });
    });
  });

  describe("4. Flujo Multi-Evaluador 360° en Base de Datos", () => {
    it("debe persistir perspectiva de evaluador (jefe_directo, autoevaluacion, par, subordinado) y cuadrante 9-Box", async () => {
      let insertedPayload: Record<string, unknown> | null = null;

      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === "company_evaluations") {
            return {
              insert: vi.fn((payload: Record<string, unknown>) => {
                insertedPayload = payload;
                return {
                  select: vi.fn(() => ({
                    single: vi.fn(async () => ({
                      data: { id: "eval-360-real-uuid" },
                      error: null,
                    })),
                  })),
                };
              }),
            };
          }
          return {};
        }),
      } as any;

      const result = await CompanyEvaluationsService.createEvaluation(
        mockSupabase,
        "company-uuid-123",
        {
          employeeId: "emp-uuid-456",
          employeeName: "Manuel Poot May",
          jobTitle: "Líder Técnico",
          department: "Tecnología",
          period: "Q2 2026 - Evaluación 360",
          evaluatorName: "Mariana Alcocer",
          evaluatorRole: "Par / Colega",
          evaluatorRelation: "par",
          potentialScore: 4.5,
          punctualityScore: 5,
          attendanceScore: 5,
          productivityScore: 4,
          teamworkScore: 5,
          customerServiceScore: 4,
          goalsScore: 5,
          strengths: ["Excelente mentoría técnica", "Trabajo en equipo sobresaliente"],
          growthAreas: ["Delegar más tareas operativas"],
          developmentPlan: "Liderazgo de proyectos transversales",
          status: "completada",
        }
      );

      expect(result.evaluationId).toBe("eval-360-real-uuid");
      expect(result.averageScore).toBe(4.7);

      expect(insertedPayload).toBeDefined();
      expect(insertedPayload!.evaluator_relation).toBe("par");
      expect(insertedPayload!.potential_score).toBe(4.5);
      expect(insertedPayload!.nine_box_quadrant).toBe("estrella");
      expect(insertedPayload!.average_score).toBe(4.7);
    });
  });
});
