import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  getIntentDestination,
  shouldShowIntentOnboarding,
} from '../src/utils/intentOnboarding.js';

test('organizar cartão cria cartão antes de importar e importa quando já tem cartão', () => {
  assert.deepEqual(
    getIntentDestination('card', { accountsCount: 0, creditCardsCount: 0, hasExpenses: false }),
    { href: '/app/credit-cards' },
  );
  assert.deepEqual(
    getIntentDestination('card', { accountsCount: 1, creditCardsCount: 1, hasExpenses: false }),
    { href: '/app/import' },
  );
});

test('fluxo de caixa e receita pedem conta antes de lançar', () => {
  const empty = { accountsCount: 0, creditCardsCount: 0, hasExpenses: false };
  assert.deepEqual(getIntentDestination('cashflow', empty), { href: '/app/accounts' });
  assert.deepEqual(getIntentDestination('income', empty), { href: '/app/accounts' });

  const ready = { accountsCount: 1, creditCardsCount: 0, hasExpenses: false };
  assert.deepEqual(getIntentDestination('cashflow', ready), {
    href: '/app/transactions',
    transactionType: 'EXPENSE',
  });
  assert.deepEqual(getIntentDestination('income', ready), {
    href: '/app/transactions',
    transactionType: 'INCOME',
  });
});

test('saber quanto gasta importa sem despesas e abre despesas quando já existem', () => {
  assert.deepEqual(
    getIntentDestination('spending', { accountsCount: 1, creditCardsCount: 0, hasExpenses: false }),
    { href: '/app/import' },
  );
  assert.deepEqual(
    getIntentDestination('spending', { accountsCount: 1, creditCardsCount: 0, hasExpenses: true }),
    { href: '/app/transactions?type=EXPENSE' },
  );
});

test('onboarding de intenção não empilha nem volta depois de concluído ou dispensado', () => {
  const base = {
    setupOnboardingCompleted: true,
    dismissed: false,
    completed: false,
    closedThisSession: false,
  };
  assert.equal(shouldShowIntentOnboarding(base), true);
  assert.equal(shouldShowIntentOnboarding({ ...base, setupOnboardingCompleted: false }), false);
  assert.equal(shouldShowIntentOnboarding({ ...base, dismissed: true }), false);
  assert.equal(shouldShowIntentOnboarding({ ...base, completed: true }), false);
  assert.equal(shouldShowIntentOnboarding({ ...base, closedThisSession: true }), false);
});

test('textos do onboarding de intenção nos 8 locales, sem travessão', () => {
  const keys = [
    'intentOnboardingTitle', 'intentOnboardingDescription',
    'intentOnboardingCardTitle', 'intentOnboardingCardDescription',
    'intentOnboardingCashflowTitle', 'intentOnboardingCashflowDescription',
    'intentOnboardingSpendingTitle', 'intentOnboardingSpendingDescription',
    'intentOnboardingIncomeTitle', 'intentOnboardingIncomeDescription',
    'intentOnboardingDontShowAgain',
  ];
  const files = readdirSync('src/i18n').filter((f) => f.endsWith('.json'));
  assert.equal(files.length, 8);
  for (const file of files) {
    const dict = JSON.parse(readFileSync(`src/i18n/${file}`, 'utf8'));
    for (const key of keys) {
      assert.equal(typeof dict[key], 'string', `${file}:${key}`);
      assert.ok(dict[key].length > 0, `${file}:${key}`);
      assert.ok(!dict[key].includes('—') && !dict[key].includes('–'), `${file}:${key}`);
    }
  }
});
