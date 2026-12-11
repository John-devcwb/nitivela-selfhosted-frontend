import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Budget with zero actuals must explain why instead of showing a bare zero:
// actuals only count expenses of the same category in the purchase month.
test('budget item guides when spending is zero', () => {
  const item = readFileSync('src/components/budgets/BudgetItem.tsx', 'utf8');
  assert.match(item, /budget\.spent === 0/);
  assert.match(item, /t\.budgetNoSpendingHint/);
});

test('budgetNoSpendingHint exists in every locale, without travessao', () => {
  for (const file of readdirSync('src/i18n').filter((f) => f.endsWith('.json'))) {
    const dict = JSON.parse(readFileSync(`src/i18n/${file}`, 'utf8'));
    assert.equal(typeof dict.budgetNoSpendingHint, 'string', file);
    assert.ok(dict.budgetNoSpendingHint.length > 0, file);
    assert.ok(!dict.budgetNoSpendingHint.includes('—'), file);
  }
});
