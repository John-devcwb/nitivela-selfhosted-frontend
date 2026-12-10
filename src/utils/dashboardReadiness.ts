/**
 * Prontidão por bloco do dashboard (decisão grill-me 10/12/2026):
 * cada bloco/insight declara o que precisa; sem base suficiente, a
 * conclusão é suprimida e a tela mostra o que falta — nunca um
 * percentual ou insight inventado sobre base parcial.
 */

/** Variação percentual; sem base anterior (> 0) não há percentual. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export interface MonthTotals {
  income: number;
  expense: number;
}

/**
 * Totais do mês anterior ao selecionado, a partir do comparativo mensal
 * (6 meses terminando no mês selecionado). Null sem mês anterior.
 */
export function previousMonthTotals(
  monthlyComparison: Array<{ receita: number; despesa: number }> | undefined,
): MonthTotals | null {
  if (!monthlyComparison || monthlyComparison.length < 2) return null;
  const prev = monthlyComparison[monthlyComparison.length - 2];
  return { income: prev.receita, expense: prev.despesa };
}

export type SetupItemId = 'account' | 'income' | 'expenses' | 'budget';

export interface SetupItem {
  id: SetupItemId;
  done: boolean;
  href: string;
}

export interface SetupInput {
  accountsCount: number;
  /** Totais do mês selecionado. */
  totalIncome: number;
  totalExpense: number;
  /** Somas do comparativo (6 meses): importação de fatura antiga conta aqui. */
  comparisonIncome: number;
  comparisonExpense: number;
  budgetsCount: number;
}

export function getSetupChecklist(input: SetupInput): { items: SetupItem[]; complete: boolean } {
  const items: SetupItem[] = [
    { id: 'account', done: input.accountsCount > 0, href: '/app/accounts' },
    { id: 'income', done: input.totalIncome > 0 || input.comparisonIncome > 0, href: '/app/transactions' },
    { id: 'expenses', done: input.totalExpense > 0 || input.comparisonExpense > 0, href: '/app/import' },
    { id: 'budget', done: input.budgetsCount > 0, href: '/app/budgets' },
  ];
  return { items, complete: items.every((i) => i.done) };
}

export type InsightMissing = 'previousMonth' | 'income' | 'expenses' | 'categorizedExpenses';

export interface InsightReadinessInput {
  totalIncome: number;
  totalExpense: number;
  previousIncome: number;
  previousExpense: number;
  categoryData: Array<{ despesa: number }>;
}

export interface InsightReadiness {
  savingsRate: boolean;
  incomeTrend: boolean;
  expenseTrend: boolean;
  dominantCategory: boolean;
  emergencyFund: boolean;
  healthyGrowth: boolean;
  /** O que falta para liberar os insights suprimidos. */
  missing: InsightMissing[];
}

export function getInsightReadiness(input: InsightReadinessInput): InsightReadiness {
  const hasIncome = input.totalIncome > 0;
  const hasExpense = input.totalExpense > 0;
  const expenseCategories = input.categoryData.filter((c) => c.despesa > 0);
  const categorizedExpense = expenseCategories.reduce((sum, c) => sum + c.despesa, 0);
  // Categoria dominante só com despesas majoritariamente categorizadas
  // e mais de uma categoria (uma só seria trivialmente 100%).
  const dominantCategory =
    hasExpense &&
    expenseCategories.length >= 2 &&
    categorizedExpense >= input.totalExpense * 0.8;

  const missing: InsightMissing[] = [];
  if (input.previousIncome <= 0 && input.previousExpense <= 0) missing.push('previousMonth');
  if (!hasIncome) missing.push('income');
  if (!hasExpense) missing.push('expenses');
  else if (!dominantCategory) missing.push('categorizedExpenses');

  return {
    // Taxa de poupança/reserva: receita sem despesa registrada não é
    // "poupança excelente", é base incompleta.
    savingsRate: hasIncome && hasExpense,
    incomeTrend: input.previousIncome > 0,
    expenseTrend: input.previousExpense > 0,
    dominantCategory,
    emergencyFund: hasIncome && hasExpense,
    healthyGrowth: input.previousIncome > 0 && input.previousExpense > 0,
    missing,
  };
}
