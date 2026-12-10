/**
 * Textos e resumo da prévia de importação. O servidor devolve mensagens
 * curtas em inglês; aqui elas viram explicação em português para a tela.
 */

const BLOCKED =
  'Ela impede a confirmação, porque importar sem entender uma linha deixaria os valores errados. Baixe a fatura de novo no banco e tente outra vez. Se a linha continuar, ela precisa de conferência antes de importar.';

export function translateImportError(message: string): string {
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
