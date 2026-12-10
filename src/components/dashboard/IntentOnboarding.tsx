import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ChartPie, CreditCard, TrendingUp, X, LucideIcon } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import {
  getIntentDestination,
  shouldShowIntentOnboarding,
  INTENT_ONBOARDING_CLOSED_KEY,
  INTENT_ONBOARDING_COMPLETED_KEY,
  INTENT_ONBOARDING_DISMISSED_KEY,
  IntentId,
  IntentState,
} from '../../utils/intentOnboarding';

interface IntentOnboardingProps extends IntentState {
  setupOnboardingCompleted: boolean;
}

/**
 * Pop-up de orientação ao entrar: quatro intenções com clique direto para
 * o primeiro passo. Fechar no X vale para a sessão, "não mostrar de novo"
 * e escolher uma intenção valem para sempre. Nunca prende a pessoa aqui.
 */
export const IntentOnboarding = ({
  setupOnboardingCompleted,
  accountsCount,
  creditCardsCount,
  hasExpenses,
}: IntentOnboardingProps) => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [hidden, setHidden] = useState(false);
  const visible =
    !hidden &&
    shouldShowIntentOnboarding({
      setupOnboardingCompleted,
      dismissed: localStorage.getItem(INTENT_ONBOARDING_DISMISSED_KEY) === 'true',
      completed: localStorage.getItem(INTENT_ONBOARDING_COMPLETED_KEY) === 'true',
      closedThisSession: sessionStorage.getItem(INTENT_ONBOARDING_CLOSED_KEY) === 'true',
    });

  const closeForSession = () => {
    sessionStorage.setItem(INTENT_ONBOARDING_CLOSED_KEY, 'true');
    setHidden(true);
  };

  const dontShowAgain = () => {
    localStorage.setItem(INTENT_ONBOARDING_DISMISSED_KEY, 'true');
    setHidden(true);
  };

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeForSession();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  if (!visible) return null;

  const choose = (intent: IntentId) => {
    const destination = getIntentDestination(intent, {
      accountsCount,
      creditCardsCount,
      hasExpenses,
    });
    localStorage.setItem(INTENT_ONBOARDING_COMPLETED_KEY, 'true');
    setHidden(true);
    if (destination.transactionType) {
      sessionStorage.setItem('pendingTransactionType', destination.transactionType);
    }
    navigate(destination.href);
    if (destination.transactionType) {
      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent('triggerCommandHandler', { detail: { handlerKey: 'newTransaction' } }),
        );
      }, 200);
    }
  };

  const options: Array<{ id: IntentId; icon: LucideIcon; title: string; description: string }> = [
    {
      id: 'card',
      icon: CreditCard,
      title: t.intentOnboardingCardTitle,
      description: t.intentOnboardingCardDescription,
    },
    {
      id: 'cashflow',
      icon: ArrowLeftRight,
      title: t.intentOnboardingCashflowTitle,
      description: t.intentOnboardingCashflowDescription,
    },
    {
      id: 'spending',
      icon: ChartPie,
      title: t.intentOnboardingSpendingTitle,
      description: t.intentOnboardingSpendingDescription,
    },
    {
      id: 'income',
      icon: TrendingUp,
      title: t.intentOnboardingIncomeTitle,
      description: t.intentOnboardingIncomeDescription,
    },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/70 p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intent-onboarding-title"
      onClick={closeForSession}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-surface-elevated p-6 shadow-floating ring-1 ring-line-subtle animate-modal-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="intent-onboarding-title" className="text-2xl font-bold text-content">
              {t.intentOnboardingTitle}
            </h2>
            <p className="mt-1 text-sm text-content-secondary">{t.intentOnboardingDescription}</p>
          </div>
          <button
            type="button"
            onClick={closeForSession}
            aria-label={t.close}
            className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-content-secondary hover:bg-surface-sunken hover:text-content transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => choose(option.id)}
                className="rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-brand hover:bg-brand-soft"
              >
                <Icon className="h-6 w-6 text-brand" aria-hidden="true" />
                <span className="mt-2 block font-semibold text-content">{option.title}</span>
                <span className="mt-1 block text-sm text-content-secondary">
                  {option.description}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={dontShowAgain}
            className="text-sm font-medium text-content-secondary underline hover:text-content"
          >
            {t.intentOnboardingDontShowAgain}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
