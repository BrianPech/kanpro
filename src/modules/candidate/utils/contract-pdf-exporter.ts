import { calculateDailySalary } from "@/lib/formatters";

export interface ContractPdfInput {
  folio: string;
  status: string;
  templateType: string;
  companyName?: string;
  companyLegalName?: string | null;
  companyRfc?: string | null;
  companyAddress?: string | null;
  companyLegalRep?: string | null;
  employeeName?: string;
  employeeCurp?: string | null;
  jobTitle: string;
  department?: string | null;
  salary: number;
  paymentFrequency: string;
  startDate: string;
  endDate?: string | null;
  companySigned: boolean;
  employeeSigned: boolean;
  notes?: string | null;
}

/**
 * Generador ligero de PDF (Helvetica, A4) sin dependencias externas para
 * contratos laborales del colaborador.
 * shortcut: solo texto latin-1 y paginación simple; cambiar a librería PDF si se requiere maquetación avanzada.
 */
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 52;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function toLatin1(value: string): string {
  return value.replace(/[\r\t]/g, " ").replace(/[^\n\x20-\x7e\xa0-\xff]/g, "?");
}

function escapePdf(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrapLines(text: string, maxChars: number): string[] {
  const paragraphs = toLatin1(text).split("\n");
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxChars && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function buildContractPdfBytes(contract: ContractPdfInput): Uint8Array {
  const formattedSalary = Number(contract.salary || 0).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const dailySalary = calculateDailySalary(
    Number(contract.salary || 0),
    contract.paymentFrequency
  ).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const sections: Array<{ text: string; size: number; bold?: boolean; gap?: number }> = [
    { text: "CONTRATO INDIVIDUAL DE TRABAJO (LFT)", size: 15, bold: true, gap: 6 },
    {
      text: `Folio: ${contract.folio}   |   Estado: ${contract.status.toUpperCase()}   |   Tipo: ${contract.templateType}`,
      size: 9,
      gap: 14,
    },
    { text: "1. PARTES CONTRATANTES", size: 11, bold: true, gap: 4 },
    {
      text: `PATRON: ${contract.companyLegalName || contract.companyName || "Empresa Empleadora"} (RFC: ${contract.companyRfc || "Pendiente"}). Representante: ${contract.companyLegalRep || "Representante Legal Autorizado"}. Domicilio: ${contract.companyAddress || "Domicilio fiscal registrado"}.`,
      size: 9.5,
      gap: 8,
    },
    {
      text: `TRABAJADOR: ${contract.employeeName || "Colaborador"} (CURP: ${contract.employeeCurp || "Pendiente de cotejo"}).`,
      size: 9.5,
      gap: 12,
    },
    { text: "2. CONDICIONES LABORALES", size: 11, bold: true, gap: 4 },
    {
      text: `Puesto: ${contract.jobTitle}   |   Departamento: ${contract.department || "Operaciones"}`,
      size: 9.5,
      gap: 4,
    },
    {
      text: `Salario bruto: $${formattedSalary} MXN (${contract.paymentFrequency})   |   Salario diario base: $${dailySalary} MXN`,
      size: 9.5,
      gap: 4,
    },
    {
      text: `Fecha de inicio: ${contract.startDate}${contract.endDate ? `   |   Fecha de termino: ${contract.endDate}` : "   |   Duracion: Indeterminado"}`,
      size: 9.5,
      gap: 12,
    },
    { text: "3. CLAUSULAS GENERALES", size: 11, bold: true, gap: 4 },
    {
      text: "PRIMERA (Objeto): El trabajador se obliga a prestar sus servicios personales subordinados para el patron desempenando las funciones del puesto indicado con diligencia y probidad.",
      size: 9,
      gap: 6,
    },
    {
      text: "SEGUNDA (Jornada y Prestaciones): La jornada laboral se ajustara a los limites legales de la Ley Federal del Trabajo, gozando el trabajador de aguinaldo, vacaciones, prima vacacional y seguridad social conforme a la LFT.",
      size: 9,
      gap: 6,
    },
    {
      text: "TERCERA (Confidencialidad y Validez Digital): Las partes reconocen la validez juridica de las firmas electronicas y sellos de auditoria registrados en la plataforma KanPro.",
      size: 9,
      gap: 14,
    },
    { text: "4. REGISTRO DE FIRMAS DIGITALES", size: 11, bold: true, gap: 4 },
    {
      text: `Firma Patron: ${contract.companySigned ? "FIRMADO DIGITALMENTE" : "PENDIENTE"}`,
      size: 9.5,
      gap: 4,
    },
    {
      text: `Firma Trabajador: ${contract.employeeSigned ? "FIRMADO DIGITALMENTE" : "PENDIENTE"}`,
      size: 9.5,
      gap: 4,
    },
    ...(contract.notes ? [{ text: `Sello / Notas: ${contract.notes}`, size: 8.5, gap: 8 }] : []),
  ];

  const ops: string[] = [];
  let y = PAGE_HEIGHT - MARGIN;

  for (const sec of sections) {
    const maxChars = Math.floor(CONTENT_WIDTH / (sec.size * 0.52));
    const lines = wrapLines(sec.text, maxChars);
    const fontKey = sec.bold ? "F2" : "F1";
    const lineHeight = sec.size * 1.4;

    for (const line of lines) {
      if (y < MARGIN + 20) break;
      ops.push(
        `BT /${fontKey} ${sec.size} Tf ${MARGIN} ${y.toFixed(1)} Td (${escapePdf(line)}) Tj ET`
      );
      y -= lineHeight;
    }
    y -= sec.gap ?? 4;
  }

  const streamContent = ops.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj`,
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> endobj",
    `6 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function downloadContractPdf(contract: ContractPdfInput): void {
  const bytes = buildContractPdfBytes(contract);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Contrato_${contract.folio.replace(/[^a-zA-Z0-9-_]/g, "_")}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
