import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  BUILDING_MAP,
  CATEGORY_MAP,
  DECORATION_MAP,
  QUESTS,
  buildQuestContext,
  getLevelInfo,
  monthsCompletedUnderBudget,
  questPeriod,
  upgradeCost,
} from "./config";
import { APP_VERSION, STORAGE_KEY, createInitialState, createNewUserState } from "./seed";
import { useAuth } from "./auth";
import { authApi, stateApi } from "./api";
import type {
  AppNotification,
  AppState,
  CategoryId,
  Expense,
  RewardTx,
  SavingsGoal,
} from "./types";
import {
  addDays,
  diffDays,
  formatINR,
  monthKey,
  splitShares,
  startOfWeekISO,
  sum,
  todayISO,
  uid,
} from "./utils";
import {
  BASE_CURRENCY,
  effectiveCurrency,
  formatBaseINR,
  rateFor,
  setActiveCurrency,
} from "./currency";
import { fetchFxRates, isCacheStale, readFxCache, writeFxCache } from "./fx";

/* ------------------------------------------------------------------ */
/* Reducer helpers                                                    */
/* ------------------------------------------------------------------ */

function notify(
  notifications: AppNotification[],
  input: Pick<AppNotification, "title" | "body" | "kind">,
): AppNotification[] {
  const entry: AppNotification = {
    ...input,
    id: uid("n"),
    at: new Date().toISOString(),
    read: false,
  };
  return [entry, ...notifications].slice(0, 40);
}

function rewardEntry(kind: RewardTx["kind"], amount: number, reason: string): RewardTx {
  return { id: uid("rw"), kind, amount, reason, at: new Date().toISOString() };
}

/**
 * Grants XP and/or coins once per `key`. Level crossings bump coins and set a
 * pending celebration. Never allows the coin balance to go negative.
 */
function grant(
  state: AppState,
  { xp = 0, coins = 0, reason, key }: { xp?: number; coins?: number; reason: string; key?: string },
): AppState {
  if (key && state.xpAwards.includes(key)) return state;
  const before = getLevelInfo(state.profile.xp).level;
  const nextXp = state.profile.xp + xp;
  const after = getLevelInfo(nextXp).level;
  const levelsGained = Math.max(0, after - before);
  const levelCoins = levelsGained * 25;
  const nextCoins = Math.max(0, state.profile.coins + coins + levelCoins);

  const ledger = [...state.ledger];
  if (xp > 0) ledger.push(rewardEntry("xp", xp, reason));
  if (coins + levelCoins > 0) {
    ledger.push(rewardEntry("coins", coins + levelCoins, levelsGained ? `${reason} · level ${after} bonus` : reason));
  }

  let notifications = state.notifications;
  if (levelsGained > 0) {
    notifications = notify(notifications, {
      title: `Level ${after} reached!`,
      body: `Your city expanded. +${levelCoins} coins added to your balance.`,
      kind: "reward",
    });
  }

  return {
    ...state,
    profile: { ...state.profile, xp: nextXp, coins: nextCoins },
    ledger,
    notifications,
    xpAwards: key ? [...state.xpAwards, key] : state.xpAwards,
    pendingLevelUp: levelsGained > 0 ? after : state.pendingLevelUp,
  };
}

function applyStreak(
  streak: AppState["streak"],
  date: string,
): { streak: AppState["streak"]; freezeUsed: boolean } {
  const today = todayISO();
  const history = streak.history.includes(date) ? streak.history : [...streak.history, date];
  if (date !== today) return { streak: { ...streak, history }, freezeUsed: false };

  if (streak.lastDate === today)
    return { streak: { ...streak, history }, freezeUsed: false };

  const gap = streak.lastDate ? diffDays(today, streak.lastDate) : 99;
  let count = streak.count;
  let freezes = streak.freezes;
  let freezesUsed = streak.freezesUsed;
  let freezeUsed = false;

  if (gap === 1) {
    count = streak.count + 1;
  } else if (gap === 2 && freezes > 0) {
    // One missed day, protected automatically by a freeze.
    count = streak.count + 1;
    freezes -= 1;
    freezesUsed += 1;
    freezeUsed = true;
  } else {
    count = 1;
  }

  return {
    streak: {
      count,
      best: Math.max(streak.best, count),
      lastDate: today,
      freezes,
      freezesUsed,
      history: history.slice(-90),
    },
    freezeUsed,
  };
}

function reflectBudget(state: AppState): AppState {
  const month = monthKey(todayISO());
  const spent = sum(state.expenses.filter((e) => monthKey(e.date) === month).map((e) => e.amount));
  const ratio = spent / state.monthlyBudget;
  if (ratio < 0.8) return state;
  const key = `budget-warning:${month}:${ratio >= 1 ? "over" : "near"}`;
  if (state.xpAwards.includes(key)) return state;
  return {
    ...state,
    xpAwards: [...state.xpAwards, key],
    notifications: notify(state.notifications, {
      title: ratio >= 1 ? "You've gone over this month's budget" : "80% of your budget is used",
      body:
        ratio >= 1
          ? `You've spent ${formatBaseINR(spent)} of ${formatBaseINR(state.monthlyBudget)}. Adjust your pace or budget in Settings.`
          : `${formatBaseINR(state.monthlyBudget - spent)} remains. A softer week keeps your city growing.`,
      kind: "budget",
    }),
  };
}

function checkNewQuests(prev: AppState, next: AppState): AppState {
  if (next.notifications === prev.notifications) return next;
  return next;
}

export type ActionResult = { ok: boolean; message?: string };

export type Action =
  | { type: "ADD_EXPENSE"; expense: Omit<Expense, "createdAt" | "id"> & { id?: string } }
  | { type: "UPDATE_EXPENSE"; expense: Expense }
  | { type: "DELETE_EXPENSE"; id: string }
  | { type: "ADD_GOAL"; goal: SavingsGoal }
  | { type: "DELETE_GOAL"; id: string }
  | { type: "CONTRIBUTE_GOAL"; goalId: string; amount: number }
  | { type: "CLAIM_QUEST"; questId: string }
  | { type: "BUY_BUILDING"; id: string }
  | { type: "UPGRADE_BUILDING"; id: string }
  | { type: "BUY_DECORATION"; id: string }
  | { type: "USE_STREAK_FREEZE" }
  | { type: "SET_BUDGET"; budget: number }
  | { type: "SET_CURRENCY"; currency: string }
  | { type: "FX_LOADING" }
  | { type: "FX_SUCCESS"; snapshot: { rates: Record<string, number>; fetchedAt: number; provider: string } }
  | { type: "FX_ERROR"; message: string }
  | { type: "SET_PROFILE"; name: string; email: string }
  | { type: "ADD_SUBSCRIPTION"; subscription: AppState["subscriptions"][number] }
  | { type: "TOGGLE_SUBSCRIPTION"; id: string }
  | { type: "DELETE_SUBSCRIPTION"; id: string }
  | { type: "ADD_BILL_SPLIT"; split: AppState["billSplits"][number] }
  | { type: "DELETE_BILL_SPLIT"; id: string }
  | { type: "TOGGLE_CHALLENGE"; id: string }
  | { type: "READ_NOTIFICATIONS" }
  | { type: "CLEAR_LEVEL_UP" }
  | { type: "COMPLETE_ONBOARDING" }
  | { type: "RESET_DEMO" }
  | { type: "IMPORT_STATE"; state: AppState };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "ADD_EXPENSE": {
      const expense: Expense = {
        ...action.expense,
        id: action.expense.id ?? uid("exp"),
        createdAt: new Date().toISOString(),
      };
      if (!Number.isFinite(expense.amount) || expense.amount <= 0) return state;
      const streakResult = applyStreak(state.streak, expense.date);
      let next: AppState = {
        ...state,
        expenses: [expense, ...state.expenses],
        streak: streakResult.streak,
      };
      if (streakResult.freezeUsed) {
        next = {
          ...next,
          notifications: notify(next.notifications, {
            title: "Streak freeze used",
            body: "One missed day was protected automatically, so your streak continues.",
            kind: "streak",
          }),
        };
      }
      next = grant(next, {
        xp: 10,
        reason: `Logged expense: ${expense.description}`,
        key: `expense:${expense.id}`,
      });
      next = reflectBudget(next);
      const wasComplete = new Set(questListComplete(state).map((q) => q.id));
      const nowComplete = questListComplete(next).filter((q) => !wasComplete.has(q.id));
      if (nowComplete.length) {
        next = {
          ...next,
          notifications: notify(next.notifications, {
            title: `${nowComplete.length} quest${nowComplete.length > 1 ? "s" : ""} ready to claim`,
            body: nowComplete.map((q) => q.title).join(" · "),
            kind: "quest",
          }),
        };
      }
      return next;
    }
    case "UPDATE_EXPENSE": {
      const previous = state.expenses.find((e) => e.id === action.expense.id);
      if (!previous) return state;
      if (!Number.isFinite(action.expense.amount) || action.expense.amount <= 0) return state;
      return reflectBudget({
        ...state,
        expenses: state.expenses.map((e) => (e.id === action.expense.id ? action.expense : e)),
      });
    }
    case "DELETE_EXPENSE": {
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.id) };
    }
    case "ADD_GOAL": {
      return {
        ...state,
        goals: [action.goal, ...state.goals],
        notifications: notify(state.notifications, {
          title: "New savings goal created",
          body: `${action.goal.name} · ${action.goal.target.toLocaleString("en-IN")} target.`,
          kind: "system",
        }),
      };
    }
    case "DELETE_GOAL": {
      return {
        ...state,
        goals: state.goals.filter((g) => g.id !== action.id),
        contributions: state.contributions.filter((c) => c.goalId !== action.id),
      };
    }
    case "CONTRIBUTE_GOAL": {
      const goal = state.goals.find((g) => g.id === action.goalId);
      if (!goal || action.amount <= 0) return state;
      const room = Math.max(0, goal.target - goal.saved);
      const amount = Math.min(Math.round(action.amount), room);
      if (amount <= 0) return state;
      const goals = state.goals.map((g) =>
        g.id === goal.id ? { ...g, saved: g.saved + amount } : g,
      );
      const completed = goal.saved + amount >= goal.target;
      const totalSaved = sum(goals.map((g) => g.saved));
      let next: AppState = {
        ...state,
        goals,
        contributions: [
          { id: uid("ctr"), goalId: goal.id, amount, date: todayISO() },
          ...state.contributions,
        ],
      };
      if (completed) {
        next = grant(next, {
          xp: 100,
          coins: 100,
          reason: `Savings goal completed: ${goal.name}`,
          key: `goal-complete:${goal.id}`,
        });
        next = {
          ...next,
          notifications: notify(next.notifications, {
            title: "Savings goal reached 🎉",
            body: `${goal.name} is fully funded. +100 XP, +100 coins.`,
            kind: "reward",
          }),
        };
      }
      for (const milestone of [1000, 5000, 10000, 25000]) {
        if (totalSaved >= milestone) {
          next = grant(next, {
            coins: milestone === 1000 ? 150 : 200,
            reason: `Savings milestone: ${formatBaseINR(milestone)}`,
            key: `milestone:${milestone}`,
          });
        }
      }
      return next;
    }
    case "CLAIM_QUEST": {
      const def = QUESTS.find((q) => q.id === action.questId);
      if (!def) return state;
      const ctx = buildQuestContext(state);
      const period = questPeriod(def.cadence);
      const claimed = state.claimedQuests.some(
        (c) => c.questId === def.id && c.period === period,
      );
      if (claimed || def.compute(ctx) < def.target) return state;
      let next: AppState = {
        ...state,
        claimedQuests: [
          {
            questId: def.id,
            period,
            at: new Date().toISOString(),
            xp: def.xp,
            coins: def.coins,
          },
          ...state.claimedQuests,
        ],
      };
      next = grant(next, {
        xp: def.xp,
        coins: def.coins,
        reason: `Quest complete: ${def.title}`,
      });
      next = {
        ...next,
        notifications: notify(next.notifications, {
          title: "Quest reward claimed",
          body: `${def.title} · +${def.xp} XP, +${def.coins} coins.`,
          kind: "quest",
        }),
      };
      return next;
    }
    case "BUY_BUILDING": {
      const def = BUILDING_MAP[action.id];
      if (!def) return state;
      const owned = state.buildings[action.id] ?? 0;
      const level = getLevelInfo(state.profile.xp).level;
      if (owned > 0 || level < def.requiredLevel || state.profile.coins < def.cost) return state;
      let next: AppState = {
        ...state,
        profile: { ...state.profile, coins: state.profile.coins - def.cost },
        buildings: { ...state.buildings, [action.id]: 1 },
        notifications: notify(state.notifications, {
          title: `${def.name} unlocked`,
          body: `You spent ${def.cost} coins to expand your city.`,
          kind: "city",
        }),
      };
      next = grant(next, { xp: 30, reason: `Built ${def.name}` });
      return next;
    }
    case "UPGRADE_BUILDING": {
      const def = BUILDING_MAP[action.id];
      const current = state.buildings[action.id] ?? 0;
      if (!def || current <= 0 || current >= def.maxLevel) return state;
      const cost = upgradeCost(def, current);
      if (state.profile.coins < cost) return state;
      let next: AppState = {
        ...state,
        profile: { ...state.profile, coins: state.profile.coins - cost },
        buildings: { ...state.buildings, [action.id]: current + 1 },
        notifications: notify(state.notifications, {
          title: `${def.name} upgraded to level ${current + 1}`,
          body: `-${cost} coins. Your skyline is evolving.`,
          kind: "city",
        }),
      };
      next = grant(next, { xp: 25, reason: `Upgraded ${def.name}` });
      return next;
    }
    case "BUY_DECORATION": {
      const def = DECORATION_MAP[action.id];
      if (!def || state.profile.coins < def.cost) return state;
      return {
        ...state,
        profile: { ...state.profile, coins: state.profile.coins - def.cost },
        decorations: [...state.decorations, def.id],
        notifications: notify(state.notifications, {
          title: `${def.name} placed`,
          body: `-${def.cost} coins. New decoration added to the city map.`,
          kind: "city",
        }),
      };
    }
    case "USE_STREAK_FREEZE": {
      const today = todayISO();
      const gap = state.streak.lastDate ? diffDays(today, state.streak.lastDate) : 99;
      if (state.streak.freezes <= 0 || gap !== 2) return state;
      return {
        ...state,
        streak: {
          ...state.streak,
          lastDate: addDays(today, -1),
          freezes: state.streak.freezes - 1,
          freezesUsed: state.streak.freezesUsed + 1,
        },
        notifications: notify(state.notifications, {
          title: "Streak freeze used",
          body: "Yesterday is protected. Log an expense today to keep the streak alive.",
          kind: "streak",
        }),
      };
    }
    case "SET_BUDGET": {
      const budget = Math.round(action.budget);
      if (!Number.isFinite(budget) || budget < 1000) return state;
      return { ...state, monthlyBudget: budget };
    }
    case "SET_CURRENCY": {
      if (!/^[A-Z]{3}$/.test(action.currency)) return state;
      return { ...state, displayCurrency: action.currency };
    }
    case "FX_LOADING": {
      return { ...state, fx: { ...state.fx, status: "loading", error: null } };
    }
    case "FX_SUCCESS": {
      return {
        ...state,
        fx: {
          status: "ready",
          base: "INR",
          rates: action.snapshot.rates,
          fetchedAt: action.snapshot.fetchedAt,
          provider: action.snapshot.provider,
          error: null,
        },
      };
    }
    case "FX_ERROR": {
      return {
        ...state,
        fx: {
          ...state.fx,
          status: state.fx.fetchedAt ? "stale" : "error",
          error: action.message,
        },
      };
    }
    case "SET_PROFILE": {
      return {
        ...state,
        profile: {
          ...state.profile,
          name: action.name.trim() || state.profile.name,
          email: action.email.trim() || state.profile.email,
        },
      };
    }
    case "ADD_SUBSCRIPTION": {
      return { ...state, subscriptions: [action.subscription, ...state.subscriptions] };
    }
    case "TOGGLE_SUBSCRIPTION": {
      return {
        ...state,
        subscriptions: state.subscriptions.map((s) =>
          s.id === action.id ? { ...s, reminder: !s.reminder } : s,
        ),
      };
    }
    case "DELETE_SUBSCRIPTION": {
      return { ...state, subscriptions: state.subscriptions.filter((s) => s.id !== action.id) };
    }
    case "ADD_BILL_SPLIT": {
      return { ...state, billSplits: [action.split, ...state.billSplits] };
    }
    case "DELETE_BILL_SPLIT": {
      return { ...state, billSplits: state.billSplits.filter((s) => s.id !== action.id) };
    }
    case "TOGGLE_CHALLENGE": {
      const joined = state.joinedChallenges.includes(action.id);
      return {
        ...state,
        joinedChallenges: joined
          ? state.joinedChallenges.filter((id) => id !== action.id)
          : [...state.joinedChallenges, action.id],
      };
    }
    case "READ_NOTIFICATIONS": {
      return { ...state, notifications: state.notifications.map((n) => ({ ...n, read: true })) };
    }
    case "CLEAR_LEVEL_UP": {
      return { ...state, pendingLevelUp: null };
    }
    case "COMPLETE_ONBOARDING": {
      return { ...state, onboarded: true };
    }
    case "RESET_DEMO": {
      // Reset restores the demo data but keeps the user's currency preference and rates.
      return {
        ...createInitialState(),
        onboarded: true,
        displayCurrency: state.displayCurrency,
        fx: state.fx,
      };
    }
    case "IMPORT_STATE": {
      return action.state;
    }
    default:
      return state;
  }
}

/** Lightweight quest completeness check used for notifications. */
function questListComplete(state: AppState) {
  const ctx = buildQuestContext(state);
  return QUESTS.filter((q) => q.compute(ctx) >= q.target);
}

/* ------------------------------------------------------------------ */
/* Persistence                                                        */
/* ------------------------------------------------------------------ */

/**
 * Repairs state loaded from an older build without changing the storage key or
 * version: derived counters are refreshed and bill splits saved before exact
 * shares existed get them backfilled. Existing records are never dropped.
 */
function normalizeState(state: AppState): AppState {
  return {
    ...state,
    profile: {
      ...state.profile,
      // Branding migration only: older saved demos kept the previous app name in the demo email.
      email:
        state.profile.email === "alex@spendly.demo" ? "alex@brokenomore.demo" : state.profile.email,
    },
    // Currency preferences default to INR for state saved before currencies existed.
    displayCurrency:
      typeof state.displayCurrency === "string" && /^[A-Z]{3}$/.test(state.displayCurrency)
        ? state.displayCurrency
        : BASE_CURRENCY,
    fx:
      state.fx && typeof state.fx.rates === "object" && state.fx.rates
        ? { ...state.fx, base: "INR" }
        : { status: "idle", base: "INR", rates: { INR: 1 }, fetchedAt: null, provider: null, error: null },
    
    completedMonthsUnderBudget: monthsCompletedUnderBudget(state),
    billSplits: (state.billSplits ?? []).map((split) =>
      Array.isArray(split.shares) && split.shares.length === split.participants.length
        ? split
        : { ...split, shares: splitShares(split.total, split.participants) },
    ),
  };
}

/**
 * Demo state lives in this browser only. Real accounts never read or write
 * this key, so the two modes can never share data.
 */
function loadDemoState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeState(createInitialState());
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || parsed.version !== APP_VERSION || !Array.isArray(parsed.expenses)) {
      return normalizeState(createInitialState());
    }
    return normalizeState({ ...parsed, profile: { ...parsed.profile, isDemo: true } });
  } catch {
    return createInitialState();
  }
}

/* ------------------------------------------------------------------ */
/* Context                                                           */
/* ------------------------------------------------------------------ */

interface AddExpenseInput {
  /** Canonical (INR) amount. */
  amount: number;
  category: CategoryId;
  description?: string;
  date: string;
  source?: "manual" | "receipt";
  /** Currency the amount was entered in, plus the typed value. */
  currency?: string;
  originalAmount?: number;
}

interface StoreValue {
  state: AppState;
  /** Selected display currency (may fall back to INR while rates are unavailable). */
  setCurrency: (code: string) => void;
  /** Re-fetch live rates; resolves false when the provider could not be reached. */
  refreshRates: () => Promise<boolean>;
  addExpense: (input: AddExpenseInput) => ActionResult;
  updateExpense: (expense: Expense) => ActionResult;
  deleteExpense: (id: string) => void;
  addGoal: (input: { name: string; target: number; targetDate: string; initial?: number; emoji?: string }) => ActionResult;
  deleteGoal: (id: string) => void;
  contributeGoal: (goalId: string, amount: number) => ActionResult;
  claimQuest: (questId: string) => ActionResult;
  buyBuilding: (id: string) => ActionResult;
  upgradeBuilding: (id: string) => ActionResult;
  buyDecoration: (id: string) => ActionResult;
  useStreakFreeze: () => ActionResult;
  setBudget: (budget: number) => ActionResult;
  setProfile: (name: string, email: string) => void;
  addSubscription: (input: Omit<AppState["subscriptions"][number], "id">) => void;
  toggleSubscription: (id: string) => void;
  deleteSubscription: (id: string) => void;
  addBillSplit: (input: { title: string; total: number; participants: string[] }) => ActionResult;
  deleteBillSplit: (id: string) => void;
  toggleChallenge: (id: string) => void;
  readNotifications: () => void;
  clearLevelUp: () => void;
  completeOnboarding: () => void;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function SpendlyProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const [state, dispatch] = useReducer(reducer, undefined, loadDemoState);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [hydrated, setHydrated] = useState(auth.status === "anon");
  const timeout = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);

  /*
   * Load the state for the current mode. An account reads its own row from the
   * server (the cookie decides which row); the demo reads only local data.
   */
  useEffect(() => {
    if (auth.status === "loading") return undefined;
    let cancelled = false;

    if (auth.status === "demo") {
      dispatch({ type: "IMPORT_STATE", state: loadDemoState() });
      setHydrated(true);
      return undefined;
    }

    if (auth.status === "account" && auth.user) {
      const user = auth.user;
      setHydrated(false);
      stateApi
        .load<AppState>()
        .then((remote) => {
          if (cancelled) return;
          const next = remote ?? createNewUserState(user.name, user.email);
          dispatch({
            type: "IMPORT_STATE",
            state: normalizeState({ ...next, profile: { ...next.profile, isDemo: false } }),
          });
          setHydrated(true);
        })
        .catch(() => {
          // Do not fall back to demo data for a real account: start clean and
          // let the save effect retry once the server is reachable.
          if (cancelled) return;
          dispatch({
            type: "IMPORT_STATE",
            state: normalizeState(createNewUserState(user.name, user.email)),
          });
          setHydrated(true);
          setSaveState("error");
        });
      return () => {
        cancelled = true;
      };
    }

    setHydrated(true);
    return undefined;
  }, [auth.status, auth.user?.id]);

  /* Exchange rates: hydrate the cache immediately, then refresh if it is stale. */
  useEffect(() => {
    const cached = readFxCache();
    if (cached) dispatch({ type: "FX_SUCCESS", snapshot: cached });
    if (!isCacheStale(cached)) return undefined;

    const controller = new AbortController();
    let cancelled = false;
    dispatch({ type: "FX_LOADING" });
    fetchFxRates(controller.signal)
      .then((snapshot) => {
        if (cancelled) return;
        writeFxCache(snapshot);
        dispatch({ type: "FX_SUCCESS", snapshot });
      })
      .catch(() => {
        if (cancelled) return;
        dispatch({
          type: "FX_ERROR",
          message: cached
            ? "Live exchange rates are unavailable. Showing cached rates."
            : "Live exchange rates are unavailable. Amounts are shown in INR.",
        });
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const refreshRates = useCallback(async () => {
    dispatch({ type: "FX_LOADING" });
    try {
      const snapshot = await fetchFxRates();
      writeFxCache(snapshot);
      dispatch({ type: "FX_SUCCESS", snapshot });
      return true;
    } catch {
      dispatch({
        type: "FX_ERROR",
        message: readFxCache()
          ? "Live exchange rates could not be refreshed — using cached rates."
          : "Live exchange rates are unavailable. Amounts are shown in INR.",
      });
      return false;
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return undefined;

    const flashSaved = () => {
      setSaveState("saved");
      if (timeout.current) window.clearTimeout(timeout.current);
      timeout.current = window.setTimeout(() => setSaveState("idle"), 1500);
    };

    if (auth.status === "demo") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        flashSaved();
      } catch {
        setSaveState("error");
      }
    } else if (auth.status === "account") {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        stateApi.save(state).then(flashSaved).catch(() => setSaveState("error"));
      }, 700);
    }

    return () => {
      if (timeout.current) window.clearTimeout(timeout.current);
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state, hydrated, auth.status]);

  const addExpense = useCallback((input: AddExpenseInput): ActionResult => {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, message: "Enter an amount greater than zero." };
    }
    if (input.amount > 10000000) {
      return { ok: false, message: `That amount looks too large. Max ${formatINR(10000000)}.` };
    }
    if (!input.date) return { ok: false, message: "Pick a date for this expense." };
    const description =
      input.description?.trim() || `${CATEGORY_MAP[input.category].label} expense`;
    dispatch({
      type: "ADD_EXPENSE",
      expense: {
        amount: Math.round(input.amount * 100) / 100,
        category: input.category,
        description,
        date: input.date,
        source: input.source ?? "manual",
        ...(input.currency ? { currency: input.currency } : {}),
        ...(typeof input.originalAmount === "number"
          ? { originalAmount: Math.round(input.originalAmount * 100) / 100 }
          : {}),
      },
    });
    return { ok: true };
  }, []);

  const updateExpense = useCallback(
    (expense: Expense): ActionResult => {
      if (!Number.isFinite(expense.amount) || expense.amount <= 0) {
        return { ok: false, message: "Enter an amount greater than zero." };
      }
      if (!expense.description.trim()) {
        return { ok: false, message: "Add a short description." };
      }
      dispatch({ type: "UPDATE_EXPENSE", expense });
      return { ok: true };
    },
    [],
  );

  const addGoal = useCallback(
    (input: { name: string; target: number; targetDate: string; initial?: number; emoji?: string }): ActionResult => {
      const name = input.name.trim();
      if (!name) return { ok: false, message: "Give your goal a name." };
      if (!Number.isFinite(input.target) || input.target <= 0) {
        return { ok: false, message: "Set a target amount greater than zero." };
      }
      if (!input.targetDate) return { ok: false, message: "Choose a target date." };
      const target = Math.round(input.target);
      const requestedInitial = Number.isFinite(input.initial ?? 0) ? (input.initial ?? 0) : 0;
      // Clamp before rounding, then let the single CONTRIBUTE_GOAL below apply it.
      const initial = Math.max(0, Math.min(Math.round(requestedInitial), target));
      const goal: SavingsGoal = {
        id: uid("goal"),
        name,
        target,
        // Starts empty: the initial amount is applied exactly once by CONTRIBUTE_GOAL.
        saved: 0,
        targetDate: input.targetDate,
        createdAt: todayISO(),
        emoji: input.emoji ?? "🎯",
      };
      dispatch({ type: "ADD_GOAL", goal });
      if (initial > 0) {
        dispatch({ type: "CONTRIBUTE_GOAL", goalId: goal.id, amount: initial });
      }
      return { ok: true };
    },
    [],
  );

  const value = useMemo<StoreValue>(
    () => ({
      state,
      setCurrency: (currency: string) => dispatch({ type: "SET_CURRENCY", currency }),
      refreshRates,
      addExpense,
      updateExpense,
      deleteExpense: (id) => dispatch({ type: "DELETE_EXPENSE", id }),
      addGoal,
      deleteGoal: (id) => dispatch({ type: "DELETE_GOAL", id }),
      contributeGoal: (goalId, amount) => {
        if (!Number.isFinite(amount) || amount <= 0) {
          return { ok: false, message: "Enter an amount greater than zero." };
        }
        dispatch({ type: "CONTRIBUTE_GOAL", goalId, amount });
        return { ok: true };
      },
      claimQuest: (questId) => {
        const def = QUESTS.find((q) => q.id === questId);
        if (!def) return { ok: false, message: "Quest not found." };
        const ctx = buildQuestContext(state);
        const period = questPeriod(def.cadence);
        if (state.claimedQuests.some((c) => c.questId === questId && c.period === period)) {
          return { ok: false, message: "This quest reward was already claimed." };
        }
        if (def.compute(ctx) < def.target) {
          return { ok: false, message: "Finish the quest before claiming its reward." };
        }
        dispatch({ type: "CLAIM_QUEST", questId });
        return { ok: true };
      },
      buyBuilding: (id) => {
        const def = BUILDING_MAP[id];
        if (!def) return { ok: false, message: "Building not found." };
        if ((state.buildings[id] ?? 0) > 0) return { ok: false, message: "You already own this building." };
        if (getLevelInfo(state.profile.xp).level < def.requiredLevel) {
          return { ok: false, message: `Reach level ${def.requiredLevel} to unlock this building.` };
        }
        if (state.profile.coins < def.cost) {
          return { ok: false, message: `You need ${def.cost - state.profile.coins} more coins.` };
        }
        dispatch({ type: "BUY_BUILDING", id });
        return { ok: true };
      },
      upgradeBuilding: (id) => {
        const def = BUILDING_MAP[id];
        const current = state.buildings[id] ?? 0;
        if (!def || current <= 0) return { ok: false, message: "Unlock this building first." };
        if (current >= def.maxLevel) return { ok: false, message: "This building is fully upgraded." };
        const cost = upgradeCost(def, current);
        if (state.profile.coins < cost) {
          return { ok: false, message: `You need ${cost - state.profile.coins} more coins.` };
        }
        dispatch({ type: "UPGRADE_BUILDING", id });
        return { ok: true };
      },
      buyDecoration: (id) => {
        const def = DECORATION_MAP[id];
        if (!def) return { ok: false, message: "Decoration not found." };
        if (state.profile.coins < def.cost) {
          return { ok: false, message: `You need ${def.cost - state.profile.coins} more coins.` };
        }
        dispatch({ type: "BUY_DECORATION", id });
        return { ok: true };
      },
      useStreakFreeze: () => {
        if (state.streak.freezes <= 0) return { ok: false, message: "You don't own a streak freeze." };
        const gap = diffDays(todayISO(), state.streak.lastDate);
        if (gap !== 2) {
          return { ok: false, message: "A freeze can only protect a single missed day." };
        }
        dispatch({ type: "USE_STREAK_FREEZE" });
        return { ok: true };
      },
      setBudget: (budget) => {
        if (!Number.isFinite(budget) || budget < 1000) {
          return { ok: false, message: `Monthly budget must be at least ${formatINR(1000)}.` };
        }
        dispatch({ type: "SET_BUDGET", budget });
        return { ok: true };
      },
      setProfile: (name, email) => {
        dispatch({ type: "SET_PROFILE", name, email });
        if (auth.status === "account") {
          authApi
            .updateProfile(name.trim(), email.trim())
            .then(() => auth.refresh())
            .catch(() => {
              /* the local edit stays; the server keeps the old value */
            });
        }
      },
      addSubscription: (input) => {
        dispatch({
          type: "ADD_SUBSCRIPTION",
          subscription: { ...input, id: uid("sub") },
        });
      },
      toggleSubscription: (id) => dispatch({ type: "TOGGLE_SUBSCRIPTION", id }),
      deleteSubscription: (id) => dispatch({ type: "DELETE_SUBSCRIPTION", id }),
      addBillSplit: ({ title, total, participants }) => {
        const clean = participants.map((p) => p.trim()).filter(Boolean);
        if (!title.trim()) return { ok: false, message: "Add a name for the bill." };
        if (!Number.isFinite(total) || total <= 0) return { ok: false, message: "Enter a bill total." };
        if (clean.length < 2) return { ok: false, message: "Add at least two participants." };
        const roundedTotal = Math.round(total * 100) / 100;
        dispatch({
          type: "ADD_BILL_SPLIT",
          split: {
            id: uid("split"),
            title: title.trim(),
            total: roundedTotal,
            participants: clean,
            perPerson: Math.round((roundedTotal / clean.length) * 100) / 100,
            // Exact shares: they always sum to the saved total.
            shares: splitShares(roundedTotal, clean),
            createdAt: todayISO(),
          },
        });
        return { ok: true };
      },
      deleteBillSplit: (id) => dispatch({ type: "DELETE_BILL_SPLIT", id }),
      toggleChallenge: (id) => dispatch({ type: "TOGGLE_CHALLENGE", id }),
      readNotifications: () => dispatch({ type: "READ_NOTIFICATIONS" }),
      clearLevelUp: () => dispatch({ type: "CLEAR_LEVEL_UP" }),
      completeOnboarding: () => dispatch({ type: "COMPLETE_ONBOARDING" }),
      resetDemo: () => {
        if (auth.status === "account" && auth.user) {
          dispatch({
            type: "IMPORT_STATE",
            state: normalizeState(createNewUserState(auth.user.name, auth.user.email)),
          });
          return;
        }
        dispatch({ type: "RESET_DEMO" });
      },
    }),
    [state, addExpense, updateExpense, addGoal, refreshRates, auth],
  );

  // Keep the formatting layer in sync before any child renders.
  const displayCode = effectiveCurrency(state.displayCurrency, state.fx);
  setActiveCurrency(displayCode, rateFor(displayCode, state.fx));

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base">
        <img
          src="/logo-mark.png"
          alt="BrokeNoMore"
          width={256}
          height={256}
          className="h-10 w-10 animate-pulse object-contain"
        />
      </div>
    );
  }

  return (
    <StoreContext.Provider value={value}>
      <span className="hidden" data-save-state={saveState} aria-hidden="true" />
      {children}
    </StoreContext.Provider>
  );
}

export function useSpendly() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useSpendly must be used inside SpendlyProvider");
  return ctx;
}
