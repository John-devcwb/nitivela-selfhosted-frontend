import { useMemo } from 'react';
import { useTransactions } from '../context/TransactionsContext';
import {
  getLiquidatedTransactions,
  getFutureTransactions,
} from '../utils/calculations';
import { format } from 'date-fns';
import { AccountType, TransactionType } from '../lib/enums';
import { useDashboardOverview } from './api/useTransactions';
import { useDefaultHousehold } from './useDefaultHousehold';
import { percentChange, previousMonthTotals } from '../utils/dashboardReadiness';

// Helper function para verificar se uma conta é cartão de crédito
const isCreditCard = (accountType: string | AccountType | undefined): boolean => {
  return accountType === AccountType.CREDIT || accountType === 'CREDIT' || accountType === 'credit';
};

/**
 * Main dashboard data hook - uses the new optimized backend endpoint
 * All calculations are done server-side for accuracy and performance
 */
export function useDashboardData(selectedMonth: Date, months = 1) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  // Fetch all dashboard data from the new optimized endpoint
  const { data: dashboardData, isLoading } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
    months,
  });

  // Extract data from response with fallbacks
  const totalIncome = dashboardData?.summary?.totalIncome ?? 0;
  const totalExpense = dashboardData?.summary?.totalExpense ?? 0;
  
  // Convert categoryBreakdown to the format expected by components
  const categoryData = useMemo(() => {
    if (!dashboardData?.categoryBreakdown) return [];
    return dashboardData.categoryBreakdown.map(cat => ({
      name: cat.name,
      receita: cat.income,
      despesa: cat.expense,
      total: cat.total,
    }));
  }, [dashboardData?.categoryBreakdown]);

  const incomeByCategory = useMemo(
    () =>
      categoryData
        .filter((c) => c.receita > 0)
        .map((c) => ({ name: c.name, value: c.receita })),
    [categoryData]
  );

  const expenseByCategory = useMemo(
    () =>
      categoryData
        .filter((c) => c.despesa > 0)
        .map((c) => ({ name: c.name, value: c.despesa })),
    [categoryData]
  );

  // Variações só com base anterior real: sem mês anterior com dados,
  // o percentual é null (nunca 100% inventado pelo backend).
  const previousTotals = dashboardData?.previousSummary
    ? { income: dashboardData.previousSummary.totalIncome, expense: dashboardData.previousSummary.totalExpense }
    : previousMonthTotals(
        dashboardData?.monthlyComparison?.map((m) => ({ receita: m.income, despesa: m.expense })),
      );
  const incomeChange = previousTotals ? percentChange(totalIncome, previousTotals.income) : null;
  const expenseChange = previousTotals ? percentChange(totalExpense, previousTotals.expense) : null;
  const previousBalance = previousTotals ? previousTotals.income - previousTotals.expense : 0;
  const balanceChange = previousTotals && previousBalance !== 0
    ? ((totalIncome - totalExpense - previousBalance) / Math.abs(previousBalance)) * 100
    : null;

  return {
    // Summary
    totalIncome,
    totalExpense,
    // Category data
    categoryData,
    incomeByCategory,
    expenseByCategory,
    // Trends
    incomeChange,
    expenseChange,
    balanceChange,
    previousTotals,
    // Loading state
    isLoading,
    // Raw data for advanced use
    dashboardData,
  };
}

/**
 * Dashboard forecast - uses the new backend endpoint
 */
export function useDashboardForecast(selectedMonth: Date) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  const { data: dashboardData } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
  });

  return dashboardData?.forecast ?? {
    predictedIncome: 0,
    predictedExpense: 0,
    predictedBalance: 0,
  };
}

/**
 * Dashboard trend - uses the new backend endpoint
 */
export function useDashboardTrend(selectedMonth: Date, _totalIncome: number, _totalExpense: number, months = 1) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  const { data: dashboardData } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
    months,
  });

  const previousTotals = dashboardData?.previousSummary
    ? { income: dashboardData.previousSummary.totalIncome, expense: dashboardData.previousSummary.totalExpense }
    : previousMonthTotals(
        dashboardData?.monthlyComparison?.map((m) => ({ receita: m.income, despesa: m.expense })),
      );
  const incomeChange = previousTotals && dashboardData
    ? percentChange(dashboardData.summary.totalIncome, previousTotals.income)
    : null;
  const expenseChange = previousTotals && dashboardData
    ? percentChange(dashboardData.summary.totalExpense, previousTotals.expense)
    : null;
  return {
    incomeChange,
    expenseChange,
    incomeTrend: incomeChange === null || incomeChange === 0 ? 'stable' as const : incomeChange > 0 ? 'up' as const : 'down' as const,
    expenseTrend: expenseChange === null || expenseChange === 0 ? 'stable' as const : expenseChange > 0 ? 'up' as const : 'down' as const,
  };
}

/**
 * Account balances - still uses local context as accounts are managed locally
 * The backend keeps account.balance updated, so we use that as source of truth
 */
export function useAccountBalances() {
  const { transactions, accounts } = useTransactions();

  const liquidatedTransactions = useMemo(
    () => getLiquidatedTransactions(transactions),
    [transactions]
  );

  const futureTransactions = useMemo(
    () => getFutureTransactions(transactions),
    [transactions]
  );

  const accountBalances = useMemo(() => {
    const balances: Record<string, number> = {};

    // Usar o account.balance do backend como fonte de verdade
    accounts.forEach((account) => {
      const accountId = account.id || '';
      const initialBalance =
        account.balance != null ? Number(account.balance) : 0;
      balances[accountId] = isNaN(initialBalance) ? 0 : initialBalance;
    });

    // Para transações sem conta
    const NO_ACCOUNT_ID = '__no_account__';
    balances[NO_ACCOUNT_ID] = 0;

    liquidatedTransactions.forEach((transaction) => {
      const accountId = transaction.accountId || NO_ACCOUNT_ID;

      if (accountId === NO_ACCOUNT_ID) {
        if (transaction.type === TransactionType.INCOME) {
          balances[NO_ACCOUNT_ID] += transaction.amount || 0;
        } else {
          balances[NO_ACCOUNT_ID] -= transaction.amount || 0;
        }
      }
    });

    return balances;
  }, [accounts, liquidatedTransactions]);

  const projectedAccountBalances = useMemo(() => {
    const balances = { ...accountBalances };

    futureTransactions.forEach((transaction) => {
      if (
        transaction.accountId &&
        balances[transaction.accountId] !== undefined
      ) {
        const account = accounts.find((a) => a.id === transaction.accountId);

        if (isCreditCard(account?.type)) {
          if (transaction.type === TransactionType.EXPENSE) {
            balances[transaction.accountId] += transaction.amount;
          } else {
            balances[transaction.accountId] -= transaction.amount;
          }
        } else {
          if (transaction.type === TransactionType.INCOME) {
            balances[transaction.accountId] += transaction.amount;
          } else {
            balances[transaction.accountId] -= transaction.amount;
          }
        }
      }
    });

    return balances;
  }, [accountBalances, futureTransactions, accounts]);

  const totalAvailableBalance = useMemo(() => {
    const NO_ACCOUNT_ID = '__no_account__';
    
    return Object.entries(accountBalances).reduce(
      (sum, [accountId, balance]) => {
        if (accountId === NO_ACCOUNT_ID) return sum;
        
        const account = accounts.find((a) => a.id === accountId);
        if (isCreditCard(account?.type)) return sum;
        
        return sum + balance;
      },
      0
    );
  }, [accountBalances, accounts]);

  const totalProjectedBalance = useMemo(() => {
    const NO_ACCOUNT_ID = '__no_account__';
    return Object.entries(projectedAccountBalances).reduce(
      (sum, [accountId, balance]) => {
        if (accountId === NO_ACCOUNT_ID) return sum;
        
        const account = accounts.find((a) => a.id === accountId);
        if (isCreditCard(account?.type)) return sum;
        
        return sum + balance;
      },
      0
    );
  }, [projectedAccountBalances, accounts]);

  return {
    accountBalances,
    projectedAccountBalances,
    totalAvailableBalance,
    totalProjectedBalance,
  };
}

/**
 * Fixed vs Variable expenses - uses the new backend endpoint
 */
export function useFixedVsVariable(selectedMonth: Date, months = 1) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  const { data: dashboardData } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
    months,
  });

  return dashboardData?.fixedVsVariable ?? {
    fixed: 0,
    variable: 0,
    fixedPercentage: 0,
    variablePercentage: 0,
  };
}

/**
 * Budget vs Realized - uses the new backend endpoint
 */
export function useBudgetVsRealized(selectedMonth: Date, months = 1) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  const { data: dashboardData } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
    months,
  });

  return dashboardData?.budgetVsRealized ?? [];
}

/**
 * Monthly Comparison - uses the new backend endpoint
 */
export function useMonthlyComparison(selectedMonth: Date, months = 1) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  const { data: dashboardData } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
    months,
  });

  return dashboardData?.monthlyComparison ?? [];
}

/**
 * Balance Evolution - uses the new backend endpoint
 */
export function useBalanceEvolution(selectedMonth: Date, months = 1) {
  const { householdId } = useDefaultHousehold();
  const monthStr = format(selectedMonth, 'yyyy-MM');

  const { data: dashboardData } = useDashboardOverview({
    householdId: householdId || undefined,
    month: monthStr,
    months,
  });

  return dashboardData?.balanceEvolution ?? [];
}