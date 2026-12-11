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

import { settlementsWithoutCash, defaultSettleAccountId } from '../src/utils/debts.js';

test('settlements without cash are the ones with no linked transaction', () => {
  const pending = settlementsWithoutCash({
    settlements: [
      { id: 's1', amount: 100, date: '2026-01-02', transactionId: null },
      { id: 's2', amount: 50, date: '2026-01-03', transactionId: 'tx-1' },
      { id: 's3', amount: 25, date: '2026-01-04' },
    ],
  } as never);
  assert.deepEqual(pending.map((s) => s.id), ['s1', 's3']);
  assert.deepEqual(settlementsWithoutCash({} as never), []);
});

test('settle account defaults to the first cash account, explicit empty stays empty', () => {
  const accounts = [{ id: 'acc-1' }, { id: 'acc-2' }];
  assert.equal(defaultSettleAccountId(undefined, accounts), 'acc-1');
  assert.equal(defaultSettleAccountId('', accounts), '');
  assert.equal(defaultSettleAccountId('acc-2', accounts), 'acc-2');
  assert.equal(defaultSettleAccountId(undefined, []), '');
});
