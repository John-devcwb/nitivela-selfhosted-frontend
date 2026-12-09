import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getTotalExpense, getTransactionsByCategory } from '../src/utils/calculations.js';
import { TransactionType } from '../src/lib/enums.js';

const tx = (over: Record<string, unknown>) => ({
  description: 'x', amount: 0, type: TransactionType.EXPENSE,
  category: 'Alimentação', date: new Date(2026, 11, 10), ...over,
}) as any;

test('competência: card purchase counts, invoice payment never counts again', () => {
  const purchase = tx({ amount: 2000 });
  const legacyPayment = tx({ amount: 2000, attachmentUrl: 'invoice_pay:card:2026-11' });
  const transferPayment = tx({ amount: 1000, type: TransactionType.TRANSFER, attachmentUrl: 'invoice_pay:card:2026-11' });
  assert.equal(getTotalExpense([purchase, legacyPayment, transferPayment]), 2000);
  const byCategory = getTransactionsByCategory([purchase, legacyPayment]);
  assert.equal(byCategory.length, 1);
  assert.equal(byCategory[0].despesa, 2000);
});
