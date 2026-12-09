/**
 * Safe CSV generation (REC-013): RFC 4180 quoting (double internal quotes)
 * and spreadsheet formula-injection neutralization. A cell whose first
 * non-space character is =, +, - or @ is prefixed with an apostrophe so
 * Excel/Sheets treat it as text, except plain negative numbers.
 */
export function escapeCsvCell(value: string): string {
  const isPlainNumber = /^-?\d+(\.\d+)?$/.test(value.trim());
  const needsNeutralize = !isPlainNumber && /^\s*[=+\-@\t\r]/.test(value);
  const safe = needsNeutralize ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
