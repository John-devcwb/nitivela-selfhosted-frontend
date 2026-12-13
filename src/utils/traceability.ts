import { TransactionType } from '../lib/enums';
import type { Account, Transaction } from '../types';
import { isBalanceAdjustment, isInvoicePayment } from './calculations';

/**
 * Rastreabilidade financeira: toda movimentação gerada aparece em linha
 * própria, identificavel, sem somar no total errado.
 * Receita e despesa são competencia (compra no cartão conta na compra).
 * Baixa de reembolso ou dívida, pagamento de fatura, transferencia,
 * alocação e ajuste de saldo são movimentação de caixa: movem saldo,
 * nunca viram receita nem despesa (D08 e sem dupla contagem).
 * Mapa completo em docs/RASTREABILIDADE.md no backend.
 */
export type MovementKind =
  | 'income' | 'expense' | 'cardPurchase' | 'cardRefund'
  | 'debtReceivable' | 'debtPayable' | 'invoicePayment'
  | 'transfer' | 'allocation' | 'balanceAdjustment';

const isCredit = (accountId: string | undefined, accounts: Account[]): boolean =>
  accounts.find((a) => a.id === accountId)?.type === 'CREDIT';

export function classifyMovement(t: Transaction, accounts: Account[]): MovementKind {
  const marker = t.attachmentUrl ?? '';
  if (marker.startsWith('debt_settle:RECEIVABLE:')) return 'debtReceivable';
  if (marker.startsWith('debt_settle:PAYABLE:')) return 'debtPayable';
  if (isInvoicePayment(t)) return 'invoicePayment';
  if (isBalanceAdjustment(t)) return 'balanceAdjustment';
  if (t.type === TransactionType.ALLOCATION) return 'allocation';
  if (t.type === TransactionType.TRANSFER) return 'transfer';
  if (isCredit(t.accountId, accounts)) {
    return t.type === TransactionType.INCOME ? 'cardRefund' : 'cardPurchase';
  }
  return t.type === TransactionType.INCOME ? 'income' : 'expense';
}

const LABELS: Record<MovementKind, string> = {
  income: 'Receita',
  expense: 'Despesa',
  cardPurchase: 'Compra no cartão',
  cardRefund: 'Estorno no cartão',
  debtReceivable: 'Baixa de reembolso',
  debtPayable: 'Baixa de dívida',
  invoicePayment: 'Pagamento de fatura',
  transfer: 'Transferência entre contas',
  allocation: 'Alocação',
  balanceAdjustment: 'Ajuste de saldo',
};

/** Rótulo legivel para tela e exportacao, sem marcador interno cru. */
export const movementLabel = (kind: MovementKind): string => LABELS[kind];

/**
 * Efeito no saldo de cada conta que nao e cartao. Compra e estorno no
 * cartao mexem na divida do cartao, nao no caixa. Transferencia aparece
 * nas duas contas e nao altera o total. Alocacao nao muda o total.
 */
export function cashEffectByAccount(t: Transaction, accounts: Account[]): Record<string, number> {
  if (t.paid === false || t.isSplit) return {}; // split: quem paga sao os membros, nas contas deles
  const amount = Math.abs(t.amount || 0);
  const own = (id?: string) => Boolean(id) && !isCredit(id, accounts) && accounts.some((a) => a.id === id);
  const kind = classifyMovement(t, accounts);
  switch (kind) {
    case 'income':
    case 'debtReceivable':
      return own(t.accountId) ? { [t.accountId as string]: amount } : {};
    case 'expense':
    case 'debtPayable':
      return own(t.accountId) ? { [t.accountId as string]: -amount } : {};
    case 'invoicePayment': {
      const from = t.fromAccountId || t.accountId;
      return own(from) ? { [from as string]: -amount } : {};
    }
    case 'balanceAdjustment': {
      if (!own(t.accountId)) return {};
      return { [t.accountId as string]: t.type === TransactionType.INCOME ? amount : -amount };
    }
    case 'transfer': {
      const out: Record<string, number> = {};
      if (own(t.fromAccountId)) out[t.fromAccountId as string] = -amount;
      if (own(t.toAccountId)) out[t.toAccountId as string] = (out[t.toAccountId as string] ?? 0) + amount;
      return out;
    }
    default:
      return {};
  }
}

export function cashEffect(t: Transaction, accounts: Account[]): number {
  return Object.values(cashEffectByAccount(t, accounts)).reduce((sum, v) => sum + v, 0);
}

export interface CashReportRow {
  id: string;
  date: Date;
  kind: MovementKind;
  label: string;
  description: string;
  fromAccountName: string;
  toAccountName: string;
  cashEffect: number;
}

export interface AccountReconciliation {
  accountId: string;
  accountName: string;
  openingBalance: number;
  cashIn: number;
  cashOut: number;
  closingBalance: number;
  currentBalance: number;
  /** closing menos atual: zero quando o periodo termina hoje. */
  difference: number;
}

export interface CashReport {
  rows: CashReportRow[];
  /** Receita ou despesa direta que nao mexeu no caixa: nao paga ou sem conta valida. */
  pending: { count: number; income: number; expense: number };
  accounts: AccountReconciliation[];
  incomeCash: number;
  expenseCash: number;
  movementsNet: number;
  netCash: number;
  openingBalance: number;
  closingBalance: number;
  currentBalance: number;
  difference: number;
}

const round = (n: number) => Math.round(n * 100) / 100;
const MOVEMENT_KINDS = new Set<MovementKind>([
  'debtReceivable', 'debtPayable', 'invoicePayment', 'transfer', 'allocation', 'balanceAdjustment',
]);

/** Saldo total atual das contas que nao sao cartao. */
export function currentCashBalance(accounts: Account[]): number {
  return round(accounts
    .filter((a) => a.type !== 'CREDIT')
    .reduce((sum, a) => sum + (a.totalBalance ?? a.balance ?? 0), 0));
}

/**
 * Saldo de abertura de cada conta no inicio do periodo: saldo atual
 * menos todo efeito de caixa desde o inicio do periodo. Com historico
 * completo desde o inicio, o fechamento bate com o saldo atual quando
 * o periodo termina hoje.
 */
export function openingBalances(
  accounts: Account[],
  transactionsSincePeriodStart: Transaction[],
): Record<string, number> {
  const opening: Record<string, number> = {};
  for (const a of accounts) {
    if (a.type === 'CREDIT' || !a.id) continue;
    opening[a.id] = a.totalBalance ?? a.balance ?? 0;
  }
  for (const t of transactionsSincePeriodStart) {
    for (const [id, effect] of Object.entries(cashEffectByAccount(t, accounts))) {
      if (id in opening) opening[id] -= effect;
    }
  }
  for (const id of Object.keys(opening)) opening[id] = round(opening[id]);
  return opening;
}

/**
 * Fecha o caixa do periodo por conta e no total: saldo inicial mais
 * entradas menos saidas igual a saldo final. Reembolso como renda e
 * divida paga como despesa entram uma vez so. As linhas sao as
 * movimentacoes de caixa e baixas, identificaveis, com origem e destino.
 */
export function buildCashReport(
  transactions: Transaction[],
  accounts: Account[],
  openingByAccount: Record<string, number>,
): CashReport {
  const nameOf = (id?: string) => accounts.find((a) => a.id === id)?.name ?? '';
  const pending = { count: 0, income: 0, expense: 0 };
  let incomeCash = 0;
  let expenseCash = 0;
  let movementsNet = 0;
  const rows: CashReportRow[] = [];
  const perAccount = new Map<string, { cashIn: number; cashOut: number }>();
  for (const a of accounts) {
    if (a.type !== 'CREDIT' && a.id) perAccount.set(a.id, { cashIn: 0, cashOut: 0 });
  }

  for (const t of transactions) {
    const kind = classifyMovement(t, accounts);
    const effect = cashEffect(t, accounts);
    if ((kind === 'income' || kind === 'expense') && effect === 0) {
      pending.count += 1;
      if (kind === 'income') pending.income += Math.abs(t.amount || 0);
      else pending.expense += Math.abs(t.amount || 0);
    }
    if (kind === 'income' || kind === 'debtReceivable') incomeCash += effect;
    else if (kind === 'expense' || kind === 'debtPayable') expenseCash += -effect;
    else if (MOVEMENT_KINDS.has(kind)) movementsNet += effect;
    for (const [id, value] of Object.entries(cashEffectByAccount(t, accounts))) {
      const bucket = perAccount.get(id);
      if (!bucket) continue;
      if (value >= 0) bucket.cashIn += value;
      else bucket.cashOut += -value;
    }
    if (MOVEMENT_KINDS.has(kind)) {
      const settleAccount = nameOf(t.accountId);
      rows.push({
        id: t.id ?? '',
        date: typeof t.date === 'string' ? new Date(t.date) : t.date,
        kind,
        label: movementLabel(kind),
        description: t.description ?? '',
        fromAccountName: nameOf(t.fromAccountId) || (kind === 'debtPayable' || kind === 'invoicePayment' ? settleAccount : ''),
        toAccountName: nameOf(t.toAccountId) || (kind === 'debtReceivable' ? settleAccount : ''),
        cashEffect: round(effect),
      });
    }
  }
  rows.sort((a, b) => a.date.getTime() - b.date.getTime());

  const accountRows: AccountReconciliation[] = accounts
    .filter((a) => a.type !== 'CREDIT' && a.id)
    .map((a) => {
      const opening = round(openingByAccount[a.id as string] ?? 0);
      const bucket = perAccount.get(a.id as string) ?? { cashIn: 0, cashOut: 0 };
      const closing = round(opening + bucket.cashIn - bucket.cashOut);
      const current = round(a.totalBalance ?? a.balance ?? 0);
      return {
        accountId: a.id as string,
        accountName: a.name,
        openingBalance: opening,
        cashIn: round(bucket.cashIn),
        cashOut: round(bucket.cashOut),
        closingBalance: closing,
        currentBalance: current,
        difference: round(closing - current),
      };
    });

  const openingBalance = round(accountRows.reduce((sum, a) => sum + a.openingBalance, 0));
  const closingBalance = round(accountRows.reduce((sum, a) => sum + a.closingBalance, 0));
  const currentBalance = currentCashBalance(accounts);
  return {
    rows,
    pending: { count: pending.count, income: round(pending.income), expense: round(pending.expense) },
    accounts: accountRows,
    incomeCash: round(incomeCash),
    expenseCash: round(expenseCash),
    movementsNet: round(movementsNet),
    netCash: round(closingBalance - openingBalance),
    openingBalance,
    closingBalance,
    currentBalance,
    difference: round(closingBalance - currentBalance),
  };
}

export interface AvailableBalanceRow {
  accountId: string;
  accountName: string;
  availableBalance: number;
  allocatedBalance: number;
  totalBalance: number;
}

/**
 * Composicao do saldo disponivel do dashboard: so contas que nao sao
 * cartao, pelo saldo disponivel de cada uma. Alocado nao e disponivel
 * e limite de cartao nunca entra. A soma das linhas e o card.
 */
export function availableBalanceBreakdown(accounts: Account[]): {
  rows: AvailableBalanceRow[];
  totalAvailable: number;
  totalAllocated: number;
} {
  const rows = accounts
    .filter((a) => a.type !== 'CREDIT' && a.id)
    .map((a) => {
      const allocated = round(a.allocatedBalance ?? 0);
      const total = round(a.totalBalance ?? a.balance ?? 0);
      const available = round(a.availableBalance ?? total - allocated);
      return {
        accountId: a.id as string,
        accountName: a.name,
        availableBalance: available,
        allocatedBalance: allocated,
        totalBalance: round(available + allocated),
      };
    });
  return {
    rows,
    totalAvailable: round(rows.reduce((sum, r) => sum + r.availableBalance, 0)),
    totalAllocated: round(rows.reduce((sum, r) => sum + r.allocatedBalance, 0)),
  };
}
