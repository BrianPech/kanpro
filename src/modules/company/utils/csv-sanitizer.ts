const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Escapa una celda CSV conforme a RFC 4180 y neutraliza CSV Formula Injection
 * (prefijos =, +, -, @, tab, CR) anteponiendo un apóstrofe simple.
 */
export function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  const raw = String(val);
  const safe = CSV_FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Igual que escapeCsvCell pero siempre envuelve entre comillas dobles
 * (requerido por layouts bancarios/contables como STP SPEI, HSBCnet y Aspel COI).
 */
export function escapeQuotedCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const raw = String(val);
  const safe = CSV_FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Construye contenido CSV con BOM UTF-8 y celdas sanitizadas contra Formula Injection.
 */
export function buildSafeCsvContent(
  headers: string[],
  rows: unknown[][]
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return "\uFEFF" + [headerLine, ...dataLines].join("\r\n");
}

/**
 * Construye contenido CSV multi-sección (sin fila única de headers) con BOM UTF-8 y celdas sanitizadas.
 */
export function buildSafeCsvFromRows(rows: unknown[][]): string {
  const lines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return "\uFEFF" + lines.join("\r\n");
}

/**
 * Descarga un archivo CSV seguro vía Blob URL (sin data: URI ni límites de encodeURI).
 */
export function downloadSafeCsv(
  filename: string,
  headers: string[],
  rows: unknown[][]
): void {
  if (typeof window === "undefined") return;
  const content = buildSafeCsvContent(headers, rows);
  triggerCsvBlobDownload(filename, content);
}

/**
 * Descarga un archivo CSV multi-sección seguro vía Blob URL.
 */
export function downloadSafeCsvRows(filename: string, rows: unknown[][]): void {
  if (typeof window === "undefined") return;
  const content = buildSafeCsvFromRows(rows);
  triggerCsvBlobDownload(filename, content);
}

function triggerCsvBlobDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
