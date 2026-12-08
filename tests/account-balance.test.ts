import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAccountBalance } from '../src/utils/accountBalance';
import { AccountType } from '../src/constants/accountTypes';
import type { Account } from '../src/types';

const account = (fields: Partial<Account>): Account => ({
  name: 'Test account', type: AccountType.CHECKING, balance: 0, ...fields,
});

test('positive legacy balance remains unchanged', () => {
  assert.deepEqual(getAccountBalance(account({ balance: 1000 })), {
    totalBalance: 1000, availableBalance: 1000, allocatedBalance: 0,
  });
});

test('negative legacy balance must not disappear', () => {
  assert.deepEqual(getAccountBalance(account({ balance: -500 })), {
    totalBalance: -500, availableBalance: -500, allocatedBalance: 0,
  });
});

test('negative total balance must not disappear', () => {
  assert.deepEqual(getAccountBalance(account({ totalBalance: -500 })), {
    totalBalance: -500, availableBalance: -500, allocatedBalance: 0,
  });
});

test('allocated funds are not available funds', () => {
  assert.deepEqual(getAccountBalance(account({ totalBalance: 1000, allocatedBalance: 300 })), {
    totalBalance: 1000, availableBalance: 700, allocatedBalance: 300,
  });
});

test('explicit negative available balance is preserved', () => {
  assert.deepEqual(getAccountBalance(account({ availableBalance: -200, allocatedBalance: 300 })), {
    totalBalance: 100, availableBalance: -200, allocatedBalance: 300,
  });
});
