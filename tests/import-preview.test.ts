import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSelectedSummary, translateImportError, parseBrlToCents, getOpenInvoiceCheck, manualRowsToText } from '../src/utils/importPreview.js';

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

test('fatura aberta: erro de linha colada explicado em portugues', () => {
  const text = translateImportError('Invalid pasted row');
  assert.match(text, /data, descrição e valor/i);
  assert.ok(!text.includes('Invalid'));
  assert.ok(!text.includes('—') && !text.includes('–'));
});

test('fatura aberta: total informado compara com a soma lancada', () => {
  const rows = [
    { line: 1, type: 'EXPENSE' as const, amount: 100, kind: 'transaction' as const, duplicate: false },
    { line: 2, type: 'EXPENSE' as const, amount: 50, kind: 'transaction' as const, duplicate: true },
    { line: 3, type: 'INCOME' as const, amount: 20, kind: 'transaction' as const, duplicate: false },
    { line: 4, type: 'EXPENSE' as const, amount: 999, kind: 'transaction' as const, duplicate: false },
  ];
  const selected = new Set([1, 3]);
  // Selecionadas novas mais a que ja estava na conta: 100 + 50 - 20.
  const check = getOpenInvoiceCheck(rows, selected, 20000);
  assert.equal(check.launchedCents, 13000);
  assert.equal(check.missingCents, 7000);
  assert.equal(check.partial, true);
  assert.equal(getOpenInvoiceCheck(rows, selected, 13000).complete, true);
  const semTotal = getOpenInvoiceCheck(rows, selected, null);
  assert.equal(semTotal.missingCents, null);
  assert.equal(semTotal.partial, true);
  assert.equal(parseBrlToCents('R$ 1.234,56'), 123456);
  assert.equal(parseBrlToCents(''), null);
  assert.equal(parseBrlToCents('abc'), null);
});

test('fatura aberta: lancamento manual em lote vira texto da previa', () => {
  const { text, incomplete } = manualRowsToText([
    { date: '2026-12-10', description: 'Mercado Exemplo', amount: '123,45', credit: false },
    { date: '2026-12-11', description: 'Estorno Exemplo', amount: '20,00', credit: true },
    { date: '', description: '', amount: '', credit: false },
    { date: '2026-12-12', description: 'Sem valor', amount: '', credit: false },
  ]);
  assert.equal(incomplete, 1);
  assert.equal(text, '2026-12-10 Mercado Exemplo R$ 123,45\n2026-12-11 Estorno Exemplo -R$ 20,00');
});

test('tela de importar tem fatura aberta, manual em lote e nada de print', () => {
  const page = readFileSync('src/pages/Import.tsx', 'utf8');
  assert.match(page, /open-invoice/);
  assert.match(page, /manualRowsToText/);
  assert.match(page, /getOpenInvoiceCheck/);
  assert.ok(!/print|screenshot|captura de tela/i.test(page));
});
