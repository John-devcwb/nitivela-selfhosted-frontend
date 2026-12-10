/**
 * Periodo do dashboard: o filtro rapido define quantos meses entram na
 * conta a partir do mes selecionado. Anual e o ano todo, nao so janeiro.
 */
export type DashboardPeriodFilter =
  | 'thisMonth' | 'lastMonth' | 'thisQuarter' | 'thisYear' | 'custom';

export function periodMonths(filter: DashboardPeriodFilter): number {
  if (filter === 'thisYear') return 12;
  if (filter === 'thisQuarter') return 3;
  return 1;
}

const MONTH_NAMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export function periodDescription(filter: DashboardPeriodFilter, start: Date): string {
  const months = periodMonths(filter);
  const startName = MONTH_NAMES[start.getMonth()];
  if (months === 12) {
    return `Receitas, despesas e categorias somam o ano todo, de ${startName} a dezembro de ${start.getFullYear()}. Compra no cartão conta no mês da compra.`;
  }
  if (months === 3) {
    const end = new Date(start.getFullYear(), start.getMonth() + 2, 1);
    return `Receitas, despesas e categorias somam o trimestre, de ${startName} a ${MONTH_NAMES[end.getMonth()]} de ${end.getFullYear()}. Compra no cartão conta no mês da compra.`;
  }
  return `Receitas, despesas e categorias são de ${startName} de ${start.getFullYear()}. Compra no cartão conta no mês da compra, não no mês do pagamento da fatura.`;
}
