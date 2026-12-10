import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { periodMonths, periodDescription } from '../src/utils/dashboardPeriod.js';
import { getInvoiceAccount } from '../src/utils/importPreview.js';

test('anual e trimestral viram periodo de varios meses', () => {
  assert.equal(periodMonths('thisYear'), 12);
  assert.equal(periodMonths('thisQuarter'), 3);
  assert.equal(periodMonths('thisMonth'), 1);
  assert.equal(periodMonths('lastMonth'), 1);
  assert.equal(periodMonths('custom'), 1);
});

test('descricao do periodo diz o que entra na conta', () => {
  const year = periodDescription('thisYear', new Date(2026, 0, 1));
  assert.match(year, /janeiro a dezembro de 2026/);
  assert.match(year, /ano todo/);
  assert.ok(!year.includes('—') && !year.includes('–'));
  const month = periodDescription('thisMonth', new Date(2026, 11, 1));
  assert.match(month, /dezembro de 2026/);
});

test('conta aberta da fatura fecha com o total', () => {
  const account = getInvoiceAccount({
    expenseCents: 15000,
    creditCents: 1000,
    paymentCents: 25000,
    invoiceTotalCents: 14000,
    previousBalanceCents: 25000,
    previousPaymentCents: 25000,
  });
  assert.ok(account);
  assert.equal(account.netCents, 14000);
  assert.equal(account.checkCents, 14000);
  assert.equal(account.matches, true);
});

test('sem total da fatura nao inventa conta aberta', () => {
  assert.equal(getInvoiceAccount({
    expenseCents: 100, creditCents: 0, paymentCents: 0,
    invoiceTotalCents: null, previousBalanceCents: null, previousPaymentCents: null,
  }), null);
});

test('dashboard e importacao explicam periodo e conta na tela', () => {
  const dashboard = readFileSync('src/pages/Dashboard.tsx', 'utf8');
  assert.match(dashboard, /periodDescription/);
  assert.match(dashboard, /Saldo disponivel e cartoes mostram a situacao de hoje|Saldo disponível e cartões mostram a situação de hoje/);
  const imp = readFileSync('src/pages/Import.tsx', 'utf8');
  assert.match(imp, /Como a conta fecha/);
  assert.match(imp, /Total desta fatura/);
  assert.match(imp, /pagamento da fatura anterior não entra como receita/);
});
