import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../utils/api';
import { useDefaultHousehold } from '../hooks/useDefaultHousehold';
import { formatCurrency } from '../utils/format';
import {
  debtTotals, settlementsWithoutCash, defaultSettleAccountId,
  type DebtLike, type DebtSettlementLike,
} from '../utils/debts';
import { Link } from 'react-router-dom';
import { useAccounts } from '../hooks/api/useAccounts';

/**
 * REC-015 debts/reimbursements UI. Separate module: settling with an
 * account chosen moves that balance as cash, without becoming income or
 * expense. Without an account, only the settlement is recorded.
 */
interface Debt extends DebtLike {
  id: string;
  counterparty: string;
  description?: string | null;
  amount: number;
  settledAmount: number;
  dueDate?: string | null;
  settlements?: DebtSettlementLike[];
}

const STATUS_LABEL: Record<Debt['status'], string> = {
  OPEN: 'Aberta',
  PARTIALLY_SETTLED: 'Parcialmente baixada',
  SETTLED: 'Baixada',
  CANCELLED: 'Cancelada',
};

export default function Debts() {
  const { householdId, household } = useDefaultHousehold();
  const canEdit = household?.role !== 'VIEWER';
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<'RECEIVABLE' | 'PAYABLE'>('RECEIVABLE');
  const [counterparty, setCounterparty] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [settleAmounts, setSettleAmounts] = useState<Record<string, string>>({});
  const [settleAccounts, setSettleAccounts] = useState<Record<string, string>>({});
  const [linkAccounts, setLinkAccounts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: debts = [], isLoading } = useQuery({
    queryKey: ['debts', householdId],
    queryFn: async () => {
      const response = await apiClient.get<Debt[]>('/debts', { householdId });
      return response.data ?? [];
    },
    enabled: !!householdId,
  });
  const totals = useMemo(() => debtTotals(debts), [debts]);
  const { data: accountsData } = useAccounts({ householdId: householdId ?? '' });
  const cashAccounts = (accountsData?.accounts ?? []).filter((a) => a.type !== 'CREDIT' && a.isActive);
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['debts'] }),
      queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  };
  const accountName = (accountId: string) =>
    cashAccounts.find((a) => a.id === accountId)?.name ?? 'conta escolhida';
  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Erro inesperado');

  const create = useMutation({
    mutationFn: async () => {
      const value = Number(amount.replace(',', '.'));
      if (!counterparty.trim()) throw new Error('Informe com quem é a dívida/reembolso');
      if (!Number.isFinite(value) || value <= 0) throw new Error('Valor deve ser positivo');
      return apiClient.post<Debt>('/debts', {
        householdId, kind, counterparty: counterparty.trim(),
        description: description.trim() || undefined,
        amount: value, dueDate: dueDate || undefined,
      });
    },
    onSuccess: () => { setCounterparty(''); setDescription(''); setAmount(''); setDueDate(''); setError(null); void invalidate(); },
    onError,
  });

  const settle = useMutation({
    mutationFn: async (debt: Debt) => {
      const raw = settleAmounts[debt.id];
      const value = raw ? Number(raw.replace(',', '.')) : debt.remainingAmount;
      if (!Number.isFinite(value) || value <= 0) throw new Error('Valor da baixa deve ser positivo');
      if (value > debt.remainingAmount) throw new Error('Baixa maior que o restante');
      const accountId = defaultSettleAccountId(settleAccounts[debt.id], cashAccounts) || undefined;
      const response = await apiClient.post<Debt>(
        `/debts/${debt.id}/settlements?householdId=${householdId}`, { amount: value, accountId },
      );
      return { response, accountId, value };
    },
    onSuccess: async ({ accountId, value }) => {
      setError(null);
      setNotice(accountId
        ? `Baixa de ${formatCurrency(value)} lançada em ${accountName(accountId)}. Saldo da conta e dashboard atualizados.`
        : `Baixa de ${formatCurrency(value)} registrada sem conta, o saldo não mudou. Você pode lançar na conta depois, aqui nesta tela.`);
      await invalidate();
    },
    onError,
  });

  const linkCash = useMutation({
    mutationFn: async ({ debt, settlement }: { debt: Debt; settlement: DebtSettlementLike }) => {
      const accountId = defaultSettleAccountId(linkAccounts[settlement.id], cashAccounts);
      if (!accountId) throw new Error('Escolha a conta onde o dinheiro entrou ou saiu');
      await apiClient.post<Debt>(
        `/debts/${debt.id}/settlements/${settlement.id}/cash?householdId=${householdId}`,
        { accountId },
      );
      return { accountId, settlement };
    },
    onSuccess: async ({ accountId, settlement }) => {
      setError(null);
      setNotice(`Baixa de ${formatCurrency(settlement.amount)} lançada em ${accountName(accountId)}. Saldo da conta e dashboard atualizados.`);
      await invalidate();
    },
    onError,
  });

  const cancel = useMutation({
    mutationFn: async (debt: Debt) =>
      apiClient.post<Debt>(`/debts/${debt.id}/cancel?householdId=${householdId}`, {}),
    onSuccess: () => { setError(null); void invalidate(); },
    onError,
  });

  const busy = create.isPending || settle.isPending || cancel.isPending || linkCash.isPending;

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-semibold">Dívidas e reembolsos</h1>
      <p className="text-sm opacity-80">
        Módulo separado: empréstimo e reembolso não viram renda nem consumo.
        Ao baixar, escolha a conta onde o dinheiro entrou ou saiu para o
        saldo acompanhar. Sem conta, a baixa só marca como quitado e o
        saldo não muda.
      </p>
      <div className="flex flex-wrap gap-4 text-sm">
        <span>A receber: <strong>{formatCurrency(totals.receivable)}</strong></span>
        <span>A pagar: <strong>{formatCurrency(totals.payable)}</strong></span>
        <span>Saldo líquido: <strong>{formatCurrency(totals.net)}</strong></span>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-green-700" role="status">{notice}</p>}
      {canEdit && cashAccounts.length === 0 && (
        <p className="text-sm">
          Você ainda não tem conta bancária cadastrada, então a baixa não tem
          onde lançar o dinheiro.{' '}
          <Link className="underline" to="/app/accounts">Criar conta bancária</Link>{' '}
          para o saldo acompanhar.
        </p>
      )}

      {canEdit && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => { e.preventDefault(); create.mutate(); }}
        >
          <label className="text-sm">Tipo
            <select className="ml-2 rounded border px-2 py-1" value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="RECEIVABLE">A receber</option>
              <option value="PAYABLE">A pagar</option>
            </select>
          </label>
          <label className="text-sm">Com quem
            <input className="ml-2 rounded border px-2 py-1" maxLength={100} value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)} required />
          </label>
          <label className="text-sm">Descrição
            <input className="ml-2 rounded border px-2 py-1" maxLength={255} value={description}
              onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label className="text-sm">Valor
            <input className="ml-2 w-28 rounded border px-2 py-1" inputMode="decimal" value={amount}
              onChange={(e) => setAmount(e.target.value)} required />
          </label>
          <label className="text-sm">Vencimento
            <input type="date" className="ml-2 rounded border px-2 py-1" value={dueDate}
              onChange={(e) => setDueDate(e.target.value)} />
          </label>
          <button type="submit" disabled={busy}
            className="rounded bg-blue-600 px-3 py-1 text-white disabled:opacity-50">
            Adicionar
          </button>
        </form>
      )}

      {isLoading ? <p className="text-sm">Carregando…</p> : debts.length === 0 ? (
        <p className="text-sm opacity-80">Nenhuma dívida ou reembolso registrado.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th>Tipo</th><th>Com quem</th><th>Descrição</th><th>Valor</th>
              <th>Baixado</th><th>Restante</th><th>Vencimento</th><th>Situação</th><th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {debts.map((debt) => {
              const open = debt.status === 'OPEN' || debt.status === 'PARTIALLY_SETTLED';
              return (
                <tr key={debt.id} className="border-t">
                  <td>{debt.kind === 'RECEIVABLE' ? 'A receber' : 'A pagar'}</td>
                  <td>{debt.counterparty}</td>
                  <td>{debt.description ?? 'Sem descrição'}</td>
                  <td>{formatCurrency(debt.amount)}</td>
                  <td>{formatCurrency(debt.settledAmount)}</td>
                  <td>{formatCurrency(debt.remainingAmount)}</td>
                  <td>{debt.dueDate ? new Date(debt.dueDate).toLocaleDateString('pt-BR') : 'Sem vencimento'}</td>
                  <td>{STATUS_LABEL[debt.status]}</td>
                  <td>
                    {canEdit && open && (
                      <span className="flex flex-wrap gap-2">
                        <input
                          className="w-24 rounded border px-2 py-1" inputMode="decimal"
                          placeholder={String(debt.remainingAmount)}
                          aria-label={`Valor da baixa de ${debt.counterparty}`}
                          value={settleAmounts[debt.id] ?? ''}
                          onChange={(e) => setSettleAmounts((p) => ({ ...p, [debt.id]: e.target.value }))}
                        />
                        <select
                          className="rounded border px-2 py-1"
                          aria-label={debt.kind === 'RECEIVABLE'
                            ? `Conta onde entrou o valor de ${debt.counterparty}`
                            : `Conta de onde saiu o valor para ${debt.counterparty}`}
                          value={defaultSettleAccountId(settleAccounts[debt.id], cashAccounts)}
                          onChange={(e) => setSettleAccounts((p) => ({ ...p, [debt.id]: e.target.value }))}
                        >
                          <option value="">Sem conta, saldo não muda</option>
                          {cashAccounts.map((account) => (
                            <option key={account.id} value={account.id}>
                              {debt.kind === 'RECEIVABLE' ? 'Entrou em ' : 'Saiu de '}{account.name}
                            </option>
                          ))}
                        </select>
                        <button type="button" disabled={busy}
                          className="rounded bg-green-600 px-2 py-1 text-white disabled:opacity-50"
                          onClick={() => settle.mutate(debt)}>Baixar</button>
                        <button type="button" disabled={busy}
                          className="rounded border px-2 py-1 disabled:opacity-50"
                          onClick={() => cancel.mutate(debt)}>Cancelar</button>
                      </span>
                    )}
                    {canEdit && settlementsWithoutCash(debt).map((settlement) => (
                      <span key={settlement.id} className="mt-2 flex flex-wrap items-center gap-2">
                        <span>
                          Baixa de {formatCurrency(settlement.amount)} em{' '}
                          {new Date(settlement.date).toLocaleDateString('pt-BR')} sem conta:
                          o saldo ainda não mudou.
                        </span>
                        {cashAccounts.length > 0 ? (
                          <>
                            <select
                              className="rounded border px-2 py-1"
                              aria-label={debt.kind === 'RECEIVABLE'
                                ? `Conta onde entrou a baixa de ${debt.counterparty}`
                                : `Conta de onde saiu a baixa para ${debt.counterparty}`}
                              value={defaultSettleAccountId(linkAccounts[settlement.id], cashAccounts)}
                              onChange={(e) => setLinkAccounts((prev) => ({ ...prev, [settlement.id]: e.target.value }))}
                            >
                              {cashAccounts.map((account) => (
                                <option key={account.id} value={account.id}>
                                  {debt.kind === 'RECEIVABLE' ? 'Entrou em ' : 'Saiu de '}{account.name}
                                </option>
                              ))}
                            </select>
                            <button type="button" disabled={busy}
                              className="rounded bg-green-600 px-2 py-1 text-white disabled:opacity-50"
                              onClick={() => linkCash.mutate({ debt, settlement })}>
                              Lançar na conta
                            </button>
                          </>
                        ) : (
                          <Link className="underline" to="/app/accounts">Criar conta bancária</Link>
                        )}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
