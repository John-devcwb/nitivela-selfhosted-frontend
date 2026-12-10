/**
 * Textos e resumo da prévia de importação. O servidor devolve mensagens
 * curtas em inglês; aqui elas viram explicação em português para a tela.
 */

const BLOCKED =
  'Ela impede a confirmação, porque importar sem entender uma linha deixaria os valores errados. Baixe a fatura de novo no banco e tente outra vez. Se a linha continuar, ela precisa de conferência antes de importar.';

export function translateImportError(message: string): string {
  if (/Invalid pasted row/i.test(message)) {
    return 'Não conseguimos ler esta linha. Confira se ela tem data, descrição e valor, corrija o texto e gere a prévia de novo. Ela impede a confirmação para nenhum lançamento entrar errado.';
  }
  if (/Pasted text too large/i.test(message)) {
    return 'O texto colado é grande demais. Cole em partes menores e gere a prévia de cada parte.';
  }
  if (/No pasted transactions found/i.test(message)) {
    return 'Não encontramos compras no texto. Confira o exemplo na tela e tente de novo.';
  }
  if (/Invalid Santander PDF row/i.test(message)) {
    return `Não conseguimos ler esta linha da fatura do Santander. ${BLOCKED}`;
  }
  if (/Invalid Nubank PDF row/i.test(message)) {
    return `Não conseguimos ler esta linha da fatura do Nubank. ${BLOCKED}`;
  }
  if (/Invalid Nubank CSV row/i.test(message)) {
    return `Não conseguimos ler esta linha do arquivo do Nubank. ${BLOCKED}`;
  }
  if (/Invalid OFX/i.test(message)) {
    return `Não conseguimos ler esta linha do arquivo OFX. ${BLOCKED}`;
  }
  if (/Invalid date/i.test(message)) {
    return `A data desta linha não é válida. ${BLOCKED}`;
  }
  if (/Missing description/i.test(message)) {
    return `Esta linha está sem descrição. ${BLOCKED}`;
  }
  if (/Invalid amount/i.test(message)) {
    return `O valor desta linha não é válido. ${BLOCKED}`;
  }
  if (/Too many rows/i.test(message)) {
    return 'O arquivo tem linhas demais para importar de uma vez. Divida o arquivo e tente de novo.';
  }
  if (/due date not found/i.test(message)) {
    return 'Não encontramos a data de vencimento nesta fatura. Confira se o arquivo é a fatura completa.';
  }
  if (/No .* transactions found/i.test(message)) {
    return 'Não encontramos lançamentos neste arquivo. Confira se escolheu o banco e o formato certos.';
  }
  if (/Expected Nubank CSV header/i.test(message)) {
    return 'Este arquivo não parece ser o CSV do Nubank. Confira o banco escolhido e tente de novo.';
  }
  if (/DOCTYPE|ENTITY/i.test(message)) {
    return 'Este arquivo OFX tem um formato que não aceitamos por segurança.';
  }
  return `Não conseguimos ler esta linha do arquivo. ${BLOCKED}`;
}

export interface SelectedSummaryRow {
  line: number;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
}

export function getSelectedSummary(
  rows: SelectedSummaryRow[],
  selected: Set<number>,
): { count: number; expenseTotal: number; incomeTotal: number } {
  let count = 0;
  let expenseTotal = 0;
  let incomeTotal = 0;
  for (const row of rows) {
    if (!selected.has(row.line)) continue;
    count++;
    if (row.type === 'EXPENSE') expenseTotal += row.amount;
    else incomeTotal += row.amount;
  }
  return {
    count,
    expenseTotal: Math.round(expenseTotal * 100) / 100,
    incomeTotal: Math.round(incomeTotal * 100) / 100,
  };
}

export interface InvoiceReconciliation {
  expenseCents: number;
  creditCents: number;
  paymentCents: number;
  invoiceTotalCents: number | null;
  previousBalanceCents: number | null;
  previousPaymentCents: number | null;
}

export interface InvoiceAccount {
  expenseCents: number;
  creditCents: number;
  netCents: number;
  previousBalanceCents: number;
  previousPaymentCents: number;
  invoiceTotalCents: number;
  checkCents: number;
  matches: boolean;
}

/**
 * Conta aberta da fatura: despesas menos creditos e o que entrou nesta
 * fatura. Somando o saldo anterior e tirando o pagamento anterior, tem
 * que fechar no total impresso. Sem total impresso, nao inventa conta.
 */
export function getInvoiceAccount(r: InvoiceReconciliation): InvoiceAccount | null {
  if (r.invoiceTotalCents === null) return null;
  const netCents = r.expenseCents - r.creditCents;
  const previousBalanceCents = r.previousBalanceCents ?? 0;
  const previousPaymentCents = r.previousPaymentCents ?? 0;
  const checkCents = previousBalanceCents - previousPaymentCents + netCents;
  return {
    expenseCents: r.expenseCents,
    creditCents: r.creditCents,
    netCents,
    previousBalanceCents,
    previousPaymentCents,
    invoiceTotalCents: r.invoiceTotalCents,
    checkCents,
    matches: Math.abs(checkCents - r.invoiceTotalCents) <= 1,
  };
}

/** Valor digitado em reais, com ou sem R$, vira centavos. Vazio ou invalido: null. */
export function parseBrlToCents(raw: string): number | null {
  const cleaned = raw.replace(/R\$\s*/i, '').trim();
  if (!cleaned) return null;
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}

export interface OpenInvoiceCheckRow {
  line: number;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  kind: 'transaction' | 'payment';
  duplicate: boolean;
}

export interface OpenInvoiceCheck {
  /** Soma que fica lancada: selecionadas novas mais as que ja estavam na conta. */
  launchedCents: number;
  totalCents: number | null;
  /** Quanto falta para bater com o total informado. Null sem total. */
  missingCents: number | null;
  complete: boolean;
  partial: boolean;
}

/**
 * Compara a soma lancada com o total atual da fatura aberta informado
 * pela pessoa. Sem total, a visao pode estar parcial. Com total, so
 * esta completa quando a soma bate, sem inventar numero.
 */
export function getOpenInvoiceCheck(
  rows: OpenInvoiceCheckRow[],
  selected: Set<number>,
  totalCents: number | null,
): OpenInvoiceCheck {
  let launchedCents = 0;
  for (const row of rows) {
    if (row.kind !== 'transaction') continue;
    if (!row.duplicate && !selected.has(row.line)) continue;
    launchedCents += (row.type === 'EXPENSE' ? 1 : -1) * Math.round(row.amount * 100);
  }
  if (totalCents === null) {
    return { launchedCents, totalCents, missingCents: null, complete: false, partial: true };
  }
  const missingCents = totalCents - launchedCents;
  const complete = Math.abs(missingCents) <= 1;
  return { launchedCents, totalCents, missingCents, complete, partial: !complete };
}

export interface ManualOpenInvoiceRow {
  date: string;
  description: string;
  amount: string;
  credit: boolean;
}

/**
 * Linhas do lancamento manual viram o mesmo texto da colagem, para a
 * previa e a confirmacao serem exatamente o mesmo caminho. Linha
 * incompleta nao entra e volta contada para a tela avisar.
 */
export function manualRowsToText(rows: ManualOpenInvoiceRow[]): { text: string; incomplete: number } {
  const lines: string[] = [];
  let incomplete = 0;
  for (const row of rows) {
    const description = row.description.trim().replace(/\s+/g, ' ');
    const amount = row.amount.trim();
    if (!row.date && !description && !amount) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !description || parseBrlToCents(amount) === null) {
      incomplete++;
      continue;
    }
    lines.push(`${row.date} ${description} ${row.credit ? '-' : ''}R$ ${amount.replace(/^R\$\s*/i, '')}`);
  }
  return { text: lines.join('\n'), incomplete };
}

export const OPEN_INVOICE_PARTIAL_KEY = 'nitivela:openInvoicePartial';

export interface OpenInvoicePartialState {
  householdId: string;
  accountId: string;
  missingCents: number | null;
  updatedAt: string;
}

export function saveOpenInvoicePartial(state: OpenInvoicePartialState | null): void {
  try {
    if (state === null) localStorage.removeItem(OPEN_INVOICE_PARTIAL_KEY);
    else localStorage.setItem(OPEN_INVOICE_PARTIAL_KEY, JSON.stringify(state));
  } catch {
    // Sem armazenamento no navegador, o aviso fica so na tela de importar.
  }
}

export function readOpenInvoicePartial(): OpenInvoicePartialState | null {
  try {
    const raw = localStorage.getItem(OPEN_INVOICE_PARTIAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OpenInvoicePartialState>;
    if (!parsed.householdId || !parsed.accountId) return null;
    return {
      householdId: parsed.householdId,
      accountId: parsed.accountId,
      missingCents: typeof parsed.missingCents === 'number' ? parsed.missingCents : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}
