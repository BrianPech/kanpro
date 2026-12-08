import "server-only";

import Facturapi, {
  FacturapiError,
  type FacturapiErrorDetail,
  type Invoice,
  type NominaComplementDataInput,
  type NominaDeduccionInput,
  type NominaEmisorInput,
  type NominaHorasExtraInput,
  type NominaIncapacidadInput,
  type NominaOtroPagoInput,
  type NominaPercepcionInput,
  type NominaReceptorInput,
} from "facturapi";
import type {
  CfdiNormalizedConcept,
  GenerateCfdiPayrollParams,
} from "../utils/sat-cfdi-payroll-generator";
import type {
  IPacProvider,
  PacCancelParams,
  PacCancelResult,
  PacStampOptions,
  PacStampResult,
} from "./pac-stamping-service";

const SAT_PERIODICITY_CODE: Record<string, string> = {
  semanal: "02",
  catorcenal: "03",
  quincenal: "04",
  mensual: "05",
};

const GENERIC_RFCS = new Set(["XAXX010101000", "XEXX010101000"]);
const DEFAULT_MAX_RETRIES_429 = 4;

export interface FacturapiPacProviderOptions {
  apiKey?: string;
  mode?: "sandbox" | "production";
  language?: "es" | "en";
  maxRetries429?: number;
  sleep?: (ms: number) => Promise<void>;
  client?: Pick<Facturapi, "invoices">;
}

export class FacturapiPacError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly logId?: string;
  public readonly details?: FacturapiErrorDetail[];

  constructor(error: FacturapiError) {
    super(error.message);
    this.name = "FacturapiPacError";
    this.status = error.status;
    this.code = error.code;
    this.logId = error.logId;
    this.details = error.errors;
  }
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveSatPeriodicityCode(raw?: string): string {
  const key = (raw ?? "quincenal").toLowerCase().trim();
  return SAT_PERIODICITY_CODE[key] ?? "04";
}

function resolveNumericFolio(params: GenerateCfdiPayrollParams): number | undefined {
  if (typeof params.folioNumber === "number" && Number.isInteger(params.folioNumber) && params.folioNumber >= 1) {
    return params.folioNumber;
  }
  if (/^\d+$/.test(params.folio.trim())) {
    const parsed = Number.parseInt(params.folio.trim(), 10);
    if (Number.isSafeInteger(parsed) && parsed >= 1) return parsed;
  }
  return undefined;
}

function validatePayrollStampParams(
  params: GenerateCfdiPayrollParams,
  options?: PacStampOptions
): void {
  const rfc = params.receptor.rfc.trim().toUpperCase();
  if (!rfc || GENERIC_RFCS.has(rfc) || !/^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/.test(rfc)) {
    throw new Error("RFC fiscal del colaborador inválido o genérico para timbrado de nómina.");
  }

  const curp = params.receptor.curp?.trim().toUpperCase();
  if (!curp || curp.length !== 18) {
    throw new Error("CURP del colaborador obligatoria (18 caracteres) para CFDI de nómina.");
  }

  const zip = params.receptor.codigoPostal.trim();
  if (!/^\d{5}$/.test(zip)) {
    throw new Error("Código postal fiscal del colaborador inválido (debe tener 5 dígitos).");
  }

  const stateCode = params.receptor.claveEntFed?.trim().toUpperCase();
  if (!stateCode || !/^[A-Z]{3}$/.test(stateCode)) {
    throw new Error("Clave SAT de entidad federativa (clave_ent_fed) obligatoria (3 letras, ej. CMX, ROO).");
  }

  if (!params.receptor.numEmpleado.trim()) {
    throw new Error("Número de empleado obligatorio para CFDI de nómina.");
  }

  if (options?.idempotencyKey && options.idempotencyKey.length > 100) {
    throw new Error("La clave de idempotencia no puede exceder 100 caracteres.");
  }
}

function buildPercepciones(params: GenerateCfdiPayrollParams): NominaPercepcionInput[] {
  const c = params.conceptos;
  const list: NominaPercepcionInput[] = [];

  if (c.sueldoBasePeriodo > 0) {
    list.push({
      tipo_percepcion: "001",
      clave: "SUELDO",
      concepto: "Sueldo Base Periodo",
      importe_gravado: roundMoney(c.sueldoBasePeriodo),
      importe_exento: 0,
    });
  }
  if (c.bonoPuntualidad > 0) {
    list.push({
      tipo_percepcion: "049",
      clave: "PUNTUALIDAD",
      concepto: "Premio por Puntualidad",
      importe_gravado: roundMoney(c.bonoPuntualidad),
      importe_exento: 0,
    });
  }
  if (c.bonoAsistencia > 0) {
    list.push({
      tipo_percepcion: "049",
      clave: "ASISTENCIA",
      concepto: "Premio por Asistencia",
      importe_gravado: roundMoney(c.bonoAsistencia),
      importe_exento: 0,
    });
  }
  if (c.bonoDesempeno > 0) {
    list.push({
      tipo_percepcion: "038",
      clave: "BONO_METAS",
      concepto: "Bono de Desempeño y Productividad",
      importe_gravado: roundMoney(c.bonoDesempeno),
      importe_exento: 0,
    });
  }
  if (c.importeHorasExtras > 0) {
    const exempt = Math.min(Math.max(0, c.importeHorasExtras), Math.max(0, c.importeExentoHorasExtras ?? 0));
    const taxable = Math.max(0, c.importeHorasExtras - exempt);
    const totalHours = Math.max(1, Math.round(c.horasExtras || 1));
    // shortcut: agrupa horas extra en tipo "01" (dobles) hasta persistir desglose doble/triple en payroll_item_concepts.
    list.push({
      tipo_percepcion: "019",
      clave: "HORAS_EXTRA",
      concepto: "Horas Extras",
      importe_gravado: roundMoney(taxable),
      importe_exento: roundMoney(exempt),
      horas_extra: [
        {
          dias: Math.max(1, Math.ceil(totalHours / 3)),
          tipo_horas: "01",
          horas_extra: totalHours,
          importe_pagado: roundMoney(c.importeHorasExtras),
        },
      ],
    });
  }
  const primaVac = Math.max(0, c.primaVacacional ?? 0);
  if (primaVac > 0) {
    const exempt = Math.min(primaVac, Math.max(0, c.importeExentoPrimaVacacional ?? 0));
    const taxable = Math.max(0, primaVac - exempt);
    list.push({
      tipo_percepcion: "021",
      clave: "PRIMA_VAC",
      concepto: "Prima Vacacional",
      importe_gravado: roundMoney(taxable),
      importe_exento: roundMoney(exempt),
    });
  }
  const compImss = Math.max(0, c.complementoImss ?? 0);
  if (compImss > 0) {
    list.push({
      tipo_percepcion: "014",
      clave: "COMP_IMSS",
      concepto: "Complemento Incapacidad IMSS",
      importe_gravado: roundMoney(compImss),
      importe_exento: 0,
    });
  }

  return list;
}

function buildDeducciones(params: GenerateCfdiPayrollParams): NominaDeduccionInput[] {
  const c = params.conceptos;
  const list: NominaDeduccionInput[] = [];

  if (c.retencionImss > 0) {
    list.push({
      tipo_deduccion: "001",
      clave: "IMSS",
      concepto: "Seguridad Social (IMSS Obrero)",
      importe: roundMoney(c.retencionImss),
    });
  }
  if (c.retencionIsr > 0) {
    list.push({
      tipo_deduccion: "002",
      clave: "ISR",
      concepto: "ISR Art. 96 LISR",
      importe: roundMoney(c.retencionIsr),
    });
  }
  const infonavit = Math.max(0, c.retencionInfonavit ?? 0);
  if (infonavit > 0) {
    list.push({
      tipo_deduccion: "009",
      clave: "INFONAVIT",
      concepto: "Pago de abonos INFONAVIT",
      importe: roundMoney(infonavit),
    });
  }
  if (c.descuentoFaltas > 0) {
    list.push({
      tipo_deduccion: "020",
      clave: "FALTAS",
      concepto: "Ausencias Injustificadas",
      importe: roundMoney(c.descuentoFaltas),
    });
  }
  if (c.descuentoRetardos > 0) {
    list.push({
      tipo_deduccion: "004",
      clave: "RETARDOS",
      concepto: "Descuento por Retardos",
      importe: roundMoney(c.descuentoRetardos),
    });
  }

  return list;
}

function buildFromNormalizedConcepts(rows: CfdiNormalizedConcept[]): {
  percepciones: NominaPercepcionInput[];
  deducciones: NominaDeduccionInput[];
  otrosPagos: NominaOtroPagoInput[];
} {
  const percepciones: NominaPercepcionInput[] = [];
  const deducciones: NominaDeduccionInput[] = [];
  const otrosPagos: NominaOtroPagoInput[] = [];

  const overtimeRows = rows.filter((r) => r.category === "percepcion" && r.satTypeCode === "019");
  if (overtimeRows.length > 0) {
    const totalTaxable = roundMoney(overtimeRows.reduce((acc, r) => acc + r.taxableAmount, 0));
    const totalExempt = roundMoney(overtimeRows.reduce((acc, r) => acc + r.exemptAmount, 0));
    const horasExtra: NominaHorasExtraInput[] = overtimeRows.map((r) => ({
      dias: Math.max(1, Math.trunc(r.overtimeDays ?? 1)),
      tipo_horas: r.overtimeTypeCode || "01",
      horas_extra: Math.max(1, Math.trunc(r.overtimeHours ?? 1)),
      importe_pagado: roundMoney(r.amount || r.taxableAmount + r.exemptAmount),
    }));
    percepciones.push({
      tipo_percepcion: "019",
      clave: "HORAS_EXTRA",
      concepto: "Horas Extras",
      importe_gravado: totalTaxable,
      importe_exento: totalExempt,
      horas_extra: horasExtra,
    });
  }

  for (const row of rows) {
    if (row.category === "percepcion") {
      if (row.satTypeCode === "019") continue;
      percepciones.push({
        tipo_percepcion: row.satTypeCode,
        clave: row.internalKey,
        concepto: row.description,
        importe_gravado: roundMoney(row.taxableAmount),
        importe_exento: roundMoney(row.exemptAmount),
      } as NominaPercepcionInput);
    } else if (row.category === "deduccion" && row.amount > 0) {
      deducciones.push({
        tipo_deduccion: row.satTypeCode,
        clave: row.internalKey,
        concepto: row.description,
        importe: roundMoney(row.amount),
      });
    } else if (row.category === "otro_pago") {
      otrosPagos.push({
        tipo_otro_pago: row.satTypeCode,
        clave: row.internalKey,
        concepto: row.description,
        importe: roundMoney(row.amount),
        ...(row.satTypeCode === "002"
          ? { subsidio_causado: roundMoney(row.subsidyCaused ?? 0) }
          : {}),
      });
    }
  }

  return { percepciones, deducciones, otrosPagos };
}

function buildNominaComplementData(params: GenerateCfdiPayrollParams): NominaComplementDataInput {
  const { emisor, receptor, conceptos } = params;
  const hasNormalized = Boolean(
    params.conceptosNormalizados && params.conceptosNormalizados.length > 0
  );
  const normalized = hasNormalized
    ? buildFromNormalizedConcepts(params.conceptosNormalizados!)
    : null;

  const percepciones = normalized ? normalized.percepciones : buildPercepciones(params);
  if (percepciones.length === 0) {
    throw new Error("El CFDI de nómina requiere al menos una percepción mayor a 0.");
  }

  const deducciones = normalized ? normalized.deducciones : buildDeducciones(params);
  const subsidio = Math.max(0, conceptos.subsidioAlEmpleo ?? 0);
  const otrosPagos: NominaOtroPagoInput[] = normalized
    ? normalized.otrosPagos
    : subsidio > 0
      ? [
          {
            tipo_otro_pago: "002",
            clave: "SUBSIDIO",
            concepto: "Subsidio para el empleo (efectivamente entregado al trabajador).",
            importe: 0,
            subsidio_causado: roundMoney(subsidio),
          },
        ]
      : [];

  const incapacidades: NominaIncapacidadInput[] = (params.incapacidades ?? [])
    .filter((inc) => inc.diasIncapacidad >= 1)
    .map((inc) => ({
      dias_incapacidad: Math.trunc(inc.diasIncapacidad),
      tipo_incapacidad: inc.tipoIncapacidad,
      ...(typeof inc.importeMonetario === "number"
        ? { importe_monetario: roundMoney(inc.importeMonetario) }
        : {}),
    }));

  const nominaEmisor: NominaEmisorInput = {};
  if (emisor.registroPatronal?.trim()) {
    nominaEmisor.registro_patronal = emisor.registroPatronal.trim();
  }
  if (emisor.curp?.trim()) {
    nominaEmisor.curp = emisor.curp.trim().toUpperCase();
  }

  const clabe = receptor.clabe?.trim();
  const hasValidClabe = Boolean(clabe && /^\d{18}$/.test(clabe));
  const satBankCode = receptor.satBankCode?.trim();

  const tipoNomina = params.tipoNomina ?? "O";
  const nominaReceptor: NominaReceptorInput = {
    curp: receptor.curp!.trim().toUpperCase(),
    tipo_contrato: receptor.tipoContrato?.trim() || "01",
    tipo_regimen: receptor.tipoRegimen?.trim() || "02",
    num_empleado: receptor.numEmpleado.trim(),
    // Regla SAT Nómina 1.2: en nómina extraordinaria ("E") la periodicidad debe ser "99" (Otra periodicidad).
    periodicidad_pago: tipoNomina === "E" ? "99" : resolveSatPeriodicityCode(receptor.periodicidadPago),
    clave_ent_fed: receptor.claveEntFed!.trim().toUpperCase(),
    ...(receptor.nss?.trim() ? { num_seguridad_social: receptor.nss.trim() } : {}),
    ...(receptor.fechaInicioRelaboral
      ? { fecha_inicio_rel_laboral: receptor.fechaInicioRelaboral, antiguedad: true }
      : { antiguedad: false }),
    ...(receptor.tipoJornada?.trim() ? { tipo_jornada: receptor.tipoJornada.trim() } : {}),
    ...(receptor.departamento?.trim() ? { departamento: receptor.departamento.trim() } : {}),
    ...(receptor.puesto?.trim() ? { puesto: receptor.puesto.trim() } : {}),
    ...(receptor.riesgoPuesto?.trim() ? { riesgo_puesto: receptor.riesgoPuesto.trim() } : {}),
    ...(typeof receptor.salarioDiarioIntegrado === "number" && receptor.salarioDiarioIntegrado > 0
      ? { salario_diario_integrado: roundMoney(receptor.salarioDiarioIntegrado) }
      : {}),
    ...(typeof receptor.sindicalizado === "boolean" ? { sindicalizado: receptor.sindicalizado } : {}),
    ...(hasValidClabe ? { cuenta_bancaria: clabe } : {}),
    // Regla SAT Nómina 1.2: si cuenta_bancaria es CLABE de 18 dígitos, no enviar Banco.
    ...(!hasValidClabe && satBankCode && /^\d{3}$/.test(satBankCode) ? { banco: satBankCode } : {}),
  };

  const sep = params.separacionIndemnizacion;
  const separacionIndemnizacion =
    sep && sep.totalPagado > 0
      ? {
          total_pagado: roundMoney(sep.totalPagado),
          num_anos_servicio: Math.max(1, Math.ceil(sep.numAnosServicio)),
          ultimo_sueldo_mens_ord: roundMoney(sep.ultimoSueldoMensOrd),
          ingreso_acumulable: roundMoney(sep.ingresoAcumulable),
          ingreso_no_acumulable: roundMoney(sep.ingresoNoAcumulable),
        }
      : undefined;

  return {
    tipo_nomina: tipoNomina,
    fecha_pago: params.fechaPago,
    fecha_inicial_pago: params.fechaInicioPeriodo,
    fecha_final_pago: params.fechaFinPeriodo,
    num_dias_pagados: Number(conceptos.diasTrabajados) || 1,
    ...(Object.keys(nominaEmisor).length > 0 ? { emisor: nominaEmisor } : {}),
    receptor: nominaReceptor,
    percepciones: {
      percepcion: percepciones,
      ...(separacionIndemnizacion ? { separacion_indemnizacion: separacionIndemnizacion } : {}),
    },
    ...(deducciones.length > 0 ? { deducciones } : {}),
    ...(otrosPagos.length > 0 ? { otros_pagos: otrosPagos } : {}),
    ...(incapacidades.length > 0 ? { incapacidades } : {}),
  };
}

async function readXmlDownloadToString(downloaded: unknown): Promise<string> {
  if (typeof downloaded === "string") return downloaded;
  if (typeof Blob !== "undefined" && downloaded instanceof Blob) {
    return downloaded.text();
  }
  if (downloaded && typeof downloaded === "object" && Symbol.asyncIterator in downloaded) {
    const chunks: Buffer[] = [];
    for await (const chunk of downloaded as AsyncIterable<Uint8Array | string>) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new Error("Formato de descarga XML no soportado por Facturapi.");
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeCustomerEmail(email?: string): string | undefined {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return undefined;
  // Omit malformed or RFC-2606 reserved-TLD emails so Facturapi never rejects an optional customer.email
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(normalized)) return undefined;
  if (/\.(test|local|localhost|invalid|example)$/i.test(normalized)) return undefined;
  return normalized;
}

export class FacturapiPacProvider implements IPacProvider {
  public readonly mode: "sandbox" | "production";
  public readonly requiresFiscalValidation = true;
  private readonly client: Pick<Facturapi, "invoices">;
  private readonly maxRetries429: number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: FacturapiPacProviderOptions = {}) {
    const apiKey = options.apiKey ?? process.env.FACTURAPI_API_KEY ?? process.env.FACTURAPI_KEY;
    if (!options.client && !apiKey) {
      throw new Error(
        "Falta la llave secreta de Facturapi (apiKey o variable de entorno FACTURAPI_API_KEY)."
      );
    }

    this.mode = options.mode ?? (apiKey?.startsWith("sk_live_") ? "production" : "sandbox");
    this.maxRetries429 = options.maxRetries429 ?? DEFAULT_MAX_RETRIES_429;
    this.sleep = options.sleep ?? defaultSleep;
    this.client =
      options.client ??
      new Facturapi(apiKey!, {
        headers: { "Accept-Language": options.language ?? "es" },
      });
  }

  private async executeWithRetry<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt <= this.maxRetries429; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (!(error instanceof FacturapiError)) {
          throw error;
        }
        if (error.status === 429 && attempt < this.maxRetries429) {
          const retryAfterSec = Number.parseFloat(error.headers["retry-after"] ?? "");
          const baseMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? retryAfterSec * 1000
            : Math.min(1000 * 2 ** attempt, 10_000);
          const jitterMs = Math.floor(Math.random() * 250);
          await this.sleep(baseMs + jitterMs);
          continue;
        }
        throw new FacturapiPacError(error);
      }
    }
    throw new Error("Se agotaron los reintentos por límite de tasa (429) en Facturapi.");
  }

  async stampPayrollReceipt(
    params: GenerateCfdiPayrollParams,
    options?: PacStampOptions
  ): Promise<PacStampResult> {
    validatePayrollStampParams(params, options);

    const nominaData = buildNominaComplementData(params);
    const folioNumber = resolveNumericFolio(params);
    const customerEmail = sanitizeCustomerEmail(params.receptor.email);
    const invoice = await this.executeWithRetry<Invoice>(() =>
      this.client.invoices.create(
        {
          type: "N",
          ...(params.serie?.trim() ? { series: params.serie.trim() } : {}),
          ...(folioNumber ? { folio_number: folioNumber } : {}),
          ...(options?.idempotencyKey ? { idempotency_key: options.idempotencyKey } : {}),
          ...(options?.externalId ? { external_id: options.externalId } : {}),
          customer: {
            legal_name: params.receptor.nombre.trim(),
            tax_id: params.receptor.rfc.trim().toUpperCase(),
            tax_system: params.receptor.regimenFiscal.trim() || "605",
            ...(customerEmail ? { email: customerEmail } : {}),
            address: {
              country: "MEX",
              zip: params.receptor.codigoPostal.trim(),
            },
          },
          complements: [{ type: "nomina", data: nominaData }],
        },
        options?.async ? { async: true } : undefined
      )
    );

    if (invoice.status === "pending") {
      return {
        uuid: "",
        xml: "",
        stampDate: "",
        satSeal: "",
        cfdSeal: "",
        pacRfc: "",
        satCertNumber: "",
        qrCode: "",
        facturapiInvoiceId: invoice.id,
        status: "pending",
        series: invoice.series,
        folioNumber: invoice.folio_number,
      };
    }

    if (invoice.status !== "valid") {
      throw new Error(`Facturapi devolvió un estado no timbrado para el recibo: ${invoice.status}.`);
    }

    const xmlStream = await this.executeWithRetry(() => this.client.invoices.downloadXml(invoice.id));
    const xml = await readXmlDownloadToString(xmlStream);
    const stamp = invoice.stamp;

    return {
      uuid: invoice.uuid,
      xml,
      stampDate: stamp.date,
      satSeal: stamp.sat_signature,
      cfdSeal: stamp.signature,
      pacRfc: "rfc_provider_cert" in stamp && stamp.rfc_provider_cert ? stamp.rfc_provider_cert : "",
      satCertNumber: stamp.sat_cert_number,
      qrCode: invoice.verification_url ?? "",
      facturapiInvoiceId: invoice.id,
      status: "valid",
      series: invoice.series,
      folioNumber: invoice.folio_number,
    };
  }

  async cancelPayrollReceipt(params: PacCancelParams): Promise<PacCancelResult> {
    const substitution = params.replacementUuid?.trim();
    if ((params.reason === "01" || params.reason === "04") && !substitution) {
      throw new Error(
        `El motivo ${params.reason} del SAT requiere el Folio Fiscal (UUID) o ID sustituto.`
      );
    }

    let invoiceId = params.facturapiInvoiceId?.trim();
    if (!invoiceId) {
      const lookup = await this.executeWithRetry(() =>
        this.client.invoices.list({ uuid: params.uuid.trim(), limit: 1 })
      );
      invoiceId = lookup.data[0]?.id;
    }

    if (!invoiceId) {
      throw new Error(`No se encontró en Facturapi el CFDI con UUID ${params.uuid}.`);
    }

    const cancelQuery =
      params.reason === "01" || params.reason === "04"
        ? { motive: params.reason, substitution: substitution! }
        : { motive: params.reason };

    const canceled = await this.executeWithRetry(() =>
      this.client.invoices.cancel(invoiceId, cancelQuery)
    );

    const cancellationStatus = canceled.cancellation_status ?? "none";
    return {
      uuid: canceled.uuid ?? params.uuid,
      cancelledAt: new Date().toISOString(),
      reason: params.reason,
      acuseFolio: canceled.id,
      facturapiInvoiceId: canceled.id,
      cancellationStatus,
    };
  }
}
