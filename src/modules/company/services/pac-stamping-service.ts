/**
 * pac-stamping-service.ts
 * Contrato IPacProvider y conector Sandbox para certificación y emisión del
 * Timbre Fiscal Digital (TFD 1.1) sobre CFDI 4.0 con Complemento de Nómina 1.2.
 */

import { randomUUID } from "node:crypto";
import {
  buildCfdiPayrollXml,
  type GenerateCfdiPayrollParams,
} from "../utils/sat-cfdi-payroll-generator";

export interface PacStampOptions {
  pacRfc?: string;
  satCertNumber?: string;
  idempotencyKey?: string;
  async?: boolean;
  externalId?: string;
}

export interface PacStampResult {
  uuid: string; // Folio Fiscal SAT RFC 4122 v4 (vacío si status === "pending")
  xml: string; // XML CFDI 4.0 sellado y timbrado (vacío si status === "pending")
  stampDate: string; // Fecha y hora oficial del timbrado
  satSeal: string; // Sello digital del SAT
  cfdSeal: string; // Sello digital del contribuyente
  pacRfc: string; // RFC del Proveedor Autorizado de Certificación
  satCertNumber: string; // Número de certificado del SAT
  qrCode: string; // URL oficial SAT para verificación fiscal
  facturapiInvoiceId?: string;
  status?: "valid" | "pending" | "failed";
  series?: string;
  folioNumber?: number;
}

export type SatCancellationReason = "01" | "02" | "03" | "04";

export const SAT_CANCELLATION_REASONS: Record<SatCancellationReason, string> = {
  "01": "01 — Comprobante emitido con errores con relación",
  "02": "02 — Comprobante emitido con errores sin relación",
  "03": "03 — No se llevó a cabo la operación",
  "04": "04 — Operación nominativa relacionada en factura global",
};

export interface PacCancelParams {
  uuid: string;
  emisorRfc: string;
  reason: SatCancellationReason;
  replacementUuid?: string;
  facturapiInvoiceId?: string;
}

export interface PacCancelResult {
  uuid: string;
  cancelledAt: string;
  reason: SatCancellationReason;
  acuseFolio: string;
  facturapiInvoiceId?: string;
  cancellationStatus?: "pending" | "verifying" | "accepted" | "rejected" | "expired" | "none";
}

/**
 * Estrategia desacoplada para proveedores de timbrado PAC (Sandbox, Facturapi, Finkok, SW, etc.)
 */
export interface IPacProvider {
  readonly mode: "sandbox" | "production";
  readonly requiresFiscalValidation?: boolean;
  stampPayrollReceipt(
    params: GenerateCfdiPayrollParams,
    options?: PacStampOptions
  ): Promise<PacStampResult>;
  cancelPayrollReceipt?(params: PacCancelParams): Promise<PacCancelResult>;
}

async function computeSha256Base64(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = encoder.encode(data);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Implementación local de pruebas (Sandbox) que genera UUID v4, sellos SHA-256 y TFD 1.1.
 * shortcut: timbrado simulado sin conexión a PAC SAT; sustituir inyectando un IPacProvider productivo al contratar PAC.
 */
export class SandboxPacProvider implements IPacProvider {
  public readonly mode = "sandbox" as const;
  public static readonly DEFAULT_PAC_RFC = "SAT970701NN3";
  public static readonly DEFAULT_SAT_CERT_NUMBER = "30001000000500003416";

  async stampPayrollReceipt(
    params: GenerateCfdiPayrollParams,
    options?: PacStampOptions
  ): Promise<PacStampResult> {
    const pacRfc = options?.pacRfc || SandboxPacProvider.DEFAULT_PAC_RFC;
    const satCertNumber = options?.satCertNumber || SandboxPacProvider.DEFAULT_SAT_CERT_NUMBER;

    const baseXml = buildCfdiPayrollXml(params);
    const uuid = randomUUID().toUpperCase();
    const stampDate = new Date().toISOString().replace(/\.\d{3}Z$/, "");

    const cfdSeal = await computeSha256Base64(baseXml + uuid);
    const cadenaOriginalTfd = `||1.1|${uuid}|${stampDate}|${pacRfc}|${cfdSeal}|${satCertNumber}||`;
    const satSeal = await computeSha256Base64(cadenaOriginalTfd);

    const tfdXml = `<tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.sat.gob.mx/TimbreFiscalDigital http://www.sat.gob.mx/sitio_internet/cfd/TimbreFiscalDigital/TimbreFiscalDigitalv11.xsd" Version="1.1" UUID="${uuid}" FechaTimbrado="${stampDate}" RfcProvCertif="${pacRfc}" SelloCFD="${cfdSeal}" NoCertificadoSAT="${satCertNumber}" SelloSAT="${satSeal}"/>`;

    const stampedXml = baseXml.replace("</cfdi:Complemento>", `  ${tfdXml}\n  </cfdi:Complemento>`);

    const total = (Math.round(params.conceptos.netoAPagar * 100) / 100).toFixed(2);
    const selloEnd = cfdSeal.slice(-8);
    const qrCode = `https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=${uuid}&re=${encodeURIComponent(
      params.emisor.rfc
    )}&rr=${encodeURIComponent(params.receptor.rfc)}&tt=${total}&fe=${selloEnd}`;

    return {
      uuid,
      xml: stampedXml,
      stampDate,
      satSeal,
      cfdSeal,
      pacRfc,
      satCertNumber,
      qrCode,
    };
  }

  async cancelPayrollReceipt(params: PacCancelParams): Promise<PacCancelResult> {
    if (params.reason === "01" && !params.replacementUuid?.trim()) {
      throw new Error("El motivo 01 del SAT requiere el Folio Fiscal (UUID) sustituto.");
    }
    const cancelledAt = new Date().toISOString().replace(/\.\d{3}Z$/, "");
    const acuseFolio = `ACUSE-${randomUUID().slice(0, 8).toUpperCase()}`;
    return {
      uuid: params.uuid,
      cancelledAt,
      reason: params.reason,
      acuseFolio,
    };
  }
}

const defaultSandboxPacProvider = new SandboxPacProvider();

/**
 * Fachada estática retrocompatible; delega al SandboxPacProvider por defecto.
 */
export class PacStampingService {
  public static readonly DEFAULT_PAC_RFC = SandboxPacProvider.DEFAULT_PAC_RFC;
  public static readonly DEFAULT_SAT_CERT_NUMBER = SandboxPacProvider.DEFAULT_SAT_CERT_NUMBER;

  public static async stampPayrollReceipt(
    params: GenerateCfdiPayrollParams,
    options?: PacStampOptions
  ): Promise<PacStampResult> {
    return defaultSandboxPacProvider.stampPayrollReceipt(params, options);
  }
}
