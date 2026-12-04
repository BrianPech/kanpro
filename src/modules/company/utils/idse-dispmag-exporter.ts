import type { PayrollEmployeeItem } from "../types/payroll";

export type IdseMovementType = "08" | "07" | "02"; // 08=Reingreso/Alta, 07=Modificación SBC, 02=Baja

export interface IdseDispmagSkipped {
  employeeId: string;
  employeeName: string;
  reason: string;
}

export interface IdseDispmagResult {
  content: string;
  fileName: string;
  includedCount: number;
  skipped: IdseDispmagSkipped[];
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

function formatDateDdMmYyyy(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "01012026";
  return `${match[3]}${match[2]}${match[1]}`;
}

function formatSbcDispmag(sbcDaily: number): string {
  const cents = Math.max(0, Math.min(999999, Math.round(sbcDaily * 100)));
  return String(cents).padStart(6, "0");
}

function splitMexicanFullName(fullName: string): {
  paterno: string;
  materno: string;
  nombre: string;
} {
  const clean = toAsciiUpper(fullName);
  const parts = clean.split(" ").filter(Boolean);
  if (parts.length === 0) return { paterno: "SIN", materno: "APELLIDO", nombre: "TRABAJADOR" };
  if (parts.length === 1) return { paterno: parts[0], materno: "", nombre: parts[0] };
  if (parts.length === 2) return { paterno: parts[1], materno: "", nombre: parts[0] };
  // Convención MX común: Nombre(s) + Apellido Paterno + Apellido Materno
  const materno = parts[parts.length - 1];
  const paterno = parts[parts.length - 2];
  const nombre = parts.slice(0, parts.length - 2).join(" ");
  return { paterno, materno, nombre };
}

/**
 * Genera el archivo de lote IDSE (formato plano DISPMAG del IMSS) con el Salario Base
 * de Cotización integrado (Art. 27 LSS) para los colaboradores del periodo.
 */
export function generateIdseDispmagFile(params: {
  employees: PayrollEmployeeItem[];
  imssPatronalRegistry: string;
  movementDateIso: string;
  movementType?: IdseMovementType;
  guideNumber?: string;
}): IdseDispmagResult {
  const {
    employees,
    imssPatronalRegistry,
    movementDateIso,
    movementType = "07",
    guideNumber = "00001",
  } = params;

  const regPatronalClean = toAsciiUpper(imssPatronalRegistry).replace(/\s+/g, "");
  const regPatronal = padRight(regPatronalClean, 11);
  const formattedDate = formatDateDdMmYyyy(movementDateIso);
  const cleanGuide = guideNumber.replace(/\D/g, "").padStart(5, "0").slice(0, 5);

  const lines: string[] = [];
  const skipped: IdseDispmagSkipped[] = [];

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

    const sbcDaily = emp.sbcDaily ?? emp.dailySalary ?? 0;
    if (sbcDaily <= 0) {
      skipped.push({
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        reason: "SBC diario inválido o igual a cero.",
      });
      continue;
    }

    const { paterno, materno, nombre } = splitMexicanFullName(emp.employeeName);
    const curp = padRight(toAsciiUpper(emp.curp ?? "").replace(/\s+/g, ""), 18);
    const workerKey = padRight(toAsciiUpper(emp.employeeCode ?? emp.employeeId.slice(0, 10)), 10);

    // Estructura oficial DISPMAG (ancho fijo 168 chars por registro)
    const record = [
      regPatronal, // 1-11: Registro patronal (11)
      nssClean, // 12-22: NSS (11)
      padRight(paterno, 27), // 23-49: Apellido paterno (27)
      padRight(materno, 27), // 50-76: Apellido materno (27)
      padRight(nombre, 27), // 77-103: Nombre (27)
      formatSbcDispmag(sbcDaily), // 104-109: SBC 4 enteros + 2 dec (6)
      "      ", // 110-115: Filler (6)
      "1", // 116: Tipo trabajador (1 = Permanente)
      "0", // 117: Tipo salario (0 = Fijo)
      "0", // 118: Semana/jornada reducida (0 = Normal)
      formattedDate, // 119-126: Fecha movimiento DDMMAAAA (8)
      movementType, // 127-128: Tipo movimiento (08/07/02)
      "     ", // 129-133: Filler (5)
      cleanGuide, // 134-138: Guía (5)
      workerKey, // 139-148: Clave trabajador (10)
      " ", // 149: Filler (1)
      curp, // 150-167: CURP (18)
      "9", // 168: Identificador de formato
    ].join("");

    lines.push(record);
  }

  // Registro sumario / control al final del lote
  if (lines.length > 0) {
    const countStr = String(lines.length).padStart(6, "0");
    lines.push(`${"*".repeat(56)}${countStr}${" ".repeat(71)}${cleanGuide}${" ".repeat(29)}9`);
  }

  const dateTag = movementDateIso.replace(/-/g, "");
  return {
    content: lines.join("\r\n"),
    fileName: `IDSE_DISPMAG_${movementType}_${dateTag}.txt`,
    includedCount: Math.max(0, lines.length > 0 ? lines.length - 1 : 0),
    skipped,
  };
}
