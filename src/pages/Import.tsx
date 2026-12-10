import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../utils/api';
import { useDefaultHousehold } from '../hooks/useDefaultHousehold';
import { useAccounts } from '../hooks/api/useAccounts';
import { formatCurrency } from '../utils/format';
import {
  getInvoiceAccount, getOpenInvoiceCheck, getSelectedSummary, manualRowsToText,
  parseBrlToCents, saveOpenInvoicePartial, translateImportError,
  type InvoiceReconciliation, type ManualOpenInvoiceRow,
} from '../utils/importPreview';
import { useI18n } from '../context/I18nContext';

/**
 * REC-011 invoice/file import: preview -> confirm.
 * Formats: generic CSV, Nubank CSV/OFX/PDF, Santander PDF.
 * Ambiguous duplicates are marked and unchecked by default (the user
 * decides line by line); invoice payment rows are never imported.
 */
type ImportFormat = 'csv' | 'nubank-csv' | 'nubank-ofx' | 'nubank-pdf' | 'santander-pdf' | 'open-invoice';

interface PreviewRow {
  line: number;
  date: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  kind: 'transaction' | 'payment';
  duplicate: boolean;
  ambiguousDuplicate: boolean;
  suggestedCategoryName: string | null;
}

interface PreviewResult {
  rows: PreviewRow[];
  errors: { line: number; message: string }[];
  reconciliation: { expectedNetCents: number | null; rowsNetCents: number; reconciles: boolean | null } & InvoiceReconciliation;
  summary: {
    total: number; new: number; duplicates: number; ambiguous: number;
    payments: number; invalid: number; suggested: number;
  };
}

const FORMAT_LABELS: Record<ImportFormat, string> = {
  csv: 'CSV genérico',
  'nubank-csv': 'Nubank CSV',
  'nubank-ofx': 'Nubank OFX',
  'nubank-pdf': 'Nubank fatura PDF',
  'santander-pdf': 'Santander fatura PDF',
  'open-invoice': 'Fatura aberta',
};

function detectFormat(fileName: string, bank: 'nubank' | 'santander' | 'generic'): ImportFormat {
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'pdf') return bank === 'santander' ? 'santander-pdf' : 'nubank-pdf';
  if (ext === 'ofx') return 'nubank-ofx';
  return bank === 'nubank' ? 'nubank-csv' : 'csv';
}

const OPEN_INVOICE_EXAMPLE = [
  '10/12/2026 Mercado Exemplo R$ 123,45',
  '11/12/2026 Farmácia Exemplo 45,90',
  '12/12/2026 Estorno Exemplo -R$ 20,00',
].join('\n');

export default function Import() {
  const { t } = useI18n();
  const { householdId, household } = useDefaultHousehold();
  const { data: accounts } = useAccounts({ householdId: householdId ?? '' });
  const canEdit = household?.role !== 'VIEWER';
  const [accountId, setAccountId] = useState('');
  const [bank, setBank] = useState<'nubank' | 'santander' | 'generic'>('nubank');
  const [content, setContent] = useState('');
  const [format, setFormat] = useState<ImportFormat>('nubank-csv');
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'closed' | 'open'>('closed');
  const [openEntry, setOpenEntry] = useState<'paste' | 'manual'>('manual');
  const [pastedText, setPastedText] = useState('');
  const [openTotal, setOpenTotal] = useState('');
  const [manualRows, setManualRows] = useState<ManualOpenInvoiceRow[]>([
    { date: '', description: '', amount: '', credit: false },
    { date: '', description: '', amount: '', credit: false },
    { date: '', description: '', amount: '', credit: false },
  ]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accountList = useMemo(() => accounts?.accounts ?? [], [accounts]);

  async function onFile(file: File) {
    setError(null);
    setMessage(null);
    setPreview(null);
    const detected = detectFormat(file.name, bank);
    setFormat(detected);
    if (detected.endsWith('-pdf')) {
      const buffer = await file.arrayBuffer();
      let binary = '';
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      setContent(btoa(binary));
    } else {
      setContent(await file.text());
    }
  }

  function openInvoiceContent(): string | null {
    if (openEntry === 'paste') return pastedText.trim() ? pastedText : null;
    const { text, incomplete } = manualRowsToText(manualRows);
    if (incomplete > 0) {
      setError('Tem linha incompleta no lançamento manual. Confira data, descrição e valor de cada linha preenchida.');
      return null;
    }
    return text || null;
  }

  async function runPreview() {
    setBusy(true);
    setError(null);
    try {
      const payload = mode === 'open'
        ? { householdId, accountId, format: 'open-invoice' as ImportFormat, content: openInvoiceContent() ?? '' }
        : { householdId, accountId, format, content };
      if (!payload.content) {
        setError(mode === 'open'
          ? 'Cole a lista de compras ou preencha as linhas do lançamento manual antes de gerar a prévia.'
          : 'Escolha o arquivo da fatura antes de gerar a prévia.');
        return;
      }
      setContent(payload.content);
      if (mode === 'open') setFormat('open-invoice');
      const response = await apiClient.post<PreviewResult>('/transactions/import/preview', payload);
      const result = response.data!;
      setPreview(result);
      // Default selection: new transaction rows only. Ambiguous duplicates
      // start unchecked; payments and exact duplicates cannot be selected.
      setSelected(new Set(
        result.rows
          .filter((r) => r.kind === 'transaction' && !r.duplicate && !r.ambiguousDuplicate)
          .map((r) => r.line),
      ));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro na prévia da importação');
    } finally {
      setBusy(false);
    }
  }

  async function runConfirm() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const includeLines = preview.rows
        .filter((r) => r.ambiguousDuplicate && selected.has(r.line))
        .map((r) => r.line);
      const excludeLines = preview.rows
        .filter((r) => r.kind === 'transaction' && !r.duplicate && !selected.has(r.line))
        .map((r) => r.line);
      const response = await apiClient.post<{
        created: number; skippedDuplicates: number; skippedAmbiguous: number; skippedPayments: number;
      }>('/transactions/import/confirm', {
        householdId, accountId, format, content, includeLines, excludeLines,
      });
      const r = response.data!;
      setMessage(
        `Importados ${r.created} lançamento(s). Duplicados ignorados: ${r.skippedDuplicates}. ` +
        `Ambíguos ignorados: ${r.skippedAmbiguous}. Pagamentos de fatura ignorados: ${r.skippedPayments}.`,
      );
      if (format === 'open-invoice' && householdId) {
        const check = getOpenInvoiceCheck(preview.rows, selected, parseBrlToCents(openTotal));
        saveOpenInvoicePartial(check.complete ? null : {
          householdId,
          accountId,
          missingCents: check.missingCents,
          updatedAt: new Date().toISOString(),
        });
      }
      setPreview(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao confirmar a importação');
    } finally {
      setBusy(false);
    }
  }

  const blocked = preview !== null && (
    preview.errors.length > 0 || preview.reconciliation.reconciles === false
  );
  const selectedSummary = preview ? getSelectedSummary(preview.rows, selected) : null;
  const invoiceAccount = preview ? getInvoiceAccount(preview.reconciliation) : null;
  const openCheck = preview && format === 'open-invoice'
    ? getOpenInvoiceCheck(preview.rows, selected, parseBrlToCents(openTotal))
    : null;
  const cents = (value: number) => formatCurrency(value / 100);

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-semibold">Importar fatura/arquivo</h1>
      <p className="text-sm opacity-80">
        Confira a prévia antes de confirmar. Compra no cartão conta no mês em que foi feita, não no mês do pagamento. Por isso, fatura antiga preenche os meses das compras. Pagamento de fatura nunca entra como receita;
        duplicidade ambígua vem desmarcada para você decidir linha a linha.
      </p>

      {accountList.length === 0 && (
        <p className="text-sm">
          Você ainda não tem conta ou cartão cadastrado, e a prévia precisa de um destino.{' '}
          <Link className="underline" to="/app/accounts">Criar conta bancária</Link>
          {' ou '}
          <Link className="underline" to="/app/credit-cards">criar cartão de crédito</Link>
          {' e voltar aqui.'}
        </p>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo de fatura">
        <button
          type="button"
          className={`rounded px-3 py-1 text-sm ${mode === 'closed' ? 'bg-blue-600 text-white' : 'border'}`}
          onClick={() => { setMode('closed'); setPreview(null); }}
        >
          {t.openInvoiceClosed}
        </button>
        <button
          type="button"
          className={`rounded px-3 py-1 text-sm ${mode === 'open' ? 'bg-blue-600 text-white' : 'border'}`}
          onClick={() => { setMode('open'); setPreview(null); }}
        >
          {t.openInvoiceOpen}
        </button>
      </div>

      {mode === 'open' && (
        <div className="space-y-3 rounded-lg border border-line p-3">
          <p className="text-sm">{t.openInvoiceHelp}</p>
          <p className="text-sm opacity-80">{t.openInvoiceSteps}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`rounded px-3 py-1 text-sm ${openEntry === 'manual' ? 'bg-blue-600 text-white' : 'border'}`}
              onClick={() => setOpenEntry('manual')}
            >
              {t.openInvoiceManual}
            </button>
            <button
              type="button"
              className={`rounded px-3 py-1 text-sm ${openEntry === 'paste' ? 'bg-blue-600 text-white' : 'border'}`}
              onClick={() => setOpenEntry('paste')}
            >
              {t.openInvoicePaste}
            </button>
          </div>
          {openEntry === 'manual' ? (
            <div className="space-y-2">
              <p className="text-sm opacity-80">{t.openInvoiceManualHelp}</p>
              {manualRows.map((row, i) => (
                <div key={i} className="flex flex-wrap items-end gap-2">
                  <label className="text-sm">
                    {t.openInvoiceDate}
                    <input
                      type="date"
                      className="ml-2 rounded border px-2 py-1"
                      value={row.date}
                      onChange={(e) => setManualRows((prev) => prev.map((r, j) => j === i ? { ...r, date: e.target.value } : r))}
                    />
                  </label>
                  <label className="text-sm">
                    {t.openInvoiceDescription}
                    <input
                      type="text"
                      className="ml-2 rounded border px-2 py-1"
                      value={row.description}
                      onChange={(e) => setManualRows((prev) => prev.map((r, j) => j === i ? { ...r, description: e.target.value } : r))}
                    />
                  </label>
                  <label className="text-sm">
                    {t.openInvoiceAmount}
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="123,45"
                      className="ml-2 w-28 rounded border px-2 py-1"
                      value={row.amount}
                      onChange={(e) => setManualRows((prev) => prev.map((r, j) => j === i ? { ...r, amount: e.target.value } : r))}
                    />
                  </label>
                  <label className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      checked={row.credit}
                      onChange={(e) => setManualRows((prev) => prev.map((r, j) => j === i ? { ...r, credit: e.target.checked } : r))}
                    />
                    {t.openInvoiceCredit}
                  </label>
                  <button
                    type="button"
                    className="rounded border px-2 py-1 text-sm"
                    onClick={() => setManualRows((prev) => prev.filter((_, j) => j !== i))}
                  >
                    {t.openInvoiceRemoveRow}
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="rounded border px-3 py-1 text-sm"
                onClick={() => setManualRows((prev) => [...prev, { date: '', description: '', amount: '', credit: false }])}
              >
                {t.openInvoiceAddRow}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm opacity-80">{t.openInvoiceExample}</p>
              <pre className="rounded bg-surface-sunken p-2 text-xs">{OPEN_INVOICE_EXAMPLE}</pre>
              <textarea
                className="w-full rounded border px-2 py-1 text-sm"
                rows={8}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={OPEN_INVOICE_EXAMPLE}
                aria-label={t.openInvoicePaste}
              />
            </div>
          )}
          <label className="block text-sm">
            {t.openInvoiceTotalLabel}
            <input
              type="text"
              inputMode="decimal"
              placeholder="1.234,56"
              className="ml-2 w-36 rounded border px-2 py-1"
              value={openTotal}
              onChange={(e) => setOpenTotal(e.target.value)}
            />
          </label>
          <p className="text-sm opacity-80">{t.openInvoiceTotalHelp}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          Conta/cartão
          <select
            className="ml-2 rounded border px-2 py-1"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            <option value="">Selecione</option>
            {accountList.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
        {mode === 'closed' && (
        <label className="text-sm">
          Banco/formato
          <select
            className="ml-2 rounded border px-2 py-1"
            value={bank}
            onChange={(e) => setBank(e.target.value as typeof bank)}
          >
            <option value="nubank">Nubank (CSV/OFX/PDF)</option>
            <option value="santander">Santander (PDF)</option>
            <option value="generic">CSV genérico</option>
          </select>
        </label>
        )}
        {mode === 'closed' && (
        <label className="text-sm">
          Arquivo da fatura
          <input
            type="file"
            accept=".csv,.ofx,.pdf"
            className="ml-2"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }}
          />
        </label>
        )}
        <button
          type="button"
          className="rounded bg-blue-600 px-3 py-1 text-white disabled:opacity-50"
          disabled={!canEdit || busy || !accountId || (mode === 'closed' && !content)}
          onClick={() => void runPreview()}
        >
          {mode === 'open' ? t.openInvoicePreview : `Gerar prévia (${FORMAT_LABELS[format]})`}
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-green-700">{message}</p>}

      {preview && (
        <div className="space-y-3">
          <p className="text-sm">
            {preview.summary.total} linha(s): {preview.summary.new} nova(s),{' '}
            {preview.summary.duplicates} duplicada(s), {preview.summary.ambiguous} ambígua(s),{' '}
            {preview.summary.payments} pagamento(s) de fatura, {preview.summary.invalid} inválida(s),{' '}
            {preview.summary.suggested} com categoria sugerida.
            {preview.reconciliation.reconciles === true && ' Soma confere com o total da fatura.'}
            {preview.reconciliation.reconciles === false &&
              ' A soma não bate com o total da fatura, então a confirmação fica bloqueada.'}
          </p>
          {invoiceAccount && (
            <div className="rounded-lg border border-line p-3 text-sm">
              <p><strong>Como a conta fecha</strong></p>
              <ul className="mt-1 space-y-0.5">
                <li>Despesas desta fatura: {cents(invoiceAccount.expenseCents)}</li>
                <li>Créditos e estornos: menos {cents(invoiceAccount.creditCents)}</li>
                <li>Entrou nesta fatura: {cents(invoiceAccount.netCents)}</li>
                <li>Saldo anterior: mais {cents(invoiceAccount.previousBalanceCents)}</li>
                <li>Pagamento da fatura anterior: menos {cents(invoiceAccount.previousPaymentCents)}</li>
                <li><strong>Total desta fatura: {cents(invoiceAccount.invoiceTotalCents)}</strong></li>
              </ul>
              <p className="mt-1 opacity-80">
                É por isso que o total de despesas não é igual ao total da fatura.
                O pagamento da fatura anterior não entra como receita, porque as compras
                já contaram no mês em que foram feitas. Se desmarcar linhas, o valor
                importado muda e aparece na barra no fim da tela.
              </p>
            </div>
          )}
          {openCheck && (
            <p className={`rounded-lg border p-3 text-sm ${openCheck.complete ? 'border-green-600' : 'border-amber-500'}`}>
              {openCheck.totalCents === null
                ? t.openInvoicePartialNoTotal
                : openCheck.complete
                  ? t.openInvoiceComplete
                  : (openCheck.missingCents ?? 0) > 0
                    ? t.openInvoicePartialMissing.replace('{amount}', cents(openCheck.missingCents ?? 0))
                    : t.openInvoiceOver.replace('{amount}', cents(Math.abs(openCheck.missingCents ?? 0)))}
              {' '}Soma que fica lançada: {cents(openCheck.launchedCents)}.
            </p>
          )}
          <p className="rounded-lg bg-surface-sunken p-3 text-sm">
            <strong>Próximo passo:</strong> confira as linhas abaixo, desmarque o que você não quer importar
            e toque em Confirmar importação na barra no fim da tela. A barra acompanha você
            enquanto rola a lista.
          </p>
          {preview.errors.map((e) => (
            <p key={e.line} className="text-sm text-red-600">
              Linha {e.line}: {translateImportError(e.message)}
            </p>
          ))}
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Importar</th><th>Data</th><th>Descrição</th><th>Valor</th><th>Categoria sugerida</th><th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {preview.rows.map((row) => {
                const selectable = row.kind === 'transaction' && !row.duplicate;
                return (
                  <tr key={row.line} className="border-t">
                    <td>
                      <input
                        type="checkbox"
                        disabled={!selectable}
                        checked={selected.has(row.line)}
                        onChange={(e) => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(row.line);
                            else next.delete(row.line);
                            return next;
                          });
                        }}
                      />
                    </td>
                    <td>{row.date}</td>
                    <td>{row.description}</td>
                    <td>{row.type === 'EXPENSE' ? '-' : '+'}{formatCurrency(row.amount)}</td>
                    <td>{row.suggestedCategoryName ?? 'Sem sugestão'}</td>
                    <td>
                      {row.kind === 'payment' ? 'Pagamento de fatura (não importa)'
                        : row.duplicate ? 'Duplicada'
                        : row.ambiguousDuplicate ? 'Possível duplicada'
                        : row.type === 'EXPENSE' ? 'Nova despesa' : 'Novo crédito'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <div className="sticky bottom-20 xl:bottom-4 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-elevated p-3 shadow-floating">
            <p className="text-sm" aria-live="polite">
              <strong>{selectedSummary?.count ?? 0} selecionada(s)</strong>
              {' '}de {preview.summary.total} linha(s)
              {selectedSummary && selectedSummary.expenseTotal > 0 && (
                <> · despesas {formatCurrency(selectedSummary.expenseTotal)}</>
              )}
              {selectedSummary && selectedSummary.incomeTotal > 0 && (
                <> · créditos {formatCurrency(selectedSummary.incomeTotal)}</>
              )}
              {blocked && (
                <span className="block text-red-600">
                  Confirmação bloqueada. Veja o aviso acima da lista.
                </span>
              )}
            </p>
            <button
              type="button"
              className="rounded bg-green-600 px-4 py-2 font-medium text-white disabled:opacity-50"
              disabled={!canEdit || busy || blocked || selected.size === 0}
              onClick={() => void runConfirm()}
            >
              {format === 'open-invoice' ? t.openInvoiceConfirm : 'Confirmar importação'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
