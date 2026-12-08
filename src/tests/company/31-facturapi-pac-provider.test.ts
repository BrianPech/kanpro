import { describe, expect, it, vi } from "vitest";
import { Readable } from "node:stream";
import Facturapi, { FacturapiError, type Invoice } from "facturapi";
import type { GenerateCfdiPayrollParams } from "@/modules/company/utils/sat-cfdi-payroll-generator";

vi.mock("server-only", () => ({}));

import {
  FacturapiPacError,
  FacturapiPacProvider,
} from "@/modules/company/services/facturapi-pac-provider";
import { buildPayrollItemFiscalBreakdown } from "@/modules/company/utils/payroll-fiscal-breakdown";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

function buildValidParams(
  overrides: Partial<GenerateCfdiPayrollParams> = {}
): GenerateCfdiPayrollParams {
  return {
    folio: "1042",
    serie: "NOM",
    tipoNomina: "O",
    fechaEmision: "2026-12-01T12:00:00",
    fechaPago: "2026-12-01",
    fechaInicioPeriodo: "2026-11-16",
    fechaFinPeriodo: "2026-11-30",
    emisor: {
      rfc: "KAN180101ABC",
      nombre: "KANPRO SA DE CV",
      regimenFiscal: "601",
      lugarExpedicion: "77500",
      registroPatronal: "A7025105103",
    },
    receptor: {
      rfc: "LOGA900714A23",
      curp: "LOGA900714HQRX0101",
      nombre: "SAUL LOPEZ GARCIA",
      email: "saul@empresa.mx",
      codigoPostal: "77500",
      regimenFiscal: "605",
      numEmpleado: "EMP-021",
      departamento: "OPERACIONES",
      puesto: "ANALISTA",
      nss: "72826484110",
      fechaInicioRelaboral: "2024-01-15",
      periodicidadPago: "quincenal",
      claveEntFed: "ROO",
      tipoContrato: "01",
      tipoRegimen: "02",
      tipoJornada: "01",
      riesgoPuesto: "2",
      salarioDiarioIntegrado: 645.2,
      satBankCode: "012",
      clabe: "012180001234567890",
    },
    conceptos: {
      diasTrabajados: 15,
      sueldoBasePeriodo: 9000,
      horasExtras: 4,
      importeHorasExtras: 600,
      importeExentoHorasExtras: 300,
      bonoPuntualidad: 500,
      bonoAsistencia: 0,
      bonoDesempeno: 0,
      subsidioAlEmpleo: 120.5,
      descuentoFaltas: 0,
      descuentoRetardos: 0,
      retencionImss: 229.85,
      retencionIsr: 815.4,
      retencionInfonavit: 450,
      totalPercepciones: 10100,
      totalDeducciones: 1495.25,
      netoAPagar: 8604.75,
    },
    incapacidades: [{ diasIncapacidad: 2, tipoIncapacidad: "02", importeMonetario: 400 }],
    ...overrides,
  };
}

function createMockClient() {
  return {
    invoices: {
      create: vi.fn(),
      downloadXml: vi.fn(),
      list: vi.fn(),
      cancel: vi.fn(),
    },
  } as unknown as Pick<Facturapi, "invoices"> & {
    invoices: {
      create: ReturnType<typeof vi.fn>;
      downloadXml: ReturnType<typeof vi.fn>;
      list: ReturnType<typeof vi.fn>;
      cancel: ReturnType<typeof vi.fn>;
    };
  };
}

describe("FacturapiPacProvider", () => {
  it("timbra un CFDI de nómina válido, descarga XML y omite banco cuando hay CLABE de 18 dígitos", async () => {
    const client = createMockClient();
    const stampedInvoice = {
      id: "inv_facturapi_123",
      status: "valid",
      uuid: "11111111-2222-4333-8444-555555555555",
      series: "NOM",
      folio_number: 1042,
      verification_url: "https://verificacfdi.facturaelectronica.sat.gob.mx/test",
      stamp: {
        version: "1.1",
        date: "2026-12-01T12:00:05",
        sat_signature: "SAT_SIG",
        signature: "CFD_SIG",
        rfc_provider_cert: "SPR190613I52",
        sat_cert_number: "30001000000500003416",
        complement_string: "||1.1||",
      },
    } as unknown as Invoice;

    client.invoices.create.mockResolvedValueOnce(stampedInvoice);
    client.invoices.downloadXml.mockResolvedValueOnce(
      Readable.from(["<cfdi:Comprobante Version=\"4.0\"/>"])
    );

    const provider = new FacturapiPacProvider({
      client,
      mode: "sandbox",
      sleep: async () => {},
    });

    const result = await provider.stampPayrollReceipt(buildValidParams(), {
      idempotencyKey: "payroll-item-001",
    });

    expect(result).toEqual({
      uuid: "11111111-2222-4333-8444-555555555555",
      xml: '<cfdi:Comprobante Version="4.0"/>',
      stampDate: "2026-12-01T12:00:05",
      satSeal: "SAT_SIG",
      cfdSeal: "CFD_SIG",
      pacRfc: "SPR190613I52",
      satCertNumber: "30001000000500003416",
      qrCode: "https://verificacfdi.facturaelectronica.sat.gob.mx/test",
      facturapiInvoiceId: "inv_facturapi_123",
      status: "valid",
      series: "NOM",
      folioNumber: 1042,
    });

    const [payload] = client.invoices.create.mock.calls[0];
    expect(payload.type).toBe("N");
    expect(payload.folio_number).toBe(1042);
    expect(payload.idempotency_key).toBe("payroll-item-001");
    expect(payload.complements[0].data.receptor.cuenta_bancaria).toBe("012180001234567890");
    expect(payload.complements[0].data.receptor.banco).toBeUndefined();
    expect(payload.complements[0].data.otros_pagos).toHaveLength(1);
    expect(payload.complements[0].data.incapacidades).toHaveLength(1);
  });

  it("maneja respuesta 202 / pending sin fallar ni descargar XML", async () => {
    const client = createMockClient();
    client.invoices.create.mockResolvedValueOnce({
      id: "inv_pending_202",
      status: "pending",
      uuid: null,
      stamp: null,
      series: "NOM",
      folio_number: 1042,
    } as unknown as Invoice);

    const provider = new FacturapiPacProvider({ client, mode: "production" });
    const result = await provider.stampPayrollReceipt(buildValidParams(), { async: true });

    expect(result.status).toBe("pending");
    expect(result.facturapiInvoiceId).toBe("inv_pending_202");
    expect(result.uuid).toBe("");
    expect(client.invoices.downloadXml).not.toHaveBeenCalled();
  });

  it("reintenta automáticamente ante HTTP 429 respetando Retry-After", async () => {
    const client = createMockClient();
    const sleepCalls: number[] = [];

    client.invoices.create
      .mockRejectedValueOnce(
        new FacturapiError({
          message: "Rate limit exceeded",
          status: 429,
          code: "rate_limit_exceeded",
          headers: { "retry-after": "2" },
        })
      )
      .mockResolvedValueOnce({
        id: "inv_retry_ok",
        status: "pending",
        uuid: null,
        stamp: null,
      } as unknown as Invoice);

    const provider = new FacturapiPacProvider({
      client,
      mode: "sandbox",
      sleep: async (ms) => {
        sleepCalls.push(ms);
      },
    });

    const result = await provider.stampPayrollReceipt(buildValidParams());
    expect(result.facturapiInvoiceId).toBe("inv_retry_ok");
    expect(client.invoices.create).toHaveBeenCalledTimes(2);
    expect(sleepCalls).toHaveLength(1);
    expect(sleepCalls[0]).toBeGreaterThanOrEqual(2000);
  });

  it("envuelve FacturapiError en FacturapiPacError preservando code y logId", async () => {
    const client = createMockClient();
    client.invoices.create.mockRejectedValueOnce(
      new FacturapiError({
        message: "La clave de idempotencia ya está siendo usada.",
        status: 409,
        code: "idempotency_key_in_use",
        logId: "log_abc_123",
      })
    );

    const provider = new FacturapiPacProvider({ client, mode: "sandbox" });

    await expect(provider.stampPayrollReceipt(buildValidParams())).rejects.toMatchObject({
      name: "FacturapiPacError",
      status: 409,
      code: "idempotency_key_in_use",
      logId: "log_abc_123",
    });

    try {
      await provider.stampPayrollReceipt(buildValidParams());
    } catch (err) {
      expect(err).toBeInstanceOf(Error);
    }
  });

  it("bloquea pre-validación si falta CURP, clave_ent_fed o RFC es genérico", async () => {
    const client = createMockClient();
    const provider = new FacturapiPacProvider({ client, mode: "sandbox" });

    const base = buildValidParams();
    await expect(
      provider.stampPayrollReceipt({
        ...base,
        receptor: { ...base.receptor, rfc: "XAXX010101000" },
      })
    ).rejects.toThrow(/RFC fiscal/);

    await expect(
      provider.stampPayrollReceipt({
        ...base,
        receptor: { ...base.receptor, claveEntFed: undefined },
      })
    ).rejects.toThrow(/clave_ent_fed/);

    expect(client.invoices.create).not.toHaveBeenCalled();
  });

  it("cancela por facturapiInvoiceId o buscando por UUID y valida motivo 01", async () => {
    const client = createMockClient();
    client.invoices.list.mockResolvedValueOnce({
      data: [{ id: "inv_found_by_uuid" }],
    });
    client.invoices.cancel.mockResolvedValueOnce({
      id: "inv_found_by_uuid",
      uuid: "11111111-2222-4333-8444-555555555555",
      cancellation_status: "pending",
    });

    const provider = new FacturapiPacProvider({ client, mode: "production" });

    await expect(
      provider.cancelPayrollReceipt({
        uuid: "11111111-2222-4333-8444-555555555555",
        emisorRfc: "KAN180101ABC",
        reason: "01",
      })
    ).rejects.toThrow(/motivo 01/i);

    const res = await provider.cancelPayrollReceipt({
      uuid: "11111111-2222-4333-8444-555555555555",
      emisorRfc: "KAN180101ABC",
      reason: "02",
    });

    expect(client.invoices.list).toHaveBeenCalledWith({
      uuid: "11111111-2222-4333-8444-555555555555",
      limit: 1,
    });
    expect(client.invoices.cancel).toHaveBeenCalledWith("inv_found_by_uuid", { motive: "02" });
    expect(res.cancellationStatus).toBe("pending");
    expect(res.facturapiInvoiceId).toBe("inv_found_by_uuid");
  });

  it("expone FacturapiPacError como instancia comprobable", () => {
    const err = new FacturapiPacError(
      new FacturapiError({ message: "Bad request", status: 400, code: "invalid_request" })
    );
    expect(err).toBeInstanceOf(FacturapiPacError);
    expect(err.code).toBe("invalid_request");
  });

  it("buildPayrollItemFiscalBreakdown desglosa 1NF (horas extra dobles/triples, exentos, subsidio 002 e incapacidades) y FacturapiPacProvider los envía exactos", async () => {
    const empItem = {
      id: "item-1nf",
      employeeId: "emp-1nf",
      employeeName: "Ana López",
      jobTitle: "Operadora",
      department: "Planta",
      baseSalaryPeriod: 6000,
      daysWorked: 13,
      overtimeHours: 12,
      overtimePay: 1800,
      punctualityBonus: 200,
      attendanceBonus: 0,
      performanceBonus: 0,
      vacationPremiumPay: 500,
      unjustifiedAbsences: 0,
      absenceDeductions: 0,
      lateArrivals: 0,
      delayDeductions: 0,
      imssDeduction: 150,
      isrEstimated: 400,
      infonavitDeduction: 300,
      exemptAmount: 750,
      employmentSubsidy: 95.5,
      imssDisabilityDays: 2,
      imssComplementPay: 320,
      totalPerceptions: 8820,
      totalDeductions: 850,
      netPayEstimated: 7970,
    } as PayrollEmployeeItem;

    const breakdown = buildPayrollItemFiscalBreakdown(empItem);
    const overtimeRows = breakdown.concepts.filter((c) => c.sat_type_code === "019");
    expect(overtimeRows).toHaveLength(2);
    expect(overtimeRows[0]).toMatchObject({ overtime_type_code: "01", overtime_hours: 9 });
    expect(overtimeRows[1]).toMatchObject({ overtime_type_code: "02", overtime_hours: 3, exempt_amount: 0 });
    expect(breakdown.concepts.find((c) => c.sat_type_code === "021")?.exempt_amount).toBe(500);
    expect(breakdown.concepts.find((c) => c.category === "otro_pago")?.subsidy_caused).toBe(95.5);
    expect(breakdown.incapacities).toEqual([
      { sat_incapacity_type_code: "02", days: 2, monetary_amount: 320 },
    ]);

    const client = createMockClient();
    client.invoices.create.mockResolvedValueOnce({
      id: "inv_1nf_ok",
      status: "pending",
      uuid: null,
      stamp: null,
    } as unknown as Invoice);

    const provider = new FacturapiPacProvider({ client, mode: "sandbox" });
    await provider.stampPayrollReceipt(
      buildValidParams({
        conceptosNormalizados: breakdown.concepts.map((c) => ({
          category: c.category,
          satTypeCode: c.sat_type_code,
          internalKey: c.internal_key,
          description: c.description,
          taxableAmount: c.taxable_amount,
          exemptAmount: c.exempt_amount,
          amount: c.amount,
          subsidyCaused: c.subsidy_caused,
          overtimeDays: c.overtime_days,
          overtimeTypeCode: c.overtime_type_code,
          overtimeHours: c.overtime_hours,
        })),
        incapacidades: breakdown.incapacities.map((inc) => ({
          diasIncapacidad: inc.days,
          tipoIncapacidad: inc.sat_incapacity_type_code,
          importeMonetario: inc.monetary_amount,
        })),
      })
    );

    const [payload] = client.invoices.create.mock.calls[0];
    const percepcion019 = payload.complements[0].data.percepciones.percepcion.find(
      (p: { tipo_percepcion: string }) => p.tipo_percepcion === "019"
    );
    expect(percepcion019.horas_extra).toHaveLength(2);
    expect(percepcion019.horas_extra[0].tipo_horas).toBe("01");
    expect(percepcion019.horas_extra[1].tipo_horas).toBe("02");
    expect(payload.complements[0].data.otros_pagos[0].subsidio_causado).toBe(95.5);
    expect(payload.complements[0].data.incapacidades[0].dias_incapacidad).toBe(2);
  });

  it("envía tipo_nomina E, periodicidad 99 y separacion_indemnizacion para finiquitos/liquidaciones", async () => {
    const client = createMockClient();
    client.invoices.create.mockResolvedValueOnce({
      id: "inv_liq_1",
      status: "pending",
      uuid: null,
      stamp: null,
    } as unknown as Invoice);

    const provider = new FacturapiPacProvider({ client, mode: "sandbox" });
    await provider.stampPayrollReceipt(
      buildValidParams({
        tipoNomina: "E",
        conceptosNormalizados: [
          {
            category: "percepcion",
            satTypeCode: "022",
            internalKey: "PRIMA_ANTIGUEDAD",
            description: "Prima por antigüedad",
            taxableAmount: 0,
            exemptAmount: 10000,
            amount: 10000,
          },
          {
            category: "percepcion",
            satTypeCode: "025",
            internalKey: "INDEMNIZACION",
            description: "Indemnización por separación",
            taxableAmount: 25000,
            exemptAmount: 20000,
            amount: 45000,
          },
        ],
        separacionIndemnizacion: {
          totalPagado: 55000,
          numAnosServicio: 3,
          ultimoSueldoMensOrd: 15000,
          ingresoAcumulable: 15000,
          ingresoNoAcumulable: 10000,
        },
      })
    );

    const [payload] = client.invoices.create.mock.calls[0];
    expect(payload.complements[0].data.tipo_nomina).toBe("E");
    expect(payload.complements[0].data.receptor.periodicidad_pago).toBe("99");
    expect(payload.complements[0].data.percepciones.separacion_indemnizacion).toEqual({
      total_pagado: 55000,
      num_anos_servicio: 3,
      ultimo_sueldo_mens_ord: 15000,
      ingreso_acumulable: 15000,
      ingreso_no_acumulable: 10000,
    });
  });

  it("omite customer.email cuando tiene formato inválido o TLD reservado (.test) y conserva correos válidos", async () => {
    const client = createMockClient();
    client.invoices.create.mockResolvedValue({
      id: "inv_email_1",
      status: "pending",
      uuid: null,
      stamp: null,
    } as unknown as Invoice);

    const provider = new FacturapiPacProvider({ client, mode: "sandbox" });
    const base = buildValidParams();

    await provider.stampPayrollReceipt({
      ...base,
      receptor: { ...base.receptor, email: "qa.empresa@kanpro.test" },
    });
    expect(client.invoices.create.mock.calls[0][0].customer).not.toHaveProperty("email");

    await provider.stampPayrollReceipt({
      ...base,
      receptor: { ...base.receptor, email: "sin-arroba" },
    });
    expect(client.invoices.create.mock.calls[1][0].customer).not.toHaveProperty("email");

    await provider.stampPayrollReceipt({
      ...base,
      receptor: { ...base.receptor, email: " Empleado@Empresa.com.mx " },
    });
    expect(client.invoices.create.mock.calls[2][0].customer.email).toBe("empleado@empresa.com.mx");
  });
});
