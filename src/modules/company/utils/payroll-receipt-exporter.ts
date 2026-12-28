import type {
  CompanyPayrollFiscalInfo,
  PayrollEmployeeItem,
} from "../types/payroll";
import {
  buildPayrollReceiptLines,
  PAYROLL_RECEIPT_LEGAL_DISCLAIMER,
  type PayrollReceiptConceptLine,
} from "./payroll-concepts-catalog";

export interface PrintablePayrollReceiptsParams {
  employees: PayrollEmployeeItem[];
  companyFiscal: CompanyPayrollFiscalInfo;
  periodName: string;
  startDate: string;
  endDate: string;
  periodType?: string;
  periodNumber?: number;
  receiptsPerPage?: 1 | 2;
}

const SHORT_MONTHS_ES = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

function escapeHtml(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeSafeImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || (trimmed.startsWith("/") && !trimmed.startsWith("//"))) {
    return trimmed;
  }
  return null;
}

function formatMoney(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${abs}`;
}

function formatReceiptDate(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return escapeHtml(isoDate);
  const monthIdx = Number(match[2]) - 1;
  const monthLabel = SHORT_MONTHS_ES[monthIdx] ?? match[2];
  return `${match[3]}/${monthLabel}/${match[1]}`;
}

function formatPeriodLabel(periodType?: string): string {
  const freq = (periodType || "quincenal").toLowerCase();
  if (freq === "semanal") return "Semana";
  if (freq === "catorcenal") return "Catorcena";
  if (freq === "mensual") return "Mes";
  return "Quincena";
}

function renderConceptRows(lines: PayrollReceiptConceptLine[]): string {
  return lines
    .map(
      (line) => `
      <tr>
        <td class="code">${escapeHtml(line.code)}</td>
        <td class="concept">${escapeHtml(line.label)}</td>
        <td class="amount">${formatMoney(line.amount)}</td>
      </tr>`
    )
    .join("");
}

function renderSingleReceipt(
  emp: PayrollEmployeeItem,
  params: PrintablePayrollReceiptsParams,
  index: number
): string {
  const { companyFiscal, startDate, endDate, periodType, periodNumber } = params;
  const { perceptions, deductions } = buildPayrollReceiptLines(emp);
  const empNum = emp.employeeCode?.trim() || String(index + 1);
  const dailySalary = emp.dailySalary ?? (emp.monthlySalary ? emp.monthlySalary / 30 : 0);
  const sbcDaily = emp.sbcDaily ?? 0;

  return `
  <section class="receipt">
    <header class="receipt-header">
      <div class="brand">
        ${
          sanitizeSafeImageUrl(companyFiscal.logoUrl)
            ? `<img src="${escapeHtml(sanitizeSafeImageUrl(companyFiscal.logoUrl))}" alt="${escapeHtml(companyFiscal.legalName)}" class="logo" />`
            : `<div class="brand-text">K&apos;anPro</div>`
        }
      </div>
      <div class="company-info">
        <h1 class="company-name">${escapeHtml(companyFiscal.legalName)}</h1>
        <div class="company-meta">
          <span><strong>R.F.C.:</strong> ${escapeHtml(companyFiscal.rfc) || "Pendiente"}</span>
          <span><strong>Registro Patronal IMSS:</strong> ${escapeHtml(companyFiscal.imssPatronalRegistry) || "Pendiente"}</span>
        </div>
        <div class="company-address">
          ${escapeHtml(companyFiscal.fiscalAddress) || ""}${
            companyFiscal.contactPhone
              ? ` · Tel. ${escapeHtml(companyFiscal.contactPhone)}`
              : ""
          }
        </div>
      </div>
    </header>

    <div class="employee-grid">
      <div class="row">
        <span class="col-wide"><strong>RECIBO DE NÓMINA:</strong> ${escapeHtml(empNum)} &nbsp; ${escapeHtml(emp.employeeName)}</span>
        <span><strong>CURP:</strong> ${escapeHtml(emp.curp) || "—"}</span>
        <span><strong>Afil. IMSS:</strong> ${escapeHtml(emp.nss) || "—"}</span>
      </div>
      <div class="row">
        <span><strong>Departamento:</strong> ${escapeHtml(emp.department)}</span>
        <span><strong>Fecha Ingreso:</strong> ${formatReceiptDate(emp.hireDate)}</span>
        <span><strong>Salario Diario:</strong> $${formatMoney(dailySalary)}</span>
        <span><strong>SBC:</strong> $${formatMoney(sbcDaily)}</span>
      </div>
      <div class="row">
        <span><strong>Puesto:</strong> ${escapeHtml(emp.jobTitle)}</span>
        <span><strong>${escapeHtml(formatPeriodLabel(periodType))}:</strong> ${periodNumber ?? "—"}</span>
        <span><strong>Días Pagados:</strong> ${emp.daysWorked}</span>
        <span><strong>Fechas:</strong> ${formatReceiptDate(startDate)} a ${formatReceiptDate(endDate)}</span>
      </div>
    </div>

    <div class="columns">
      <div class="col-box">
        <div class="col-title">Percepciones</div>
        <table class="concept-table">
          <tbody>
            ${renderConceptRows(perceptions)}
          </tbody>
        </table>
        <div class="col-total">
          <span>Total de Percepciones</span>
          <span>$${formatMoney(emp.totalPerceptions)}</span>
        </div>
      </div>

      <div class="col-box">
        <div class="col-title">Deducciones</div>
        <table class="concept-table">
          <tbody>
            ${renderConceptRows(deductions)}
          </tbody>
        </table>
        <div class="col-total">
          <span>Total de Deducciones</span>
          <span>$${formatMoney(emp.totalDeductions)}</span>
        </div>
      </div>
    </div>

    <footer class="receipt-footer">
      <div class="net-and-sign">
        <div class="net-box">
          <span class="net-label">NETO A PAGAR</span>
          <span class="net-value">$${formatMoney(emp.netPayEstimated)}</span>
        </div>
        <div class="sign-box">
          <div class="sign-line"></div>
          <div class="sign-label">Nombre y Firma</div>
        </div>
      </div>
      <p class="legal-disclaimer">${escapeHtml(PAYROLL_RECEIPT_LEGAL_DISCLAIMER)}</p>
    </footer>
  </section>`;
}

/**
 * Construye el documento HTML autocontenido (tamaño carta, @media print limpio)
 * para uno o múltiples recibos de nómina estilo Nominax.
 */
export function buildPayrollReceiptsHtml(
  params: PrintablePayrollReceiptsParams
): string {
  const perPage = params.receiptsPerPage ?? 1;
  const title =
    params.employees.length === 1
      ? `Recibo de Nómina - ${params.employees[0].employeeName} (${params.periodName})`
      : `Recibos de Nómina - ${params.periodName} (${params.employees.length})`;

  const blocks = params.employees
    .map((emp, idx) => {
      const shouldBreak =
        idx < params.employees.length - 1 && (idx + 1) % perPage === 0;
      return `${renderSingleReceipt(emp, params, idx)}${
        shouldBreak ? '<div class="page-break"></div>' : ""
      }`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: letter; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 16px;
      font-size: 11px;
      line-height: 1.4;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 16px;
      padding-bottom: 10px;
      border-bottom: 1px solid #e2e8f0;
    }
    .btn {
      border: 1px solid #cbd5e1;
      background: #0f172a;
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .receipt {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 16px 18px;
      margin-bottom: 18px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .receipt-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1.5px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .brand { min-width: 110px; }
    .logo { max-height: 40px; max-width: 140px; object-fit: contain; }
    .brand-text { font-size: 20px; font-weight: 800; color: #0f172a; letter-spacing: -0.5px; }
    .company-info { flex: 1; text-align: center; }
    .company-name { font-size: 15px; font-weight: 800; margin: 0 0 3px 0; text-transform: uppercase; }
    .company-meta { display: flex; justify-content: center; gap: 18px; flex-wrap: wrap; font-size: 10.5px; }
    .company-address { font-size: 10px; color: #475569; margin-top: 2px; }
    .employee-grid {
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 8px;
      margin-bottom: 10px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 10.5px;
    }
    .employee-grid .row {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 16px;
    }
    .columns {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-bottom: 14px;
    }
    .col-box {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 110px;
    }
    .col-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: #475569;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin-bottom: 6px;
    }
    .concept-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    .concept-table td { padding: 2px 4px; vertical-align: top; }
    .concept-table td.code { width: 36px; font-family: ui-monospace, monospace; color: #475569; }
    .concept-table td.amount { text-align: right; white-space: nowrap; font-weight: 500; }
    .col-total {
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #0f172a;
      padding-top: 5px;
      margin-top: 8px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .receipt-footer { padding-top: 6px; }
    .net-and-sign {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      margin-bottom: 12px;
    }
    .net-box { display: flex; align-items: baseline; gap: 18px; }
    .net-label { font-weight: 700; font-size: 11px; }
    .net-value {
      font-weight: 800;
      font-size: 14px;
      text-decoration: underline;
      font-variant-numeric: tabular-nums;
    }
    .sign-box { width: 230px; text-align: center; }
    .sign-line { border-top: 1px solid #0f172a; margin-bottom: 3px; }
    .sign-label { font-size: 10px; font-weight: 600; }
    .legal-disclaimer {
      font-size: 9.5px;
      color: #334155;
      margin: 0;
      line-height: 1.35;
    }
    .page-break { page-break-after: always; break-after: page; }
    @media print {
      body { padding: 0; }
      .toolbar { display: none; }
      .receipt { border: none; padding: 8px 4px; margin-bottom: 12px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="btn" onclick="window.print()">Imprimir / Guardar PDF</button>
  </div>
  ${blocks}
</body>
</html>`;
}

function printViaHiddenIframe(html: string): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  iframe.srcdoc = html;
  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      iframe.remove();
      return;
    }
    win.focus();
    win.print();
    setTimeout(() => iframe.remove(), 1000);
  };
  document.body.appendChild(iframe);
}

/**
 * Abre una ventana de impresión limpia (sin sidebar ni UI del dashboard)
 * para imprimir o guardar como PDF uno o todos los recibos del periodo.
 * Si el navegador bloquea pop-ups, cae automáticamente a un iframe oculto.
 */
export function openPrintablePayrollReceipts(
  params: PrintablePayrollReceiptsParams
): void {
  if (typeof window === "undefined") return;
  if (params.employees.length === 0) {
    throw new Error("No hay recibos de colaboradores para imprimir.");
  }

  const html = buildPayrollReceiptsHtml(params);
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    printViaHiddenIframe(html);
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 200);
}

export interface PrintableSettlementLetterParams {
  employee: PayrollEmployeeItem;
  companyFiscal: CompanyPayrollFiscalInfo;
  reason: "renuncia" | "mutuo_acuerdo" | "despido_injustificado";
  terminationDate: string;
  estimate: {
    dailySalary: number;
    yearsOfService: number;
    daysWorkedInYear: number;
    pendingSalaryPay: number;
    proportionalAguinaldo: number;
    vacationPay: number;
    vacationPremiumPay: number;
    constitutionalIndemnity: number;
    twentyDaysPerYear: number;
    seniorityPremium: number;
    totalGross: number;
  };
}

const SETTLEMENT_TITLE: Record<PrintableSettlementLetterParams["reason"], string> = {
  renuncia: "CARTA DE FINIQUITO POR RENUNCIA VOLUNTARIA",
  mutuo_acuerdo: "CONVENIO DE FINIQUITO POR MUTUO ACUERDO",
  despido_injustificado: "CÁLCULO DE LIQUIDACIÓN E INDEMNIZACIÓN (LFT)",
};

export function buildSettlementLetterHtml(params: PrintableSettlementLetterParams): string {
  const { employee, companyFiscal, reason, terminationDate, estimate } = params;
  const isLiquidacion = reason === "despido_injustificado";
  const rows: Array<{ label: string; basis: string; amount: number }> = [
    { label: "Salarios devengados pendientes", basis: "Art. 82 LFT", amount: estimate.pendingSalaryPay },
    { label: "Aguinaldo proporcional", basis: "Art. 87 LFT", amount: estimate.proportionalAguinaldo },
    { label: "Vacaciones proporcionales / pendientes", basis: "Art. 76 y 79 LFT", amount: estimate.vacationPay },
    { label: "Prima vacacional (25%)", basis: "Art. 80 LFT", amount: estimate.vacationPremiumPay },
  ];

  if (isLiquidacion || estimate.seniorityPremium > 0) {
    rows.push(
      { label: "Indemnización constitucional (3 meses)", basis: "Art. 48 LFT", amount: estimate.constitutionalIndemnity },
      { label: "20 días de salario por año de servicio", basis: "Art. 50 LFT", amount: estimate.twentyDaysPerYear },
      { label: "Prima de antigüedad (12 días/año, tope 2 SMG)", basis: "Art. 162 LFT", amount: estimate.seniorityPremium }
    );
  }

  const rowsHtml = rows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.label)}</td>
        <td class="muted">${escapeHtml(r.basis)}</td>
        <td class="amount">$${formatMoney(r.amount)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="es-MX">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(SETTLEMENT_TITLE[reason])} — ${escapeHtml(employee.employeeName)}</title>
  <style>
    @page { size: letter; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; font-size: 12px; line-height: 1.5; margin: 0; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 18px; }
    .company { font-size: 16px; font-weight: 700; margin: 0 0 4px; }
    .meta { color: #4b5563; font-size: 11px; }
    .title { text-align: center; font-size: 14px; font-weight: 700; letter-spacing: 0.04em; margin: 0 0 16px; color: #0f766e; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 16px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-bottom: 18px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th, td { border-bottom: 1px solid #e5e7eb; padding: 8px 6px; text-align: left; }
    th { background: #f3f4f6; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
    td.amount, th.amount { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    td.muted { color: #6b7280; font-size: 11px; }
    .total-row td { border-top: 2px solid #0f766e; border-bottom: none; font-size: 14px; font-weight: 700; color: #0f766e; padding-top: 10px; }
    .legal { font-size: 11px; color: #374151; text-align: justify; margin: 14px 0 36px; }
    .signatures { display: grid; grid-template-columns: repeat(2, 1fr); gap: 40px; margin-top: 48px; text-align: center; font-size: 11px; }
    .sig-line { border-top: 1px solid #374151; padding-top: 6px; }
  </style>
</head>
<body>
  <header class="header">
    <div>
      <h1 class="company">${escapeHtml(companyFiscal.legalName)}</h1>
      <div class="meta">RFC: ${escapeHtml(companyFiscal.rfc) || "Pendiente"} · Reg. Patronal IMSS: ${escapeHtml(companyFiscal.imssPatronalRegistry) || "Pendiente"}</div>
      ${companyFiscal.fiscalAddress ? `<div class="meta">${escapeHtml(companyFiscal.fiscalAddress)}</div>` : ""}
    </div>
    <div class="meta" style="text-align:right;">
      <div><strong>Fecha de baja:</strong> ${formatReceiptDate(terminationDate)}</div>
      <div><strong>Antigüedad:</strong> ${estimate.yearsOfService} año(s)</div>
    </div>
  </header>

  <h2 class="title">${escapeHtml(SETTLEMENT_TITLE[reason])}</h2>

  <div class="grid">
    <div><strong>Colaborador:</strong> ${escapeHtml(employee.employeeName)}</div>
    <div><strong>Puesto / Área:</strong> ${escapeHtml(employee.jobTitle)} · ${escapeHtml(employee.department)}</div>
    <div><strong>CURP:</strong> ${escapeHtml(employee.curp) || "—"}</div>
    <div><strong>NSS (IMSS):</strong> ${escapeHtml(employee.nss) || "—"}</div>
    <div><strong>Fecha de Ingreso:</strong> ${formatReceiptDate(employee.hireDate)}</div>
    <div><strong>Salario Diario:</strong> $${formatMoney(estimate.dailySalary)} MXN</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Concepto</th>
        <th>Fundamento LFT</th>
        <th class="amount">Importe Bruto</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr class="total-row">
        <td colspan="2">TOTAL BRUTO ESTIMADO (PREVIO A RETENCIÓN ISR ART. 95 LISR)</td>
        <td class="amount">$${formatMoney(estimate.totalGross)} MXN</td>
      </tr>
    </tbody>
  </table>

  <p class="legal">
    Recibí de <strong>${escapeHtml(companyFiscal.legalName)}</strong> el desglose correspondiente a la terminación de la relación laboral con fecha ${formatReceiptDate(terminationDate)}, manifestando que las prestaciones devengadas conforme a la Ley Federal del Trabajo han sido cuantificadas a mi entera satisfacción, sin perjuicio de las retenciones fiscales aplicables conforme al Art. 95 de la Ley del Impuesto sobre la Renta.
  </p>

  <div class="signatures">
    <div class="sig-line">
      <strong>${escapeHtml(employee.employeeName)}</strong><br />
      Firma de Conformidad del Colaborador
    </div>
    <div class="sig-line">
      <strong>${escapeHtml(companyFiscal.legalName)}</strong><br />
      Representante Legal / Recursos Humanos
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableSettlementLetter(params: PrintableSettlementLetterParams): void {
  if (typeof window === "undefined") return;
  const html = buildSettlementLetterHtml(params);
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    printViaHiddenIframe(html);
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 200);
}
