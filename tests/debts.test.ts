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

import { recentSettlements, settlementCashChange } from '../src/utils/debts.js';

test('settlement cash change reads direction from the marker', () => {
  assert.equal(settlementCashChange({ attachmentUrl: 'debt_settle:RECEIVABLE:abc', amount: 300 }), 300);
  assert.equal(settlementCashChange({ attachmentUrl: 'debt_settle:PAYABLE:abc', amount: 120 }), -120);
  assert.equal(settlementCashChange({ attachmentUrl: null, amount: 300 }), 0);
});

test('recent settlements lists newest first with counterparty', () => {
  const recent = recentSettlements([
    { kind: 'RECEIVABLE', counterparty: 'Colega ficticio', settlements: [{ id: 's1', amount: 100, date: '2026-01-02' }] },
    { kind: 'PAYABLE', counterparty: 'Vizinho ficticio', settlements: [{ id: 's2', amount: 50, date: '2026-01-05' }] },
  ] as never);
  assert.deepEqual(recent.map((r) => r.id), ['s2', 's1']);
  assert.equal(recent[0].counterparty, 'Vizinho ficticio');
});
