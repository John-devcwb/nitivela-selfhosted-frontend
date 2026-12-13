import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCashReport, classifyMovement, movementLabel, openingBalances } from '../src/utils/traceability.js';
import { getTotalExpense, getTotalIncome } from '../src/utils/calculations.js';
import { TransactionType } from '../src/lib/enums.js';

const accounts = [
  { id: 'bank', name: 'Conta ficticia', type: 'CHECKING', balance: 0, totalBalance: 1150 },
  { id: 'bank2', name: 'Poupanca ficticia', type: 'SAVINGS', balance: 0, totalBalance: 200 },
  { id: 'card', name: 'Cartao ficticio', type: 'CREDIT', balance: 0, totalBalance: 300 },
] as never[];

const tx = (over: Record<string, unknown>) => ({
  id: Math.random().toString(36), description: 'ficticio', amount: 100,
  type: TransactionType.EXPENSE, category: 'x', date: new Date('2026-12-10T12:00:00'),
  paid: true, accountId: 'bank', ...over,
}) as never;

test('reembolso baixado conta como renda e aparece identificavel', () => {
  const settle = tx({ type: TransactionType.TRANSFER, amount: 250, attachmentUrl: 'debt_settle:RECEIVABLE:abc' });
  assert.equal(classifyMovement(settle, accounts), 'debtReceivable');
  assert.equal(getTotalIncome([settle]), 250);
  const report = buildCashReport([settle], accounts, { bank: 1000, bank2: 0 });
  assert.equal(report.rows.length, 1);
  assert.equal(report.rows[0].label, 'Baixa de reembolso');
  assert.equal(report.rows[0].cashEffect, 250);
  assert.equal(report.closingBalance, 1250);
});

test('fechamento do periodo: inicial mais caixa igual a final, sem dupla contagem', () => {
  const rows = [
    tx({ type: TransactionType.INCOME, amount: 1000 }), // receita em conta
    tx({ type: TransactionType.EXPENSE, amount: 200 }), // despesa em conta
    tx({ type: TransactionType.EXPENSE, amount: 300, accountId: 'card' }), // compra cartao, competencia
    tx({ type: TransactionType.INCOME, amount: 50, accountId: 'card' }), // estorno cartao
    tx({ type: TransactionType.TRANSFER, amount: 250, attachmentUrl: 'invoice_pay:card:2026-11', fromAccountId: 'bank', toAccountId: 'card' }),
    tx({ type: TransactionType.TRANSFER, amount: 400, attachmentUrl: 'debt_settle:RECEIVABLE:abc' }),
    tx({ type: TransactionType.TRANSFER, amount: 150, attachmentUrl: 'debt_settle:PAYABLE:def' }),
    tx({ type: TransactionType.TRANSFER, amount: 200, fromAccountId: 'bank', toAccountId: 'bank2' }),
    tx({ type: TransactionType.INCOME, amount: 80, attachmentUrl: 'balance_adjust:bank' }),
    tx({ type: TransactionType.ALLOCATION, amount: 100, fromAccountId: 'bank', relatedEntityId: 'card' }),
  ];
  const report = buildCashReport(rows, accounts, { bank: 1000, bank2: 0 });
  // caixa: +1000 -200 -250 +400 -150 +0(transferencia interna) +80 -100(alocacao sai do disponivel? ver util)
  assert.equal(report.openingBalance + report.netCash, report.closingBalance);
  assert.equal(report.incomeCash, 1400); // receita + reembolso como renda
  assert.equal(report.expenseCash, 350); // despesa + divida paga
  assert.equal(report.movementsNet, -250 + 80); // fatura e ajuste, sem dupla contagem
  assert.equal(report.closingBalance, 1000 + 1000 - 200 - 250 + 400 - 150 + 80);
  // receita e despesa de competencia nao somam movimentacao de caixa nem ajuste
  assert.equal(getTotalIncome(rows), 1450); // receita + estorno + reembolso, sem ajuste
  assert.equal(getTotalExpense(rows), 650); // conta + cartao + divida paga, sem pagamento de fatura
  // fechamento por conta: transferencia aparece nas duas, total igual
  const bank = report.accounts.find((a) => a.accountId === 'bank');
  const bank2 = report.accounts.find((a) => a.accountId === 'bank2');
  assert.equal(bank.openingBalance + bank.cashIn - bank.cashOut, bank.closingBalance);
  assert.equal(bank2.closingBalance, 200);
  assert.equal(report.openingBalance + report.incomeCash - report.expenseCash + report.movementsNet, report.closingBalance);
  const kinds = report.rows.map((r) => r.kind).sort();
  assert.deepEqual(kinds, ['allocation', 'balanceAdjustment', 'debtPayable', 'debtReceivable', 'invoicePayment', 'transfer']);
});

test('rotulo legivel nunca vaza marcador interno', () => {
  for (const kind of ['debtReceivable', 'debtPayable', 'invoicePayment', 'balanceAdjustment', 'transfer', 'allocation'] as const) {
    const label = movementLabel(kind);
    assert.ok(!label.includes('debt_settle') && !label.includes('invoice_pay') && !label.includes('balance_adjust'), label);
  }
});

test('periodo terminando hoje fecha com o saldo atual da conta', () => {
  const rows = [
    tx({ type: TransactionType.INCOME, amount: 1000 }),
    tx({ type: TransactionType.TRANSFER, amount: 400, attachmentUrl: 'debt_settle:RECEIVABLE:abc' }),
    tx({ type: TransactionType.TRANSFER, amount: 200, fromAccountId: 'bank', toAccountId: 'bank2' }),
  ];
  // saldos atuais ficticios ja refletem os lancamentos: bank 1150, bank2 200
  const opening = openingBalances(accounts, rows);
  const report = buildCashReport(rows, accounts, opening);
  assert.equal(report.difference, 0);
  for (const a of report.accounts) assert.equal(a.difference, 0, a.accountName);
  assert.equal(report.closingBalance, report.currentBalance);
});

test('saldo disponivel exclui cartao e alocado, com composicao por conta', async () => {
  const { availableBalanceBreakdown } = await import('../src/utils/traceability.js');
  const accts = [
    { id: 'b1', name: 'Conta A', type: 'CHECKING', balance: 900, totalBalance: 900, availableBalance: 700, allocatedBalance: 200 },
    { id: 'b2', name: 'Conta B', type: 'SAVINGS', balance: 300, totalBalance: 300, availableBalance: 300, allocatedBalance: 0 },
    { id: 'c1', name: 'Cartao', type: 'CREDIT', balance: 500, totalBalance: 500, availableBalance: 500, allocatedBalance: 0 },
  ] as never[];
  const breakdown = availableBalanceBreakdown(accts);
  assert.equal(breakdown.totalAvailable, 1000);
  assert.equal(breakdown.totalAllocated, 200);
  assert.equal(breakdown.rows.length, 2);
});

test('despesa direta nao paga ou sem conta aparece como pendente de caixa', () => {
  const rows = [
    tx({ type: TransactionType.EXPENSE, amount: 120, paid: false }),
    tx({ type: TransactionType.EXPENSE, amount: 80, accountId: undefined }),
    tx({ type: TransactionType.INCOME, amount: 50, paid: false }),
    tx({ type: TransactionType.EXPENSE, amount: 999, accountId: 'card', paid: false }),
  ];
  const report = buildCashReport(rows, accounts, { bank: 1000, bank2: 0 });
  assert.equal(report.pending.count, 3);
  assert.equal(report.pending.expense, 200);
  assert.equal(report.pending.income, 50);
  assert.equal(report.closingBalance, 1000);
});

test('fechamento com pagamento de fatura bate com saldo atual', () => {
  const rows = [
    tx({ type: TransactionType.EXPENSE, amount: 300, accountId: 'card' }),
    tx({ type: TransactionType.TRANSFER, amount: 300, attachmentUrl: 'invoice_pay:card:2026-11', fromAccountId: 'bank', toAccountId: 'card' }),
    tx({ type: TransactionType.TRANSFER, amount: 400, attachmentUrl: 'debt_settle:RECEIVABLE:abc' }),
    tx({ type: TransactionType.EXPENSE, amount: 100 }),
  ];
  const accts = [
    { id: 'bank', name: 'Conta ficticia', type: 'CHECKING', balance: 1000, totalBalance: 1000 },
    { id: 'card', name: 'Cartao ficticio', type: 'CREDIT', balance: 0, totalBalance: 0 },
  ] as never[];
  const report = buildCashReport(rows, accts, openingBalances(accts, rows));
  assert.equal(report.difference, 0);
  assert.equal(report.rows.some((r) => r.kind === 'invoicePayment'), true);
});
