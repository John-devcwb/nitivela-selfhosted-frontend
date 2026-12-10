/**
 * Onboarding de intenção (pedido de John em 10/12/2026): ao entrar, a
 * pessoa diz o que quer fazer e cai direto no primeiro passo. O checklist
 * do dashboard continua mostrando o que falta depois disso.
 */

export type IntentId = 'card' | 'cashflow' | 'spending' | 'income';

export interface IntentState {
  accountsCount: number;
  creditCardsCount: number;
  hasExpenses: boolean;
}

export interface IntentDestination {
  href: string;
  /** Abre o formulário de nova transação já no tipo certo. */
  transactionType?: 'INCOME' | 'EXPENSE';
}

export function getIntentDestination(intent: IntentId, state: IntentState): IntentDestination {
  switch (intent) {
    case 'card':
      return { href: state.creditCardsCount > 0 ? '/app/import' : '/app/credit-cards' };
    case 'cashflow':
      return state.accountsCount > 0
        ? { href: '/app/transactions', transactionType: 'EXPENSE' }
        : { href: '/app/accounts' };
    case 'spending':
      return {
        href: state.hasExpenses ? '/app/transactions?type=EXPENSE' : '/app/import',
      };
    case 'income':
      return state.accountsCount > 0
        ? { href: '/app/transactions', transactionType: 'INCOME' }
        : { href: '/app/accounts' };
  }
}

export const INTENT_ONBOARDING_DISMISSED_KEY = 'nitivela:intentOnboardingDismissed';
export const INTENT_ONBOARDING_COMPLETED_KEY = 'nitivela:intentOnboardingCompleted';
export const INTENT_ONBOARDING_CLOSED_KEY = 'nitivela:intentOnboardingClosed';

export interface IntentOnboardingVisibility {
  /** Onboarding de configuração concluído. Sem isso, não empilha dois pop-ups. */
  setupOnboardingCompleted: boolean;
  /** Marcou "não mostrar de novo". */
  dismissed: boolean;
  /** Já escolheu uma intenção. */
  completed: boolean;
  /** Fechou no X nesta sessão. */
  closedThisSession: boolean;
}

export function shouldShowIntentOnboarding(input: IntentOnboardingVisibility): boolean {
  return (
    input.setupOnboardingCompleted &&
    !input.dismissed &&
    !input.completed &&
    !input.closedThisSession
  );
}
