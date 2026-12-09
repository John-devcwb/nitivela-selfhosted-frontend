import assert from 'node:assert/strict';
import { test } from 'node:test';
import ptBR from '../src/i18n/pt-BR.json';
import { AccountType, TransactionType } from '../src/lib/enums';
import { createSchemas } from '../src/schemas';

const schemas = createSchemas(ptBR);

test('transaction validation preserves dates, defaults and transfer rules', () => {
  const transfer = {
    type: TransactionType.TRANSFER,
    amount: 25,
    date: '2026-12-09T12:00:00.000Z',
    fromAccountId: 'source',
    toAccountId: 'destination',
  };
  const result = schemas.transactionSchema.parse(transfer);
  assert.equal(result.date.toISOString(), transfer.date);
  assert.equal(result.installments, 1);
  assert.equal(result.paid, true);
  assert.equal(schemas.transactionSchema.safeParse({
    ...transfer,
    toAccountId: transfer.fromAccountId,
  }).success, false);
});

test('account validation preserves a negative balance and legacy GUIDs', () => {
  const linkedAccountId = '00000000-0000-0000-0000-000000000001';
  const result = schemas.accountSchema.parse({
    name: 'Conta',
    type: AccountType.CHECKING,
    balance: -200,
    linkedAccountId,
  });
  assert.equal(result.balance, -200);
  assert.equal(result.linkedAccountId, linkedAccountId);
});

test('required locale validation keeps the translated message', () => {
  const result = schemas.localeSchema.safeParse({});
  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(result.error.issues[0].message, ptBR.localeRequired);
  }
});
