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

export interface DebtSettlementLike {
  id: string;
  amount: number;
  date: string;
}

export interface DebtWithSettlements extends DebtLike {
  counterparty: string;
  settlements?: DebtSettlementLike[];
}

/** Newest settlements across debts, for the dashboard block. */
export function recentSettlements(debts: DebtWithSettlements[], limit = 5) {
  return debts
    .flatMap((debt) => (debt.settlements ?? []).map((s) => ({
      id: s.id,
      kind: debt.kind,
      counterparty: debt.counterparty,
      amount: s.amount,
      date: s.date,
    })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

/**
 * Cash effect of a debt settlement movement. The backend marks the
 * TRANSFER it creates as debt_settle:RECEIVABLE:<id> or
 * debt_settle:PAYABLE:<id>. It moves the balance without ever counting
 * as income or expense (D08).
 */
export function settlementCashChange(
  transaction: { attachmentUrl?: string | null; amount?: number },
): number {
  const marker = transaction.attachmentUrl ?? '';
  if (marker.startsWith('debt_settle:RECEIVABLE:')) return Math.abs(transaction.amount ?? 0);
  if (marker.startsWith('debt_settle:PAYABLE:')) return -Math.abs(transaction.amount ?? 0);
  return 0;
}
