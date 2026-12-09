/**
 * REC-016 traceable dashboard: the month shown on the dashboard travels in
 * the deep link (?month=YYYY-MM) so the transaction list opens on exactly
 * the period behind the indicator. Invalid params are ignored, never guessed.
 */
export function monthParam(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthRangeFromParam(
  param: string | null,
): { startDate: Date; endDate: Date } | null {
  if (!param || !/^\d{4}-\d{2}$/.test(param)) return null;
  const [year, month] = param.split('-').map(Number);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return null;
  return {
    startDate: new Date(year, month - 1, 1),
    endDate: new Date(year, month, 0),
  };
}
