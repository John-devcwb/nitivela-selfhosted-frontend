import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { debtTotals, recentSettlements, type DebtWithSettlements } from '../../utils/debts';

interface DebtRow extends DebtWithSettlements {
  id: string;
  amount: number;
  settledAmount: number;
  remainingAmount: number;
}

/**
 * Debts and reimbursements on the dashboard: what is still open each way
 * and the latest settlements, so settled money does not vanish from view.
 * Settlements are cash, never income or expense (D08).
 */
export function DebtsSummary({ householdId }: { householdId?: string }) {
  const navigate = useNavigate();
  const { data: debts = [] } = useQuery({
    queryKey: ['debts', householdId],
    queryFn: async () => {
      const response = await apiClient.get<DebtRow[]>('/debts', { householdId });
      return response.data ?? [];
    },
    enabled: !!householdId,
  });

  if (debts.length === 0) return null;
  const totals = debtTotals(debts);
  const recent = recentSettlements(debts);

  return (
    <section className="mb-6 rounded-lg bg-surface-sunken p-4" aria-label="Dívidas e reembolsos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Dívidas e reembolsos</h2>
        <button type="button" className="text-sm underline" onClick={() => navigate('/app/debts')}>
          Ver e baixar
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-sm">
        <span>A receber: <strong>{formatCurrency(totals.receivable)}</strong></span>
        <span>A pagar: <strong>{formatCurrency(totals.payable)}</strong></span>
        <span>Saldo líquido: <strong>{formatCurrency(totals.net)}</strong></span>
      </div>
      {recent.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {recent.map((settlement) => (
            <li key={settlement.id} className="flex flex-wrap justify-between gap-2">
              <span>
                {settlement.kind === 'RECEIVABLE' ? 'Recebido de ' : 'Pago para '}
                {settlement.counterparty}
                {' em '}
                {new Date(settlement.date).toLocaleDateString('pt-BR')}
              </span>
              <strong>{formatCurrency(settlement.amount)}</strong>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm opacity-80">
        Baixa com conta escolhida entra no saldo como caixa, sem virar renda nem consumo.
      </p>
    </section>
  );
}
