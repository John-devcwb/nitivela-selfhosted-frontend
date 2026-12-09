import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debtTotals } from '../src/utils/debts.js';

test('REC-015 UI totals: open receivable/payable remaining, settled/cancelled excluded', () => {
  const totals = debtTotals([
    { kind: 'RECEIVABLE', status: 'OPEN', remainingAmount: 300 },
    { kind: 'RECEIVABLE', status: 'PARTIALLY_SETTLED', remainingAmount: 50.25 },
    { kind: 'RECEIVABLE', status: 'SETTLED', remainingAmount: 0 },
    { kind: 'PAYABLE', status: 'OPEN', remainingAmount: 120 },
    { kind: 'PAYABLE', status: 'CANCELLED', remainingAmount: 999 },
  ] as any);
  assert.equal(totals.receivable, 350.25);
  assert.equal(totals.payable, 120);
  assert.equal(totals.net, 230.25);
});
