import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSelectedSummary, translateImportError } from '../src/utils/importPreview.js';

test('erro de linha do Santander vira explicação em português', () => {
  const text = translateImportError('Invalid Santander PDF row');
  assert.match(text, /não conseguimos ler esta linha da fatura do Santander/i);
  assert.match(text, /impede a confirmação/i);
  assert.ok(!text.includes('Invalid'));
  assert.ok(!text.includes('—') && !text.includes('–'));
});

test('erro desconhecido do servidor não aparece em inglês cru', () => {
  const text = translateImportError('Something unexpected happened');
  assert.match(text, /não conseguimos ler esta linha/i);
  assert.ok(!text.includes('Something'));
});

test('resumo da barra conta só as linhas selecionadas', () => {
  const rows = [
    { line: 1, type: 'EXPENSE' as const, amount: 100 },
    { line: 2, type: 'EXPENSE' as const, amount: 50.5 },
    { line: 3, type: 'INCOME' as const, amount: 20 },
  ];
  assert.deepEqual(getSelectedSummary(rows, new Set([1, 3])), {
    count: 2,
    expenseTotal: 100,
    incomeTotal: 20,
  });
  assert.deepEqual(getSelectedSummary(rows, new Set()), {
    count: 0,
    expenseTotal: 0,
    incomeTotal: 0,
  });
});

test('prévia orienta o próximo passo e mantém confirmar alcançável', () => {
  const page = readFileSync('src/pages/Import.tsx', 'utf8');
  assert.match(page, /Próximo passo:/);
  assert.match(page, /desmarque o que você não quer importar/);
  assert.match(page, /sticky bottom-/);
  assert.match(page, /Confirmar importação/);
  assert.match(page, /selecionada\(s\)/);
});
