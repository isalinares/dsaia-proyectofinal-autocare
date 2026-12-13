const DANGEROUS_CSV_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * RN-09: Neutralizes CSV formula injection by prefixing dangerous leading characters with a single quote.
 */
export function neutralizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  const str = String(value);
  if (str.length === 0) {
    return '';
  }
  return DANGEROUS_CSV_PREFIX_RE.test(str) ? `'${str}` : str;
}

/**
 * Escapes and quotes a cell according to RFC 4180 after formula injection neutralization.
 */
export function formatCsvCell(value: string | number | boolean | null | undefined): string {
  const safe = neutralizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvDocument(
  headers: readonly string[],
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
): string {
  const headerLine = headers.map((h) => formatCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => formatCsvCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\r\n') + '\r\n';
}
