/** Distribute a nonnegative integer amount of cents without losing money. */
export function splitCents(total: number, count: number): number[] {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(count) || count < 1) {
    throw new RangeError('Invalid split amount or participant count');
  }
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}
