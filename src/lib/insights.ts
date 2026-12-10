import { CATEGORY_MAP } from "./config";
import type { CategoryId, Expense } from "./types";
import { addDays, formatINR, monthKey, sum, todayISO } from "./utils";

export type InsightTone = "positive" | "warning" | "neutral" | "idea";

export interface Insight {
  id: string;
  title: string;
  detail: string;
  why: string;
  suggestion: string;
  tone: InsightTone;
  metric?: string;
}

interface CoachInput {
  expenses: Expense[];
  monthlyBudget: number;
  goals: { name: string; target: number; saved: number; targetDate: string }[];
  subscriptions: { name: string; amount: number; frequency: string }[];
}

function spendBetween(expenses: Expense[], from: string, to: string, category?: CategoryId) {
  return sum(
    expenses
      .filter((e) => e.date >= from && e.date <= to && (!category || e.category === category))
      .map((e) => e.amount),
  );
}

/**
 * Rule-based money coach. Every insight here is derived from the user's own
 * expense data — no model is connected, and the UI labels it accordingly.
 */
export function buildInsights(input: CoachInput): Insight[] {
  const { expenses, monthlyBudget, goals } = input;
  const today = todayISO();
  const weekStart = addDays(today, -6);
  const prevWeekStart = addDays(today, -13);
  const prevWeekEnd = addDays(today, -7);
  const month = monthKey(today);
  const monthExpenses = expenses.filter((e) => monthKey(e.date) === month);
  const monthSpend = sum(monthExpenses.map((e) => e.amount));
  const insights: Insight[] = [];

  if (monthSpend > 0) {
    const utilization = Math.round((monthSpend / monthlyBudget) * 100);
    insights.push({
      id: "utilization",
      title:
        utilization >= 90
          ? "You're close to your monthly budget"
          : utilization >= 70
            ? `You've used ${utilization}% of your monthly budget`
            : `You're at ${utilization}% of your monthly budget`,
      detail: `${formatINR(monthSpend)} of ${formatINR(monthlyBudget)} spent so far this month.`,
      why:
        utilization >= 70
          ? "The last stretch of the month is where small purchases usually tip a budget over."
          : "You still have room to keep saving without changing much about your week.",
      suggestion:
        utilization >= 70
          ? `Consider a soft cap of ${formatINR(Math.round((monthlyBudget - monthSpend) / Math.max(1, 31 - new Date().getDate())))} per day for the rest of the month.`
          : "Move the remaining buffer into a savings goal before it gets spent.",
      tone: utilization >= 90 ? "warning" : utilization >= 70 ? "idea" : "positive",
      metric: `${utilization}%`,
    });
  }

  // Week-over-week category change.
  const byCategory = new Map<CategoryId, { now: number; prev: number }>();
  for (const c of Object.keys(CATEGORY_MAP) as CategoryId[]) {
    const now = spendBetween(expenses, weekStart, today, c);
    const prev = spendBetween(expenses, prevWeekStart, prevWeekEnd, c);
    if (now > 0 || prev > 0) byCategory.set(c, { now, prev });
  }
  const changes = [...byCategory.entries()]
    .filter(([, v]) => v.prev > 0 && v.now > v.prev * 1.15 && v.now - v.prev > 150)
    .sort((a, b) => (b[1].now - b[1].prev) / b[1].prev - (a[1].now - a[1].prev) / a[1].prev);

  if (changes[0]) {
    const [cat, v] = changes[0];
    const change = Math.round(((v.now - v.prev) / v.prev) * 100);
    const meta = CATEGORY_MAP[cat];
    insights.push({
      id: `spike-${cat}`,
      title: `Your ${meta.label.toLowerCase()} spending increased by ${change}% this week`,
      detail: `${formatINR(v.now)} this week vs ${formatINR(v.prev)} last week.`,
      why:
        cat === "food"
          ? "Food is the category people most often adjust without reducing quality of life — one fewer delivery usually does it."
          : "A single category jump is easier to fix than a general spending problem.",
      suggestion:
        cat === "food"
          ? "Try preparing two meals at home this week and keep eating out for the moments that matter."
          : `Set a ${formatINR(Math.round(v.prev))} ceiling for ${meta.label.toLowerCase()} next week and check in midweek.`,
      tone: "warning",
      metric: `+${change}%`,
    });
  }

  // Top category.
  const totals = Object.entries(
    monthExpenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + e.amount;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  if (totals[0] && monthSpend > 0) {
    const [cat, amount] = totals[0];
    const meta = CATEGORY_MAP[cat as CategoryId];
    insights.push({
      id: "top-category",
      title: `${meta.label} is your largest category this month`,
      detail: `${formatINR(amount)} — ${Math.round((amount / monthSpend) * 100)}% of this month's spending.`,
      why: "Your biggest category gives the best return on any budget change you make.",
      suggestion: `Even a 10% trim here saves ${formatINR(Math.round(amount * 0.1))} a month.`,
      tone: "neutral",
      metric: `${Math.round((amount / monthSpend) * 100)}%`,
    });
  }

  // Month over month.
  const prevMonthDate = new Date();
  prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
  const prevKey = `${prevMonthDate.getFullYear()}-${`${prevMonthDate.getMonth() + 1}`.padStart(2, "0")}`;
  const prevMonthSpend = sum(expenses.filter((e) => monthKey(e.date) === prevKey).map((e) => e.amount));
  if (prevMonthSpend > 0 && monthSpend > 0) {
    const delta = Math.round(((monthSpend - prevMonthSpend) / prevMonthSpend) * 100);
    insights.push({
      id: "mom",
      title:
        delta >= 0
          ? `You're spending ${Math.abs(delta)}% more than last month`
          : `You're spending ${Math.abs(delta)}% less than last month`,
      detail: `${formatINR(monthSpend)} so far this month vs ${formatINR(prevMonthSpend)} last month. The month isn't over yet, so treat this as a pace check.`,
      why: "Month-over-month changes show whether habits are shifting, not just whether one purchase was large.",
      suggestion:
        delta >= 0
          ? "Pick one recurring expense to pause for 30 days and see whether you miss it."
          : "You're trending well — consider locking in the difference as savings.",
      tone: delta > 15 ? "warning" : delta < -5 ? "positive" : "neutral",
      metric: `${delta >= 0 ? "+" : ""}${delta}%`,
    });
  }

  // Savings goal pace.
  for (const g of goals) {
    if (!g.target) continue;
    const remaining = Math.max(0, g.target - g.saved);
    if (remaining === 0) {
      insights.push({
        id: `goal-done-${g.name}`,
        title: `${g.name} is fully funded`,
        detail: `You saved ${formatINR(g.saved)} of ${formatINR(g.target)}.`,
        why: "Completed goals are proof that the system works — they make the next goal easier.",
        suggestion: "Create the next goal and keep the monthly transfer the same size.",
        tone: "positive",
      });
      continue;
    }
    const daysLeft = Math.max(
      1,
      Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86400000),
    );
    const perMonth = Math.ceil(remaining / Math.max(1, daysLeft / 30));
    const progress = Math.round((g.saved / g.target) * 100);
    insights.push({
      id: `goal-${g.name}`,
      title:
        progress >= 60
          ? `You're on track to reach "${g.name}"`
          : `"${g.name}" needs ${formatINR(remaining)} more`,
      detail: `${progress}% funded · ${formatINR(remaining)} left · ${daysLeft} days to target.`,
      why: "Breaking a goal into a monthly transfer turns a wish into a plan.",
      suggestion: `Set aside about ${formatINR(perMonth)} per month to land on time.`,
      tone: progress >= 60 ? "positive" : "idea",
      metric: `${progress}%`,
    });
  }

  // Subscription load.
  if (input.subscriptions.length) {
    const monthly = input.subscriptions.reduce(
      (acc, s) =>
        acc + (s.frequency === "yearly" ? s.amount / 12 : s.frequency === "weekly" ? s.amount * 4.33 : s.amount),
      0,
    );
    insights.push({
      id: "subscriptions",
      title: `Subscriptions cost about ${formatINR(Math.round(monthly))} a month`,
      detail: `${input.subscriptions.length} active subscriptions, ${input.subscriptions.filter((s) => s.frequency === "yearly").length} billed yearly.`,
      why: "Recurring charges are invisible until they're listed in one place.",
      suggestion: "Cancel anything you haven't used in the last 30 days — that's usually one subscription.",
      tone: monthly > monthlyBudget * 0.08 ? "idea" : "neutral",
    });
  }

  // Daily pace.
  const dayOfMonth = new Date().getDate();
  if (monthSpend > 0 && dayOfMonth > 2) {
    const avg = monthSpend / dayOfMonth;
    const projected = avg * 31;
    insights.push({
      id: "pace",
      title:
        projected > monthlyBudget
          ? `At this pace you'd end the month ${formatINR(projected - monthlyBudget)} over budget`
          : `At this pace you'd end the month ${formatINR(monthlyBudget - projected)} under budget`,
      detail: `You're averaging ${formatINR(Math.round(avg))} per day this month.`,
      why: "A daily pace is easier to act on than a monthly total that arrives too late.",
      suggestion:
        projected > monthlyBudget
          ? "Aim for two no-spend days this week to pull the average back down."
          : "Keep this pace and move the surplus to savings on the 1st.",
      tone: projected > monthlyBudget ? "warning" : "positive",
    });
  }

  if (!insights.length) {
    insights.push({
      id: "empty",
      title: "Add your first expense to unlock insights",
      detail: "The coach analyses your tracked spending. Nothing is shared with anyone.",
      why: "Insights need a little history before they can be useful.",
      suggestion: `Log today's expense — even a ${formatINR(50)} chai helps the picture.`,
      tone: "neutral",
    });
  }

  return insights.slice(0, 7);
}
