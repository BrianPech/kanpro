import { PayrollEmployeeItem } from "../types/payroll";
import { escapeCsvCell, escapeQuotedCsvCell } from "./csv-sanitizer";

export type BankLayoutType =
  | "bbva"
  | "banorte"
  | "stp"
  | "santander"
  | "citibanamex"
  | "hsbc"
  | "csv_universal";

export interface GenerateLayoutResult {
  content: string;
  fileName: string;
  mimeType: string;
  includedCount?: number;
  skippedCount?: number;
}

/**
 * Contrato Strategy para la generación de archivos de dispersión bancaria
 */
export interface IBankLayoutStrategy {
  generate(
    employees: PayrollEmployeeItem[],
    periodName: string,
    companyRfc?: string
  ): GenerateLayoutResult;
}

/**
 * Estrategia de Layout para BBVA México (Pagos Interbancarios TXT)
 */
export class BbvaLayoutStrategy implements IBankLayoutStrategy {
  generate(
    employees: PayrollEmployeeItem[],
    periodName: string
  ): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const lines = employees.map((emp) => {
      const clabe = (emp.bankAccount?.clabe || "").padEnd(18, "0").slice(0, 18);
      const importe = emp.netPayEstimated.toFixed(2).padStart(13, "0");
      const nombre = (emp.employeeName || "COLABORADOR").toUpperCase().padEnd(30, " ").slice(0, 30);
      const concepto = `NOMINA ${periodName}`.toUpperCase().padEnd(30, " ").slice(0, 30);
      return `40\t${clabe}\t${importe}\t${nombre}\t${concepto}`;
    });

    return {
      content: lines.join("\r\n"),
      fileName: `LAYOUT_BBVA_NOMINA_${dateStr}.txt`,
      mimeType: "text/plain;charset=utf-8;",
    };
  }
}

/**
 * Estrategia de Layout para Banorte (Layout B-Net TXT)
 */
export class BanorteLayoutStrategy implements IBankLayoutStrategy {
  generate(
    employees: PayrollEmployeeItem[],
    _periodName: string
  ): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const lines = employees.map((emp, idx) => {
      const numConsecutivo = String(idx + 1).padStart(5, "0");
      const clabe = (emp.bankAccount?.clabe || "").padEnd(18, "0").slice(0, 18);
      const importe = emp.netPayEstimated.toFixed(2);
      const nombre = (emp.employeeName || "COLABORADOR").toUpperCase().slice(0, 40);
      return `${numConsecutivo}|${clabe}|${importe}|01|NOMINA|${nombre}`;
    });

    return {
      content: lines.join("\r\n"),
      fileName: `LAYOUT_BANORTE_NOMINA_${dateStr}.txt`,
      mimeType: "text/plain;charset=utf-8;",
    };
  }
}

/**
 * Estrategia de Layout para STP (SPEI Masivo CSV)
 */
export class StpLayoutStrategy implements IBankLayoutStrategy {
  generate(
    employees: PayrollEmployeeItem[],
    periodName: string,
    companyRfc = "KAN180101XYZ"
  ): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const headers = [
      "Institución",
      "Cuenta Beneficiario",
      "Nombre Beneficiario",
      "Monto",
      "Concepto de Pago",
      "Referencia Numérica",
      "RFC Beneficiario",
    ];
    const rows = employees.map((emp, idx) => {
      const clabe = emp.bankAccount?.clabe || "";
      return [
        escapeQuotedCsvCell("90646"),
        escapeQuotedCsvCell(clabe),
        escapeQuotedCsvCell(emp.employeeName),
        emp.netPayEstimated.toFixed(2),
        escapeQuotedCsvCell(`NOMINA ${periodName.toUpperCase()}`),
        escapeQuotedCsvCell(String(idx + 1).padStart(7, "0")),
        escapeQuotedCsvCell(companyRfc),
      ];
    });

    return {
      content: [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n"),
      fileName: `LAYOUT_STP_SPEI_${dateStr}.csv`,
      mimeType: "text/csv;charset=utf-8;",
    };
  }
}

/**
 * Estrategia Universal (CSV con BOM UTF-8 para Excel y Bancas Generales)
 */
export class UniversalCsvLayoutStrategy implements IBankLayoutStrategy {
  generate(
    employees: PayrollEmployeeItem[],
    periodName: string
  ): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const headers = [
      "No.",
      "Colaborador",
      "Puesto",
      "Departamento",
      "Banco",
      "Cuenta_CLABE_18_Digitos",
      "Sueldo_Base_Quincenal",
      "Horas_Extra",
      "Bonos_Totales",
      "Deducciones_Totales",
      "Importe_Neto_Dispersar",
      "Concepto",
    ];

    const rows = employees.map((emp, idx) => [
      String(idx + 1),
      escapeQuotedCsvCell(emp.employeeName),
      escapeQuotedCsvCell(emp.jobTitle),
      escapeQuotedCsvCell(emp.department),
      escapeQuotedCsvCell(emp.bankAccount?.bankName || "BBVA México"),
      escapeQuotedCsvCell(emp.bankAccount?.clabe || ""),
      emp.baseSalaryPeriod.toFixed(2),
      emp.overtimePay.toFixed(2),
      (emp.punctualityBonus + emp.attendanceBonus + emp.performanceBonus).toFixed(2),
      emp.totalDeductions.toFixed(2),
      emp.netPayEstimated.toFixed(2),
      escapeQuotedCsvCell(`PAGO PRE-NOMINA ${periodName.toUpperCase()}`),
    ]);

    const csv = "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    return {
      content: csv,
      fileName: `DISPERSION_BANCARIA_NOMINA_${dateStr}.csv`,
      mimeType: "text/csv;charset=utf-8;",
    };
  }
}

/**
 * Estrategia de Layout para Santander Enlace / H2H (TXT ancho fijo)
 */
export class SantanderLayoutStrategy implements IBankLayoutStrategy {
  generate(employees: PayrollEmployeeItem[], periodName: string): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const lines = employees.map((emp, idx) => {
      const seq = String(idx + 1).padStart(5, "0");
      const clabe = (emp.bankAccount?.clabe || "").padEnd(18, "0").slice(0, 18);
      const importe = String(Math.round(emp.netPayEstimated * 100)).padStart(15, "0");
      const nombre = (emp.employeeName || "COLABORADOR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .padEnd(40, " ")
        .slice(0, 40);
      const concepto = `NOMINA ${periodName}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .padEnd(30, " ")
        .slice(0, 30);
      return `2${seq}${clabe}${importe}${nombre}${concepto}${dateStr}`;
    });

    return {
      content: lines.join("\r\n"),
      fileName: `LAYOUT_SANTANDER_NOMINA_${dateStr}.txt`,
      mimeType: "text/plain;charset=utf-8;",
    };
  }
}

/**
 * Estrategia de Layout para Citibanamex (BancaNet Empresarial Layout D TXT)
 */
export class CitibanamexLayoutStrategy implements IBankLayoutStrategy {
  generate(employees: PayrollEmployeeItem[], periodName: string): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const totalCents = employees.reduce(
      (acc, emp) => acc + Math.round(emp.netPayEstimated * 100),
      0
    );
    const header = `1|${dateStr}|${String(employees.length).padStart(6, "0")}|${String(totalCents).padStart(18, "0")}|NOMINA`;
    const detail = employees.map((emp, idx) => {
      const clabe = (emp.bankAccount?.clabe || "").padEnd(18, "0").slice(0, 18);
      const importe = String(Math.round(emp.netPayEstimated * 100)).padStart(18, "0");
      const nombre = (emp.employeeName || "COLABORADOR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .slice(0, 55);
      return `3|${String(idx + 1).padStart(6, "0")}|40|${clabe}|${importe}|${nombre}|NOMINA ${periodName.toUpperCase().slice(0, 30)}`;
    });

    return {
      content: [header, ...detail].join("\r\n"),
      fileName: `LAYOUT_CITIBANAMEX_NOMINA_${dateStr}.txt`,
      mimeType: "text/plain;charset=utf-8;",
    };
  }
}

/**
 * Estrategia de Layout para HSBCnet (Dispersión SPEI CSV)
 */
export class HsbcLayoutStrategy implements IBankLayoutStrategy {
  generate(employees: PayrollEmployeeItem[], periodName: string): GenerateLayoutResult {
    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const headers = ["Secuencia", "CLABE", "Beneficiario", "Importe", "Divisa", "Referencia"];
    const rows = employees.map((emp, idx) => [
      String(idx + 1),
      escapeQuotedCsvCell(emp.bankAccount?.clabe || ""),
      escapeQuotedCsvCell(emp.employeeName),
      emp.netPayEstimated.toFixed(2),
      escapeQuotedCsvCell("MXN"),
      escapeQuotedCsvCell(`NOMINA ${periodName.replace(/"/g, "").toUpperCase().slice(0, 35)}`),
    ]);

    return {
      content: [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n"),
      fileName: `LAYOUT_HSBC_NOMINA_${dateStr}.csv`,
      mimeType: "text/csv;charset=utf-8;",
    };
  }
}

/**
 * Factory para instanciar la estrategia de layout bancario adecuada
 */
export class BankLayoutFactory {
  static create(layoutType: BankLayoutType): IBankLayoutStrategy {
    switch (layoutType) {
      case "bbva":
        return new BbvaLayoutStrategy();
      case "banorte":
        return new BanorteLayoutStrategy();
      case "stp":
        return new StpLayoutStrategy();
      case "santander":
        return new SantanderLayoutStrategy();
      case "citibanamex":
        return new CitibanamexLayoutStrategy();
      case "hsbc":
        return new HsbcLayoutStrategy();
      case "csv_universal":
      default:
        return new UniversalCsvLayoutStrategy();
    }
  }
}

/**
 * Fachada para generar el archivo de layout bancario para dispersión masiva de nómina
 */
export function generateBankDispersalLayout(
  employees: PayrollEmployeeItem[],
  periodName: string,
  layoutType: BankLayoutType = "csv_universal",
  companyRfc = "KAN180101XYZ"
): GenerateLayoutResult {
  // Only employees with valid 18-digit CLABE accounts can be included in bank dispersal layouts
  const validEmployees = employees.filter(
    (emp) => emp.bankAccount?.clabe && /^\d{18}$/.test(emp.bankAccount.clabe.trim())
  );

  if (validEmployees.length === 0) {
    throw new Error(
      "No hay colaboradores con cuenta CLABE interbancaria válida (18 dígitos) para generar el archivo de dispersión."
    );
  }

  const strategy = BankLayoutFactory.create(layoutType);
  const result = strategy.generate(validEmployees, periodName, companyRfc);
  return {
    ...result,
    includedCount: validEmployees.length,
    skippedCount: employees.length - validEmployees.length,
  };
}
