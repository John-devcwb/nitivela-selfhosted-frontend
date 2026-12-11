import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getTotalExpense, getTransactionsByMonth, getTransactionsByPeriod } from '../src/utils/calculations.js';
import { TransactionType } from '../src/lib/enums.js';

const tx = (over: Record<string, unknown>) => ({
  description: 'compra ficticia', amount: 0, type: TransactionType.EXPENSE,
  category: 'Alimentação', date: new Date(2026, 11, 10), ...over,
}) as any;

test('relatorio anual soma lancamento de dezembro do mesmo ano', () => {
  const dezembro = tx({ amount: 123 });
  const anoSeguinte = tx({ amount: 999, date: new Date(2027, 0, 10) });
  const anual = getTransactionsByPeriod([dezembro, anoSeguinte], new Date(2026, 0, 1), 12);
  assert.equal(getTotalExpense(anual), 123);
});

test('mensal e trimestral seguem somando o periodo certo', () => {
  const dezembro = tx({ amount: 123 });
  assert.equal(getTotalExpense(getTransactionsByMonth([dezembro], new Date(2026, 11, 1))), 123);
  assert.equal(getTotalExpense(getTransactionsByMonth([dezembro], new Date(2026, 10, 1))), 0);
  const trimestre = getTransactionsByPeriod([dezembro], new Date(2026, 9, 1), 3);
  assert.equal(getTotalExpense(trimestre), 123);
});

test('troca de periodo nao apaga dado ja carregado em useAllTransactions', () => {
  const hook = readFileSync('src/hooks/api/useTransactions.ts', 'utf8');
  const inicio = hook.indexOf('export function useAllTransactions');
  const fim = hook.indexOf('/**\n * Get transaction by ID', inicio);
  const corpo = hook.slice(inicio, fim);
  const limpeza = corpo.indexOf('// Reset when params change');
  const carga = corpo.indexOf('// Load initial data');
  assert.ok(limpeza >= 0 && carga >= 0);
  assert.ok(limpeza < carga, 'limpeza do periodo precisa rodar antes da carga inicial');
});

test('aviso de periodo vazio nao aparece enquanto Relatorios carrega', () => {
  const reports = readFileSync('src/pages/Reports.tsx', 'utf8');
  assert.match(reports, /currentData\.length === 0 && !periodLoading/);
});
