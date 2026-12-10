export type CategoryId =
  | "food"
  | "transport"
  | "shopping"
  | "entertainment"
  | "bills"
  | "education"
  | "health"
  | "other";

export interface Expense {
  id: string;
  /** Always stored in the app's canonical base currency (INR). */
  amount: number;
  category: CategoryId;
  description: string;
  date: string; // yyyy-mm-dd
  createdAt: string;
  source?: "manual" | "receipt";
  /** Currency the user typed the amount in, kept for traceability. */
  currency?: string;
  /** The amount exactly as the user entered it, in `currency`. */
  originalAmount?: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  targetDate: string;
  createdAt: string;
  emoji: string;
}

export interface SavingsContribution {
  id: string;
  goalId: string;
  amount: number;
  date: string;
}

export type RewardKind = "xp" | "coins";

export interface RewardTx {
  id: string;
  kind: RewardKind;
  amount: number;
  reason: string;
  at: string; // ISO date-time
}

export interface QuestClaim {
  questId: string;
  period: string;
  at: string;
  xp: number;
  coins: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  description: string;
  kind: "home" | "park" | "cafe" | "shop" | "civic" | "tech";
  cost: number;
  requiredLevel: number;
  maxLevel: number;
  position: [number, number];
  footprint: [number, number];
  height: number;
  accent: string;
}

export interface StreakState {
  count: number;
  best: number;
  lastDate: string;
  freezes: number;
  freezesUsed: number;
  history: string[]; // ISO dates with logged expenses
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  billingDate: string; // yyyy-mm-dd
  frequency: "monthly" | "yearly" | "weekly";
  reminder: boolean;
}

export interface BillShare {
  name: string;
  amount: number;
}

export interface BillSplit {
  id: string;
  title: string;
  total: number;
  participants: string[];
  /** Rounded average, kept for older saved splits. Prefer `shares`. */
  perPerson: number;
  /** Exact per-person amounts; always sums to `total`. */
  shares?: BillShare[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  kind: "reward" | "quest" | "city" | "budget" | "streak" | "system";
  at: string;
  read: boolean;
}

export interface FriendChallenge {
  id: string;
  name: string;
  description: string;
  endsInDays: number;
  participants: { name: string; savedPct: number; avatarHue: number }[];
}

export interface Profile {
  name: string;
  email: string;
  xp: number;
  coins: number;
  joinedAt: string;
  isDemo: boolean;
}

export type FxStatus = "idle" | "loading" | "ready" | "stale" | "error";

export interface FxState {
  status: FxStatus;
  base: "INR";
  /** Units of each currency per 1 INR. Always includes INR: 1. */
  rates: Record<string, number>;
  fetchedAt: number | null;
  provider: string | null;
  error: string | null;
}

export interface AppState {
  version: number;
  profile: Profile;
  /** Canonical base currency amount (INR). */
  monthlyBudget: number;
  /** Preferred display currency; amounts are converted at render time only. */
  displayCurrency: string;
  fx: FxState;
  expenses: Expense[];
  goals: SavingsGoal[];
  contributions: SavingsContribution[];
  claimedQuests: QuestClaim[];
  buildings: Record<string, number>; // buildingId -> level (0/undefined = locked)
  decorations: string[];
  streak: StreakState;
  ledger: RewardTx[];
  notifications: AppNotification[];
  subscriptions: Subscription[];
  billSplits: BillSplit[];
  joinedChallenges: string[];
  xpAwards: string[];
  completedMonthsUnderBudget: number;
  onboarded: boolean;
  pendingLevelUp: number | null;
}

export interface LevelInfo {
  level: number;
  min: number;
  next: number;
  current: number;
  needed: number;
  pct: number;
}
