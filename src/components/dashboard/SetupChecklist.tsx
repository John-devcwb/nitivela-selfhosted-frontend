import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, X } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { getSetupChecklist, SetupInput, SetupItemId } from '../../utils/dashboardReadiness';

const DISMISSED_KEY = 'nitivela:setupChecklistDismissed';

/**
 * Checklist inicial dispensável (grill-me 10/12/2026): guia o que falta
 * para os blocos do dashboard calcularem, some quando completo.
 */
export const SetupChecklist = (input: SetupInput) => {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISSED_KEY) === 'true',
  );
  const { items, complete } = getSetupChecklist(input);

  if (dismissed || complete) return null;

  const labels: Record<SetupItemId, string> = {
    account: t.setupChecklistAccount,
    income: t.setupChecklistIncome,
    expenses: t.setupChecklistExpenses,
    budget: t.setupChecklistBudget,
  };

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, 'true');
    setDismissed(true);
  };

  return (
    <section className="surface-card p-4 sm:p-6 mb-6" aria-label={t.setupChecklistTitle}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="card-title">{t.setupChecklistTitle}</h2>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t.setupChecklistDismiss}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary hover:bg-surface-sunken hover:text-content transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 text-sm">
            {item.done ? (
              <CheckCircle2 className="h-4 w-4 text-positive flex-shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-4 w-4 text-content-tertiary flex-shrink-0" aria-hidden="true" />
            )}
            {item.done ? (
              <span className="text-content-tertiary line-through">{labels[item.id]}</span>
            ) : (
              <Link to={item.href} className="text-brand underline">
                {labels[item.id]}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-content-tertiary">{t.readinessCompetenceNote}</p>
    </section>
  );
};
