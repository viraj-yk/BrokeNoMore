import {
  BADGES,
  CATEGORIES,
  CATEGORY_MAP,
  QUESTS,
  buildQuestContext,
  getLevelInfo,
  questPeriod,
  unlockedBadgeIds,
} from "./config";
import { buildInsights } from "./insights";
import type { AppState, CategoryId, Expense } from "./types";
import {
  addDays,
  monthKey,
  monthLabel,
  pct,
  startOfWeekISO,
  sum,
  todayISO,
} from "./utils";

export function expensesForMonth(state: AppState, key = monthKey(todayISO())) {
  return state.expenses.filter((e) => monthKey(e.date) === key);
}

export interface BudgetSummary {
  budget: number;
  spent: number;
  remaining: number;
  usedPct: number;
  dailyAverage: number;
  projected: number;
  todaySpent: number;
  todayLimit: number;
}

export function budgetSummary(state: AppState): BudgetSummary {
  const today = todayISO();
  const key = monthKey(today);
  const spent = sum(expensesForMonth(state, key).map((e) => e.amount));
  const dayOfMonth = new Date().getDate();
  const todaySpent = sum(state.expenses.filter((e) => e.date === today).map((e) => e.amount));
  return {
    budget: state.monthlyBudget,
    spent,
    remaining: state.monthlyBudget - spent,
    usedPct: pct(spent, state.monthlyBudget),
    dailyAverage: dayOfMonth ? spent / dayOfMonth : 0,
    projected: dayOfMonth ? (spent / dayOfMonth) * 30 : 0,
    todaySpent,
    todayLimit: Math.round(state.monthlyBudget / 30),
  };
}

export function recentExpenses(state: AppState, limit = 5) {
  return [...state.expenses]
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
    .slice(0, limit);
}

export function categoryTotals(expenses: Expense[]) {
  const total = sum(expenses.map((e) => e.amount));
  return CATEGORIES.map((c) => {
    const value = sum(expenses.filter((e) => e.category === c.id).map((e) => e.amount));
    return { ...c, value, percentage: total ? (value / total) * 100 : 0, count: expenses.filter((e) => e.category === c.id).length };
  }).filter((c) => c.value > 0);
}

function keyForOffset(offset: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - offset);
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, "0")}`;
}

export function monthlySeries(expenses: Expense[], months = 6) {
  return Array.from({ length: months }).map((_, i) => {
    const key = keyForOffset(months - 1 - i);
    const value = sum(expenses.filter((e) => monthKey(e.date) === key).map((e) => e.amount));
    return { key, label: monthLabel(key), total: value };
  });
}

export function weeklySeries(expenses: Expense[], days = 7) {
  const today = todayISO();
  return Array.from({ length: days }).map((_, i) => {
    const date = addDays(today, -(days - 1 - i));
    const value = sum(expenses.filter((e) => e.date === date).map((e) => e.amount));
    return {
      key: date,
      label: new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short" }),
      total: value,
    };
  });
}

export function currentWeekSpend(state: AppState) {
  const weekStart = startOfWeekISO(new Date());
  return sum(state.expenses.filter((e) => e.date >= weekStart).map((e) => e.amount));
}

export function savingsTotal(state: AppState) {
  return sum(state.goals.map((g) => g.saved));
}

export function questList(state: AppState) {
  const ctx = buildQuestContext(state);
  return QUESTS.map((def) => {
    const period = questPeriod(def.cadence);
    const progress = Math.min(def.compute(ctx), def.target);
    const claimed = state.claimedQuests.some((c) => c.questId === def.id && c.period === period);
    return {
      def,
      progress,
      rawProgress: def.compute(ctx),
      target: def.target,
      period,
      claimed,
      complete: def.compute(ctx) >= def.target,
    };
  });
}

export function badgeList(state: AppState) {
  const unlocked = unlockedBadgeIds(state);
  return BADGES.map((b) => ({ ...b, unlocked: unlocked.has(b.id) }));
}

export function streakWeek(state: AppState) {
  const today = todayISO();
  const logged = new Set(state.expenses.map((e) => e.date));
  return Array.from({ length: 7 }).map((_, i) => {
    const date = addDays(today, -(6 - i));
    return {
      date,
      label: new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "narrow" }),
      active: logged.has(date),
      isToday: date === today,
    };
  });
}

export function levelInfo(state: AppState) {
  return getLevelInfo(state.profile.xp);
}

export function coachInsights(state: AppState) {
  return buildInsights({
    expenses: state.expenses,
    monthlyBudget: state.monthlyBudget,
    goals: state.goals,
    subscriptions: state.subscriptions,
  });
}

export function totalStats(state: AppState) {
  return {
    totalTracked: state.expenses.length,
    totalSpent: sum(state.expenses.map((e) => e.amount)),
    totalSaved: savingsTotal(state),
    coins: state.profile.coins,
    level: getLevelInfo(state.profile.xp).level,
    streak: state.streak.count,
    xp: state.profile.xp,
    dailyLimit: Math.round(state.monthlyBudget / 30),
    weeklyBudget: Math.round((state.monthlyBudget * 7) / 30),
  };
}

export function topCategory(expenses: Expense[]): { id: CategoryId; label: string; value: number } | null {
  const totals = categoryTotals(expenses);
  if (!totals.length) return null;
  const sorted = [...totals].sort((a, b) => b.value - a.value)[0];
  return { id: sorted.id, label: CATEGORY_MAP[sorted.id].label, value: sorted.value };
}

export function unreadNotifications(state: AppState) {
  return state.notifications.filter((n) => !n.read).length;
}

export function monthOverMonth(expenses: Expense[]) {
  const now = monthKey(todayISO());
  const prev = keyForOffset(1);
  const current = sum(expenses.filter((e) => monthKey(e.date) === now).map((e) => e.amount));
  const previous = sum(expenses.filter((e) => monthKey(e.date) === prev).map((e) => e.amount));
  const changePct = previous ? ((current - previous) / previous) * 100 : 0;
  return { current, previous, changePct };
}
