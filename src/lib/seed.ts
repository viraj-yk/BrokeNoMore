import type { AppNotification, AppState, CategoryId, Expense, RewardTx } from "./types";
import { DEMO_TOTAL_XP, QUESTS } from "./config";
import { addDays, mulberry32, startOfWeekISO, toISO, todayISO } from "./utils";

export const STORAGE_KEY = "spendly.state.v1";
export const APP_VERSION = 1;

/**
 * A clean starting point for a real account: same app, no demo history.
 * The user picks a budget in onboarding; nothing else is pre-filled.
 */
export function createNewUserState(name: string, email: string): AppState {
  const base = createInitialState();
  const today = todayISO();
  return {
    ...base,
    profile: {
      name,
      email,
      xp: 0,
      coins: 100,
      joinedAt: today,
      isDemo: false,
    },
    expenses: [],
    goals: [],
    contributions: [],
    claimedQuests: [],
    buildings: { "starter-home": 1 },
    decorations: [],
    streak: { count: 0, best: 0, lastDate: "", freezes: 0, freezesUsed: 0, history: [] },
    ledger: [
      {
        id: `welcome_${today}`,
        kind: "coins",
        amount: 100,
        reason: "Welcome to BrokeNoMore",
        at: new Date().toISOString(),
      },
    ],
    notifications: [
      {
        id: "welcome",
        title: "Your account is ready",
        body: "Set a monthly budget, then log your first expense to start your city.",
        kind: "system",
        at: new Date().toISOString(),
        read: false,
      },
    ],
    subscriptions: [],
    billSplits: [],
    joinedChallenges: [],
    completedMonthsUnderBudget: 0,
    onboarded: false,
    pendingLevelUp: null,
  };
}

const DESCRIPTIONS: Record<CategoryId, string[]> = {
  food: ["Groceries", "Lunch", "Coffee run", "Dinner out", "Weekend brunch", "Street food"],
  transport: ["Metro ride", "Auto fare", "Fuel", "Cab to office", "Bus pass"],
  shopping: ["Clothing", "Home essentials", "Electronics", "Gift", "Shoes"],
  entertainment: ["Movie tickets", "Streaming", "Concert", "Gaming pass", "Board game"],
  bills: ["Electricity", "Internet", "Phone plan", "Utility split", "Water bill"],
  education: ["Online course", "Books", "Workshop", "Course material"],
  health: ["Pharmacy", "Gym pass", "Doctor visit", "Supplements"],
  other: ["ATM fee", "Misc top-up", "Donation", "Repair"],
};

function dateInMonth(year: number, monthIndex: number, day: number) {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  return toISO(new Date(year, monthIndex, Math.min(Math.max(1, day), last)));
}

function atTime(dateISO: string, hour: number, minute: number) {
  return `${dateISO}T${`${hour}`.padStart(2, "0")}:${`${minute}`.padStart(2, "0")}:00.000Z`;
}

export function createInitialState(): AppState {
  const now = new Date();
  const today = todayISO();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const todayDay = now.getDate();

  const offsetDate = (offset: number) =>
    dateInMonth(year, monthIndex, Math.max(1, todayDay - offset));

  type SeedExpense = [number, number, CategoryId, string];
  // [dayOffset, amount, category, description] — current month example set (₹12,450 total)
  const currentSeed: SeedExpense[] = [
    [0, 250, "food", "Lunch"],
    [0, 660, "shopping", "New sneakers"],
    [1, 120, "transport", "Metro ride"],
    [1, 380, "food", "Groceries"],
    [1, 250, "entertainment", "Gaming pass"],
    [1, 300, "health", "Gym day pass"],
    [2, 650, "food", "Weekend brunch"],
    [2, 1200, "shopping", "Winter jacket"],
    [2, 220, "transport", "Fuel"],
    [2, 480, "entertainment", "Concert tickets"],
    [2, 143, "other", "Misc top-up"],
    [3, 60, "transport", "Cab to office"],
    [3, 350, "entertainment", "Movie night"],
    [3, 150, "food", "Groceries"],
    [3, 899, "bills", "Internet"],
    [4, 260, "food", "Dinner out"],
    [4, 890, "shopping", "Desk lamp"],
    [4, 800, "education", "Online course"],
    [5, 420, "food", "Coffee & sandwich"],
    [5, 299, "education", "Course material"],
    [5, 450, "health", "Pharmacy"],
    [5, 150, "transport", "Auto ride"],
    [6, 180, "food", "Lunch with team"],
    [6, 199, "entertainment", "Spotify"],
    [6, 100, "other", "ATM fee"],
    [6, 1500, "bills", "Utility split"],
    [7, 260, "bills", "Electricity"],
    [7, 320, "food", "Groceries"],
    [7, 450, "shopping", "Gift wrap & card"],
    [7, 60, "transport", "Metro top-up"],
  ];

  const expenses: Expense[] = currentSeed.map(([offset, amount, category, description], i) => {
    const date = offsetDate(offset);
    return {
      id: `seed_cur_${i}`,
      amount,
      category,
      description,
      date,
      createdAt: atTime(date, 9 + (i % 11), (i * 7) % 60),
      source: "manual",
    };
  });

  // Historical months for meaningful analytics.
  const random = mulberry32(20261208);
  const weights: [CategoryId, number, number][] = [
    ["food", 0.24, 2600],
    ["bills", 0.19, 2200],
    ["shopping", 0.17, 2400],
    ["transport", 0.1, 900],
    ["entertainment", 0.1, 1200],
    ["education", 0.07, 900],
    ["health", 0.06, 800],
    ["other", 0.07, 700],
  ];
  for (let back = 1; back <= 5; back++) {
    const target = 15800 + Math.round(random() * 6200) + (back % 2 === 0 ? 1400 : 0);
    const monthDate = new Date(year, monthIndex - back, 1);
    const mYear = monthDate.getFullYear();
    const mIndex = monthDate.getMonth();
    const daysInMonth = new Date(mYear, mIndex + 1, 0).getDate();
    let count = 0;
    weights.forEach(([category, weight, cap]) => {
      const countForCat = 2 + Math.floor(random() * 4);
      for (let i = 0; i < countForCat; i++) {
        const base = (target * weight) / countForCat;
        const amount = Math.max(
          40,
          Math.round(Math.min(cap, base * (0.55 + random() * 0.95)) / 10) * 10,
        );
        const day = 1 + Math.floor(random() * daysInMonth);
        const date = dateInMonth(mYear, mIndex, day);
        const desc = DESCRIPTIONS[category][Math.floor(random() * DESCRIPTIONS[category].length)];
        expenses.push({
          id: `seed_${back}_${category}_${i}`,
          amount,
          category,
          description: desc,
          date,
          createdAt: atTime(date, 8 + Math.floor(random() * 13), Math.floor(random() * 60)),
          source: "manual",
        });
        count++;
      }
    });
    // Nudge the month a little so month-over-month has texture.
    void count;
  }

  expenses.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const ledger: RewardTx[] = [
    ["coins", 250, "Welcome bonus", 46],
    ["coins", 10, "First expense logged", 40],
    ["coins", 25, "First savings goal created", 34],
    ["coins", 100, "7-day tracking streak", 22],
    ["coins", 100, "Weekly budget target reached", 15],
    ["coins", 50, "Weekly challenge completed", 9],
    ["coins", 50, "Quest reward: Review weekly spending", 7],
    ["coins", 150, "Savings milestone: ₹1,000", 4],
    ["coins", 40, "Reached level 3", 3],
    ["coins", 75, "Weekly challenge: Budget consistency", 1],
  ].map(([kind, amount, reason, daysAgo], i) => {
    const d = addDays(today, -(daysAgo as number));
    return {
      id: `seed_reward_${i}`,
      kind: kind as "coins",
      amount: amount as number,
      reason: reason as string,
      at: atTime(d, 17, (i * 11) % 60),
    };
  });

  const lastWeek = startOfWeekISO(new Date(addDays(today, -7)));
  const twoWeeksAgo = addDays(lastWeek, -7);

  const questClaim = (id: string, period: string, daysAgo: number) => {
    const def = QUESTS.find((q) => q.id === id)!;
    return {
      questId: id,
      period,
      at: atTime(addDays(today, -daysAgo), 20, 15),
      xp: def.xp,
      coins: def.coins,
    };
  };

  const notifications: AppNotification[] = [
    {
      id: "n1",
      title: "Level 4 unlocked",
      body: "Your city grew with you. New building tiers are now visible.",
      kind: "reward",
      at: atTime(addDays(today, -1), 18, 42),
      read: false,
    },
    {
      id: "n2",
      title: "2 quests ready to claim",
      body: "Finish today's tracking quests and collect your XP + coins.",
      kind: "quest",
      at: atTime(today, 9, 5),
      read: false,
    },
    {
      id: "n3",
      title: "5-day streak alive",
      body: "Log one expense today to keep the streak — you have 1 freeze in reserve.",
      kind: "streak",
      at: atTime(today, 8, 30),
      read: false,
    },
    {
      id: "n4",
      title: "Netflix renews in 4 days",
      body: "Your Netflix subscription is due. Review it in Money Tools.",
      kind: "system",
      at: atTime(addDays(today, -2), 12, 10),
      read: true,
    },
  ];

  return {
    version: APP_VERSION,
    profile: {
      name: "Alex Morgan",
      email: "alex@brokenomore.demo",
      xp: DEMO_TOTAL_XP,
      coins: 850,
      joinedAt: addDays(today, -120),
      isDemo: true,
    },
    monthlyBudget: 20000,
    displayCurrency: "INR",
    fx: {
      status: "idle",
      base: "INR",
      rates: { INR: 1 },
      fetchedAt: null,
      provider: null,
      error: null,
    },
    expenses,
    goals: [
      {
        id: "goal-headphones",
        name: "Noise-cancelling headphones",
        target: 2000,
        saved: 1250,
        targetDate: addDays(today, 45),
        createdAt: addDays(today, -34),
        emoji: "🎧",
      },
      {
        id: "goal-trip",
        name: "Weekend trip to Coorg",
        target: 15000,
        saved: 3200,
        targetDate: addDays(today, 120),
        createdAt: addDays(today, -70),
        emoji: "🏔️",
      },
    ],
    contributions: [
      { id: "c1", goalId: "goal-headphones", amount: 500, date: addDays(today, -20) },
      { id: "c2", goalId: "goal-headphones", amount: 350, date: addDays(today, -9) },
      { id: "c3", goalId: "goal-headphones", amount: 400, date: addDays(today, -1) },
      { id: "c4", goalId: "goal-trip", amount: 1700, date: addDays(today, -60) },
      { id: "c5", goalId: "goal-trip", amount: 1500, date: addDays(today, -30) },
    ],
    claimedQuests: [
      questClaim("daily-track", addDays(today, -1), 1),
      questClaim("daily-two", addDays(today, -2), 2),
      questClaim("weekly-track", lastWeek, 3),
      questClaim("weekly-save", twoWeeksAgo, 7),
    ],
    buildings: {
      "starter-home": 2,
      "green-park": 1,
      "coffee-shop": 1,
      library: 1,
      "shopping-center": 1,
    },
    decorations: ["tree", "tree", "lamp", "bench", "fountain"],
    streak: {
      count: 5,
      best: 12,
      lastDate: today,
      freezes: 1,
      freezesUsed: 2,
      history: [0, 1, 2, 3, 4].map((d) => addDays(today, -d)),
    },
    ledger,
    notifications,
    subscriptions: [
      {
        id: "sub-netflix",
        name: "Netflix",
        amount: 649,
        billingDate: dateInMonth(year, monthIndex, Math.max(todayDay, 12)),
        frequency: "monthly",
        reminder: true,
      },
      {
        id: "sub-spotify",
        name: "Spotify Duo",
        amount: 199,
        billingDate: dateInMonth(year, monthIndex, Math.max(todayDay, 15)),
        frequency: "monthly",
        reminder: true,
      },
      {
        id: "sub-icloud",
        name: "iCloud+ 200GB",
        amount: 75,
        billingDate: dateInMonth(year, monthIndex, Math.max(todayDay, 21)),
        frequency: "monthly",
        reminder: false,
      },
      {
        id: "sub-gym",
        name: "Cult.fit Annual",
        amount: 3499,
        billingDate: addDays(today, 52),
        frequency: "yearly",
        reminder: true,
      },
    ],
    billSplits: [
      {
        id: "split-demo",
        title: "Sunday dinner at Social",
        total: 1840,
        participants: ["Alex", "Priya", "Rohan", "Meera"],
        perPerson: 460,
        shares: [
          { name: "Alex", amount: 460 },
          { name: "Priya", amount: 460 },
          { name: "Rohan", amount: 460 },
          { name: "Meera", amount: 460 },
        ],
        createdAt: addDays(today, -3),
      },
    ],
    joinedChallenges: [],
    xpAwards: [],
    completedMonthsUnderBudget: 0,
    onboarded: false,
    pendingLevelUp: null,
  };
}
