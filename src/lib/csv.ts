/** Cells that a spreadsheet would run as a formula. Business names and notes come from outside, so they are defused. */
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** Excel reads a UTF-8 file as the local code page unless it starts with this mark, which breaks Nepali names. */
export const CSV_BOM = "\uFEFF";

/** @returns One cell, quoted when needed, with formula-looking text kept as plain text */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Writes rows as CSV (RFC 4180, CRLF line ends), ready to open in Excel or Google Sheets.
 *
 * @param rows - The header row first
 */
export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return CSV_BOM + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
