export interface DebtLike {
  kind: 'RECEIVABLE' | 'PAYABLE';
  status: 'OPEN' | 'PARTIALLY_SETTLED' | 'SETTLED' | 'CANCELLED';
  remainingAmount: number;
}

/** REC-015: open remaining totals. Settled/cancelled never count. */
export function debtTotals(debts: DebtLike[]) {
  let receivable = 0;
  let payable = 0;
  for (const d of debts) {
    if (d.status !== 'OPEN' && d.status !== 'PARTIALLY_SETTLED') continue;
    if (d.kind === 'RECEIVABLE') receivable += d.remainingAmount;
    else payable += d.remainingAmount;
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return { receivable: round(receivable), payable: round(payable), net: round(receivable - payable) };
}
