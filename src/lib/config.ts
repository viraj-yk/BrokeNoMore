import type {
  AppState,
  BuildingDef,
  CategoryId,
  Expense,
  LevelInfo,
  SavingsContribution,
} from "./types";
import { diffDays, monthKey, pct, startOfWeekISO, sum, todayISO } from "./utils";
import { formatMoney } from "./currency";

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export const CATEGORIES: {
  id: CategoryId;
  label: string;
  color: string;
  soft: string;
}[] = [
  { id: "food", label: "Food", color: "#FB7185", soft: "rgba(251,113,133,0.14)" },
  { id: "transport", label: "Transport", color: "#60A5FA", soft: "rgba(96,165,250,0.14)" },
  { id: "shopping", label: "Shopping", color: "#FACC15", soft: "rgba(250,204,21,0.14)" },
  { id: "entertainment", label: "Entertainment", color: "#A78BFA", soft: "rgba(167,139,250,0.14)" },
  { id: "bills", label: "Bills", color: "#22C55E", soft: "rgba(34,197,94,0.14)" },
  { id: "education", label: "Education", color: "#38BDF8", soft: "rgba(56,189,248,0.14)" },
  { id: "health", label: "Health", color: "#F472B6", soft: "rgba(244,114,182,0.14)" },
  { id: "other", label: "Other", color: "#94A3B8", soft: "rgba(148,163,184,0.14)" },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  (typeof CATEGORIES)[number]
>;

/* ------------------------------------------------------------------ */
/* Levels & reward rules                                              */
/* ------------------------------------------------------------------ */

/** XP required to complete each level (index 0 = level 1 -> 2). */
export const LEVEL_XP = [100, 200, 300, 450, 600, 800, 1000, 1300, 1600, 2000];

export const REWARD_RULES = {
  expense: 10,
  dailyTrack: 20,
  underDailyBudget: 25,
  savingsQuest: 100,
  weeklyChallenge: 150,
  levelUpCoins: 25,
};

export function getLevelInfo(totalXp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  for (const req of LEVEL_XP) {
    if (remaining >= req) {
      remaining -= req;
      level += 1;
    } else break;
  }
  const needed = LEVEL_XP[level - 1] ?? 2500;
  return {
    level,
    min: totalXp - remaining,
    next: totalXp - remaining + needed,
    current: remaining,
    needed,
    pct: pct(remaining, needed),
  };
}

export const DEMO_TOTAL_XP = 100 + 200 + 300 + 320; // level 4, 320 / 450 XP

/* ------------------------------------------------------------------ */
/* Quests                                                             */
/* ------------------------------------------------------------------ */

export type QuestCadence = "daily" | "weekly";
export type QuestUnit = "count" | "money" | "percent" | "flag";

export interface QuestContext {
  expenses: Expense[];
  monthlyBudget: number;
  contributions: SavingsContribution[];
  today: string;
  weekStart: string;
  prevWeekStart: string;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  cadence: QuestCadence;
  xp: number;
  coins: number;
  target: number;
  unit: QuestUnit;
  iconKey: "receipt" | "shield" | "salad" | "layers" | "calendar" | "piggy" | "wallet" | "trend";
  compute: (ctx: QuestContext) => number;
}

const sameDay = (iso: string, day: string) => iso === day;

export const QUESTS: QuestDef[] = [
  {
    id: "daily-track",
    title: "Track today's spending",
    description: "Log at least one expense today to keep your city running.",
    cadence: "daily",
    xp: REWARD_RULES.dailyTrack,
    coins: 10,
    target: 1,
    unit: "flag",
    iconKey: "receipt",
    compute: (c) => c.expenses.filter((e) => sameDay(e.date, c.today)).length,
  },
  {
    id: "daily-limit",
    title: "Stay under today's limit",
    description: "Keep today's spending below your daily share of the monthly budget.",
    cadence: "daily",
    xp: REWARD_RULES.underDailyBudget,
    coins: 15,
    target: 1,
    unit: "flag",
    iconKey: "shield",
    compute: (c) => {
      const spent = sum(c.expenses.filter((e) => sameDay(e.date, c.today)).map((e) => e.amount));
      const limit = c.monthlyBudget / 30;
      return spent > 0 && spent <= limit ? 1 : 0;
    },
  },
  {
    id: "daily-fresh",
    title: "Skip the delivery apps",
    description: "No food orders above ₹300 today.",
    cadence: "daily",
    xp: 15,
    coins: 10,
    target: 1,
    unit: "flag",
    iconKey: "salad",
    compute: (c) => {
      const today = c.expenses.filter((e) => sameDay(e.date, c.today));
      const heavyFood = today.some((e) => e.category === "food" && e.amount > 300);
      return today.length > 0 && !heavyFood ? 1 : 0;
    },
  },
  {
    id: "daily-two",
    title: "Log two expenses",
    description: "Small entries add up. Log two transactions today.",
    cadence: "daily",
    xp: 15,
    coins: 5,
    target: 2,
    unit: "count",
    iconKey: "layers",
    compute: (c) => c.expenses.filter((e) => sameDay(e.date, c.today)).length,
  },
  {
    id: "weekly-track",
    title: "Track expenses for five days",
    description: "Consistency builds the habit — and the skyline.",
    cadence: "weekly",
    xp: REWARD_RULES.weeklyChallenge,
    coins: 50,
    target: 5,
    unit: "count",
    iconKey: "calendar",
    compute: (c) => {
      const days = new Set(
        c.expenses.filter((e) => e.date >= c.weekStart).map((e) => e.date),
      );
      return days.size;
    },
  },
  {
    id: "weekly-save",
    title: "Save ₹500 this week",
    description: "Move ₹500 into any savings goal before Sunday.",
    cadence: "weekly",
    xp: REWARD_RULES.savingsQuest,
    coins: 50,
    target: 500,
    unit: "money",
    iconKey: "piggy",
    compute: (c) =>
      sum(c.contributions.filter((x) => x.date >= c.weekStart).map((x) => x.amount)),
  },
  {
    id: "weekly-budget",
    title: "Stay within your weekly budget",
    description: "Keep this week's spend below your prorated monthly budget.",
    cadence: "weekly",
    xp: 150,
    coins: 75,
    target: 1,
    unit: "flag",
    iconKey: "wallet",
    compute: (c) => {
      const spent = sum(c.expenses.filter((e) => e.date >= c.weekStart).map((e) => e.amount));
      return spent > 0 && spent <= (c.monthlyBudget * 7) / 30 ? 1 : 0;
    },
  },
  {
    id: "weekly-shopping",
    title: "Trim shopping by 20%",
    description: "Spend at least 20% less on shopping than last week.",
    cadence: "weekly",
    xp: REWARD_RULES.savingsQuest,
    coins: 50,
    target: 20,
    unit: "percent",
    iconKey: "trend",
    compute: (c) => {
      const wk = sum(
        c.expenses
          .filter((e) => e.date >= c.weekStart && e.category === "shopping")
          .map((e) => e.amount),
      );
      const prev = sum(
        c.expenses
          .filter(
            (e) =>
              e.date >= c.prevWeekStart && e.date < c.weekStart && e.category === "shopping",
          )
          .map((e) => e.amount),
      );
      if (prev <= 0) return 0;
      return Math.round(Math.max(0, 1 - wk / prev) * 100);
    },
  },
];

export function buildQuestContext(
  state: AppState,
  today = todayISO(),
): QuestContext {
  const weekStart = startOfWeekISO(new Date(today));
  const prevWeekStart = startOfWeekISO(new Date(`${weekStart}T00:00:00`));
  const prevDate = new Date(`${weekStart}T00:00:00`);
  prevDate.setDate(prevDate.getDate() - 7);
  const prevWeek = `${prevDate.getFullYear()}-${`${prevDate.getMonth() + 1}`.padStart(2, "0")}-${`${prevDate.getDate()}`.padStart(2, "0")}`;
  return {
    expenses: state.expenses,
    monthlyBudget: state.monthlyBudget,
    contributions: state.contributions,
    today,
    weekStart,
    prevWeekStart: prevWeek || prevWeekStart,
  };
}

export function questPeriod(cadence: QuestCadence, today = todayISO()) {
  return cadence === "daily" ? today : startOfWeekISO(new Date(today));
}

export function formatQuestProgress(unit: QuestUnit, value: number, target: number) {
  if (unit === "money") return `${formatMoney(value)} / ${formatMoney(target)}`;
  if (unit === "percent") return `${Math.round(value)}% / ${target}%`;
  if (unit === "flag") return value >= target ? "Done" : "In progress";
  return `${Math.min(value, target)} / ${target}`;
}

/* ------------------------------------------------------------------ */
/* Badges                                                             */
/* ------------------------------------------------------------------ */

export interface BadgeStats {
  level: number;
  streakBest: number;
  totalExpenses: number;
  totalSaved: number;
  buildingsOwned: number;
  questsClaimed: number;
  goalsCount: number;
  completedMonthsUnderBudget: number;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  iconKey: "sparkles" | "calendar" | "crown" | "wallet" | "trophy" | "piggy" | "building";
  check: (stats: BadgeStats) => boolean;
}

export const BADGES: BadgeDef[] = [
  {
    id: "first-save",
    name: "First Save",
    description: "Create your first savings goal.",
    iconKey: "sparkles",
    check: (s) => s.goalsCount > 0,
  },
  {
    id: "seven-day",
    name: "7-Day Tracker",
    description: "Log expenses on seven consecutive days.",
    iconKey: "calendar",
    check: (s) => s.streakBest >= 7,
  },
  {
    id: "budget-master",
    name: "Budget Master",
    description: "Finish a full month under budget.",
    iconKey: "wallet",
    check: (s) => s.completedMonthsUnderBudget >= 1,
  },
  {
    id: "smart-spender",
    name: "Smart Spender",
    description: "Track at least 30 expenses.",
    iconKey: "crown",
    check: (s) => s.totalExpenses >= 30,
  },
  {
    id: "quest-champion",
    name: "Quest Champion",
    description: "Claim four quest rewards.",
    iconKey: "trophy",
    check: (s) => s.questsClaimed >= 4,
  },
  {
    id: "savings-superstar",
    name: "Savings Superstar",
    description: "Set aside ₹5,000 in total savings.",
    iconKey: "piggy",
    check: (s) => s.totalSaved >= 5000,
  },
  {
    id: "city-architect",
    name: "City Architect",
    description: "Own six buildings in your city.",
    iconKey: "building",
    check: (s) => s.buildingsOwned >= 6,
  },
];

/**
 * Counts months that are already over (strictly before the current month),
 * have tracked expenses, and were spent at or below the current monthly
 * budget. There is no backend scheduler in this demo, so completed months are
 * derived from the stored expense history instead of a month-end job. The
 * current budget is used for historical months because per-month budget
 * history is not stored.
 */
export function monthsCompletedUnderBudget(state: AppState): number {
  const current = monthKey(todayISO());
  const totals = new Map<string, number>();
  for (const expense of state.expenses) {
    const key = monthKey(expense.date);
    if (!key || key >= current) continue;
    totals.set(key, (totals.get(key) ?? 0) + expense.amount);
  }
  let count = 0;
  totals.forEach((total) => {
    if (total > 0 && total <= state.monthlyBudget) count += 1;
  });
  return count;
}

export function badgeStats(state: AppState): BadgeStats {
  const level = getLevelInfo(state.profile.xp).level;
  const totalSaved = sum(state.goals.map((g) => g.saved));
  return {
    level,
    streakBest: state.streak.best,
    totalExpenses: state.expenses.length,
    totalSaved,
    buildingsOwned: Object.values(state.buildings).filter((l) => l > 0).length,
    questsClaimed: state.claimedQuests.length,
    goalsCount: state.goals.length,
    completedMonthsUnderBudget: monthsCompletedUnderBudget(state),
  };
}

export function unlockedBadgeIds(state: AppState) {
  const stats = badgeStats(state);
  return new Set(BADGES.filter((b) => b.check(stats)).map((b) => b.id));
}

/* ------------------------------------------------------------------ */
/* City                                                               */
/* ------------------------------------------------------------------ */

export const BUILDINGS: BuildingDef[] = [
  {
    id: "starter-home",
    name: "Starter Home",
    description: "Every financial world begins with a roof and a budget.",
    kind: "home",
    cost: 0,
    requiredLevel: 1,
    maxLevel: 3,
    position: [-6.3, 3.0],
    footprint: [2.1, 2.1],
    height: 2.4,
    accent: "#22C55E",
  },
  {
    id: "coffee-shop",
    name: "Coffee Shop",
    description: "Where small daily habits — and small daily spends — begin.",
    kind: "cafe",
    cost: 150,
    requiredLevel: 1,
    maxLevel: 3,
    position: [5.9, 3.0],
    footprint: [1.8, 1.8],
    height: 1.9,
    accent: "#FACC15",
  },
  {
    id: "green-park",
    name: "Green Park",
    description: "A calm corner of the city, funded by money you didn't spend.",
    kind: "park",
    cost: 120,
    requiredLevel: 1,
    maxLevel: 3,
    position: [-6.4, -3.0],
    footprint: [3.2, 3.2],
    height: 0.25,
    accent: "#22C55E",
  },
  {
    id: "library",
    name: "Library",
    description: "Knowledge compounds faster than interest.",
    kind: "civic",
    cost: 200,
    requiredLevel: 2,
    maxLevel: 3,
    position: [5.9, -2.9],
    footprint: [2.4, 2.4],
    height: 2.8,
    accent: "#38BDF8",
  },
  {
    id: "shopping-center",
    name: "Shopping Center",
    description: "A reminder that wants are not needs — but they can be planned for.",
    kind: "shop",
    cost: 350,
    requiredLevel: 3,
    maxLevel: 3,
    position: [0, 3.3],
    footprint: [3, 2.4],
    height: 2.2,
    accent: "#F472B6",
  },
  {
    id: "community-center",
    name: "Community Center",
    description: "Shared goals, shared wins. Unlocked at level 5.",
    kind: "civic",
    cost: 600,
    requiredLevel: 5,
    maxLevel: 3,
    position: [0, -3.2],
    footprint: [2.6, 2.6],
    height: 3,
    accent: "#A78BFA",
  },
  {
    id: "eco-tower",
    name: "Eco Tower",
    description: "A skyline landmark for low-waste, high-savings living.",
    kind: "tech",
    cost: 900,
    requiredLevel: 6,
    maxLevel: 3,
    position: [-6.4, -7.8],
    footprint: [2.2, 2.2],
    height: 5,
    accent: "#22C55E",
  },
  {
    id: "finance-hub",
    name: "Smart Finance Hub",
    description: "The nerve center of your money world. Level 7 and up.",
    kind: "tech",
    cost: 1500,
    requiredLevel: 7,
    maxLevel: 3,
    position: [0, -7.8],
    footprint: [2.8, 2.8],
    height: 4,
    accent: "#FACC15",
  },
];

export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map((b) => [b.id, b])) as Record<
  string,
  BuildingDef
>;

export function upgradeCost(def: BuildingDef, currentLevel: number) {
  const base = def.cost > 0 ? def.cost : 180;
  return Math.round(((base * 0.55 + 120) * Math.max(1, currentLevel)) / 10) * 10;
}

export interface DecorationDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  type: "tree" | "fountain" | "bench" | "lamp" | "statue" | "billboard";
}

export const DECORATIONS: DecorationDef[] = [
  { id: "tree", name: "Oak Tree", description: "A little green for the boulevard.", cost: 40, type: "tree" },
  { id: "lamp", name: "Street Lamp", description: "Warm light for evening walks.", cost: 25, type: "lamp" },
  { id: "bench", name: "Park Bench", description: "Somewhere to sit and review your budget.", cost: 35, type: "bench" },
  { id: "flowers", name: "Flower Bed", description: "Colour for the city square.", cost: 30, type: "tree" },
  { id: "fountain", name: "Fountain", description: "The centerpiece your savings built.", cost: 120, type: "fountain" },
  { id: "billboard", name: "Billboard", description: "Advertise your good money habits.", cost: 150, type: "billboard" },
  { id: "statue", name: "Founder Statue", description: "For the architect of this skyline.", cost: 200, type: "statue" },
];

export const DECORATION_MAP = Object.fromEntries(DECORATIONS.map((d) => [d.id, d])) as Record<
  string,
  DecorationDef
>;

/* ------------------------------------------------------------------ */
/* Budget helpers                                                     */
/* ------------------------------------------------------------------ */

export const dailyLimit = (monthlyBudget: number) => Math.round(monthlyBudget / 30);
export const weeklyBudget = (monthlyBudget: number) => Math.round((monthlyBudget * 7) / 30);

export function daysUntil(iso: string, today = todayISO()) {
  return diffDays(iso, today);
}
