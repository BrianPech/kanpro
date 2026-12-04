import type { PayrollEmployeeItem } from "../types/payroll";
import { buildZipArchive } from "./zip-archive";

export interface SuaExportSkipped {
  employeeId: string;
  employeeName: string;
  reason: string;
}

export interface SuaExportResult {
  asegTxt: string;
  movsTxt: string;
  zipBytes: Uint8Array;
  zipFileName: string;
  insuredCount: number;
  movementsCount: number;
  skipped: SuaExportSkipped[];
}

function toAsciiUpper(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/Ñ/gi, "N")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function padRight(value: string, length: number): string {
  return value.slice(0, length).padEnd(length, " ");
}

function formatDateDdMmYyyy(isoDate: string | null | undefined, fallbackIso: string): string {
  const source = isoDate && /^\d{4}-\d{2}-\d{2}/.test(isoDate) ? isoDate : fallbackIso;
  const match = source.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "01012026";
  return `${match[3]}${match[2]}${match[1]}`;
}

function formatSbcSua(sbcDaily: number): string {
  const cents = Math.max(0, Math.min(9999999, Math.round(sbcDaily * 100)));
  return String(cents).padStart(7, "0");
}

function formatSuaName(fullName: string): string {
  const parts = toAsciiUpper(fullName).split(" ").filter(Boolean);
  if (parts.length >= 3) {
    const materno = parts[parts.length - 1];
    const paterno = parts[parts.length - 2];
    const nombre = parts.slice(0, parts.length - 2).join(" ");
    return `${paterno}$${materno}$${nombre}`;
  }
  if (parts.length === 2) {
    return `${parts[1]}$$${parts[0]}`;
  }
  return parts[0] || "TRABAJADOR";
}

function mapInfonavitSuaType(discountType: string | undefined): string {
  if (discountType === "porcentaje") return "1";
  if (discountType === "cuota_fija") return "2";
  if (discountType === "vsm_uma") return "3";
  return " ";
}

/**
 * Genera los archivos de importación del Sistema Único de Autodeterminación (SUA):
 * - ASEG.TXT: asegurados activos + SBC integrado + crédito INFONAVIT
 * - MOVS.TXT: incidencias de ausentismo (11) e incapacidades IMSS (12) del periodo
 * Y los empaqueta en un archivo ZIP listo para descarga.
 */
export function generateSuaExportBundle(params: {
  employees: PayrollEmployeeItem[];
  imssPatronalRegistry: string;
  periodStartDate: string;
  periodEndDate: string;
}): SuaExportResult {
  const { employees, imssPatronalRegistry, periodStartDate, periodEndDate } = params;
  const regPatronal = padRight(toAsciiUpper(imssPatronalRegistry).replace(/\s+/g, ""), 11);

  const asegLines: string[] = [];
  const movsLines: string[] = [];
  const skipped: SuaExportSkipped[] = [];

  for (const emp of employees) {
    const nssClean = (emp.nss ?? "").replace(/\D/g, "");
    if (nssClean.length !== 11) {
      skipped.push({
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        reason: "NSS inválido o faltante (requiere 11 dígitos).",
      });
      continue;
    }

    const rfc = padRight(toAsciiUpper(emp.rfc ?? "").replace(/\s+/g, ""), 13);
    const curp = padRight(toAsciiUpper(emp.curp ?? "").replace(/\s+/g, ""), 18);
    const suaName = padRight(formatSuaName(emp.employeeName), 50);
    const hireDateStr = formatDateDdMmYyyy(emp.hireDate, periodStartDate);
    const sbcStr = formatSbcSua(emp.sbcDaily ?? emp.dailySalary ?? 0);

    const creditNumber = padRight(
      (emp.infonavitCredit?.creditNumber ?? "").replace(/\D/g, ""),
      10
    );
    const creditType = mapInfonavitSuaType(emp.infonavitCredit?.discountType);
    const creditValue = emp.infonavitCredit
      ? String(Math.round(emp.infonavitCredit.discountValue * 10000)).padStart(8, "0")
      : "        ";

    // ASEG.TXT (especificación SUA importación de trabajadores)
    asegLines.push(
      [
        regPatronal, // Registro patronal (11)
        nssClean, // NSS (11)
        rfc, // RFC (13)
        curp, // CURP (18)
        suaName, // Nombre formato PATERNO$MATERNO$NOMBRE (50)
        "1", // Tipo trabajador (1 = Permanente)
        "0", // Jornada reducida (0 = Normal)
        hireDateStr, // Fecha de alta DDMMAAAA (8)
        sbcStr, // SBC 5 enteros + 2 dec (7)
        padRight(toAsciiUpper(emp.employeeCode ?? ""), 17), // Clave ubicación / empleado (17)
        creditNumber, // Núm. crédito INFONAVIT (10)
        creditType, // Tipo descuento INFONAVIT (1/2/3)
        creditValue, // Valor descuento INFONAVIT (8)
      ].join("")
    );

    const movDate = formatDateDdMmYyyy(periodEndDate, periodEndDate);

    // MOVS.TXT: Ausentismos injustificados (clave 11)
    const absences = Math.trunc(emp.unjustifiedAbsences || 0);
    if (absences > 0) {
      movsLines.push(
        [
          regPatronal,
          nssClean,
          "11", // Clave SUA: Ausentismo
          movDate,
          "        ", // Folio incapacidad (vacío en ausentismo)
          String(Math.min(99, absences)).padStart(2, "0"),
          "0000000",
        ].join("")
      );
    }

    // MOVS.TXT: Incapacidades IMSS (clave 12)
    const disabilityDays = Math.trunc(emp.imssDisabilityDays || 0);
    if (disabilityDays > 0) {
      movsLines.push(
        [
          regPatronal,
          nssClean,
          "12", // Clave SUA: Incapacidad
          movDate,
          "IMSS0001", // Folio de referencia
          String(Math.min(99, disabilityDays)).padStart(2, "0"),
          sbcStr,
        ].join("")
      );
    }
  }

  const asegTxt = asegLines.join("\r\n");
  const movsTxt = movsLines.join("\r\n");
  const encoder = new TextEncoder();

  const entries = [{ name: "ASEG.TXT", data: encoder.encode(asegTxt) }];
  if (movsLines.length > 0) {
    entries.push({ name: "MOVS.TXT", data: encoder.encode(movsTxt) });
  }

  const dateTag = periodEndDate.replace(/-/g, "");
  return {
    asegTxt,
    movsTxt,
    zipBytes: buildZipArchive(entries),
    zipFileName: `SUA_IMSS_${dateTag}.zip`,
    insuredCount: asegLines.length,
    movementsCount: movsLines.length,
    skipped,
  };
}
