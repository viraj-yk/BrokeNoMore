import { CATEGORY_MAP } from "./config";
import { BASE_CURRENCY } from "./currency";
import {
  budgetSummary,
  categoryTotals,
  expensesForMonth,
  monthlySeries,
  savingsTotal,
} from "./selectors";
import type { AppState } from "./types";
import { diffDays, formatINR, monthLabel, todayISO } from "./utils";

/**
 * Builds the compact, app-calculated context sent to the coach proxy.
 *
 * Every monetary value is already converted to the user's display currency by
 * the app, so the model never has to do arithmetic. No name, email, IDs or
 * other personal identifiers are included.
 */
export function buildCoachContext(state: AppState) {
  const today = todayISO();
  const summary = budgetSummary(state);
  const monthExpenses = expensesForMonth(state);
  const topCategories = categoryTotals(monthExpenses)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)
    .map((c) => ({
      category: c.label,
      spent: formatINR(c.value),
      shareOfMonth: `${Math.round(c.percentage)}%`,
      transactions: c.count,
    }));

  const trend = monthlySeries(state.expenses, 4).map((m) => ({
    month: m.label,
    spent: formatINR(m.total),
  }));

  const goals = state.goals.map((g) => {
    const daysLeft = diffDays(g.targetDate, today);
    const progress = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    return {
      name: g.name,
      saved: formatINR(g.saved),
      target: formatINR(g.target),
      remaining: formatINR(Math.max(0, g.target - g.saved)),
      progress: `${progress}%`,
      targetDate: g.targetDate,
      daysLeft,
      monthlyNeeded:
        daysLeft > 0 ? formatINR(Math.max(0, g.target - g.saved) / Math.max(1, daysLeft / 30)) : null,
    };
  });

  const monthlySubs = state.subscriptions.reduce((total, s) => {
    if (s.frequency === "yearly") return total + s.amount / 12;
    if (s.frequency === "weekly") return total + s.amount * 4.345;
    return total + s.amount;
  }, 0);

  const [yearPart, monthPart] = today.split("-").map(Number);
  const daysInMonth = new Date(yearPart, monthPart, 0).getDate();
  const daysLeftInMonth = daysInMonth - Number(today.slice(8, 10));

  const recent = [...state.expenses]
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
    .slice(0, 8)
    .map((e) => ({
      date: e.date,
      category: CATEGORY_MAP[e.category]?.label ?? "Other",
      description: e.description.slice(0, 60),
      amount: formatINR(e.amount),
    }));

  return {
    asOf: today,
    currency: {
      code: state.displayCurrency,
      base: BASE_CURRENCY,
      note: "All amounts below are already converted and formatted in this currency. Quote them exactly.",
    },
    month: {
      label: monthLabel(today.slice(0, 7)),
      budget: formatINR(summary.budget),
      spent: formatINR(summary.spent),
      remaining: formatINR(Math.max(0, summary.remaining)),
      usedPercent: `${Math.round(summary.usedPct)}%`,
      projectedMonthEnd: formatINR(summary.projected),
      dailyAverage: formatINR(summary.dailyAverage),
      todaySpent: formatINR(summary.todaySpent),
      daysLeftInMonth,
      transactionsThisMonth: monthExpenses.length,
    },
    topCategoriesThisMonth: topCategories,
    trendLast4Months: trend,
    goals,
    savings: {
      totalSaved: formatINR(savingsTotal(state)),
      activeGoals: state.goals.length,
    },
    subscriptions: {
      count: state.subscriptions.length,
      monthlyTotal: formatINR(monthlySubs),
      items: state.subscriptions.map((s) => ({
        name: s.name,
        amount: formatINR(s.amount),
        frequency: s.frequency,
      })),
    },
    recentExpenses: recent,
    totals: {
      recordedExpenses: state.expenses.length,
      lifetimeSpent: formatINR(state.expenses.reduce((t, e) => t + e.amount, 0)),
    },
  };
}
