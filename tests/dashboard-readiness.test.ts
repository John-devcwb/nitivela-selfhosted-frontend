import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  percentChange,
  previousMonthTotals,
  getSetupChecklist,
  getInsightReadiness,
} from '../src/utils/dashboardReadiness.js';

test('percentChange sem base anterior não inventa 100%', () => {
  assert.equal(percentChange(1000, 0), null);
  assert.equal(percentChange(0, 0), null);
  assert.equal(percentChange(1500, 1000), 50);
  assert.equal(percentChange(500, 1000), -50);
});

test('previousMonthTotals pega o mês anterior ao selecionado', () => {
  const comparison = [
    { receita: 0, despesa: 0 },
    { receita: 1000, despesa: 400 },
    { receita: 2000, despesa: 500 },
  ];
  assert.deepEqual(previousMonthTotals(comparison), { income: 1000, expense: 400 });
  assert.equal(previousMonthTotals([]), null);
  assert.equal(previousMonthTotals([{ receita: 1, despesa: 1 }]), null);
});

test('checklist deriva de dados reais e some quando completo', () => {
  const empty = getSetupChecklist({
    accountsCount: 0, totalIncome: 0, totalExpense: 0,
    comparisonIncome: 0, comparisonExpense: 0, budgetsCount: 0,
  });
  assert.equal(empty.complete, false);
  assert.deepEqual(empty.items.map((i) => i.done), [false, false, false, false]);

  // Despesa importada de mês anterior conta para o item de despesas.
  const imported = getSetupChecklist({
    accountsCount: 1, totalIncome: 0, totalExpense: 0,
    comparisonIncome: 0, comparisonExpense: 900, budgetsCount: 0,
  });
  assert.equal(imported.items.find((i) => i.id === 'expenses')?.done, true);
  assert.equal(imported.items.find((i) => i.id === 'income')?.done, false);

  const full = getSetupChecklist({
    accountsCount: 2, totalIncome: 3000, totalExpense: 1200,
    comparisonIncome: 3000, comparisonExpense: 1200, budgetsCount: 1,
  });
  assert.equal(full.complete, true);
});

test('insights comparativos exigem mês anterior com dados', () => {
  const noBase = getInsightReadiness({
    totalIncome: 3000, totalExpense: 1000,
    previousIncome: 0, previousExpense: 0,
    categoryData: [{ despesa: 1000 }],
  });
  assert.equal(noBase.incomeTrend, false);
  assert.equal(noBase.expenseTrend, false);
  assert.equal(noBase.healthyGrowth, false);
  assert.ok(noBase.missing.includes('previousMonth'));

  const withBase = getInsightReadiness({
    totalIncome: 3000, totalExpense: 1000,
    previousIncome: 2000, previousExpense: 800,
    categoryData: [{ despesa: 600 }, { despesa: 400 }],
  });
  assert.equal(withBase.incomeTrend, true);
  assert.equal(withBase.expenseTrend, true);
  assert.equal(withBase.dominantCategory, true);
});

test('insight de poupança/categoria exige receita e despesa categorizada', () => {
  const onlyIncome = getInsightReadiness({
    totalIncome: 3000, totalExpense: 0,
    previousIncome: 2000, previousExpense: 800,
    categoryData: [],
  });
  assert.equal(onlyIncome.savingsRate, false);
  assert.equal(onlyIncome.emergencyFund, false);
  assert.ok(onlyIncome.missing.includes('expenses'));

  const uncategorized = getInsightReadiness({
    totalIncome: 3000, totalExpense: 1000,
    previousIncome: 2000, previousExpense: 800,
    categoryData: [{ despesa: 200 }],
  });
  assert.equal(uncategorized.dominantCategory, false);
  assert.ok(uncategorized.missing.includes('categorizedExpenses'));
});

test('textos novos de prontidão traduzidos nos 8 locales', () => {
  const keys = [
    'setupChecklistTitle', 'setupChecklistAccount', 'setupChecklistIncome',
    'setupChecklistExpenses', 'setupChecklistBudget', 'setupChecklistDismiss',
    'readinessNoPreviousMonth', 'readinessNeedIncome', 'readinessNeedExpenses',
    'readinessNeedCategorized', 'readinessCompetenceNote',
    'readinessEmptyMonth', 'readinessInsightsTitle',
  ];
  const files = readdirSync('src/i18n').filter((f) => f.endsWith('.json'));
  assert.equal(files.length, 8);
  for (const file of files) {
    const dict = JSON.parse(readFileSync(`src/i18n/${file}`, 'utf8'));
    for (const key of keys) {
      assert.equal(typeof dict[key], 'string', `${file}:${key}`);
      assert.ok(dict[key].length > 0, `${file}:${key}`);
    }
  }
});
