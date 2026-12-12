import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartPie,
  Coins,
  Flame,
  Plus,
  ReceiptText,
  ScanLine,
  Snowflake,
  Sparkles,
  Target,
  TrendingDown,
  Trophy,
  Zap,
} from "lucide-react";
import { useSpendly } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { getLevelInfo } from "@/lib/config";
import {
  budgetSummary,
  coachInsights,
  levelInfo,
  questList,
  recentExpenses,
  streakWeek,
} from "@/lib/selectors";
import { useAppModals } from "@/components/AppModals";
import { CityExplorer } from "@/components/city/CityExplorer";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Progress } from "@/components/ui/Progress";
import { Pill, Tooltip } from "@/components/ui/Extras";
import { CategoryIcon } from "@/components/icons";
import { CategoryDonut } from "@/components/charts/CategoryDonut";
import { CATEGORY_MAP } from "@/lib/config";
import { categoryTotals } from "@/lib/selectors";
import { cn, diffDays, formatINR, relativeDay, todayISO } from "@/lib/utils";
import { localizeMoneyText } from "@/lib/currency";
import { useToast } from "@/components/ui/Toast";

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const } },
};

export default function Dashboard() {
  const { state, useStreakFreeze } = useSpendly();
  const { demo } = useAuth();
  const { openAddExpense, openScan, openCoach } = useAppModals();
  const toast = useToast();
  const budget = budgetSummary(state);
  const info = levelInfo(state);
  const week = streakWeek(state);
  const recent = recentExpenses(state, 5);
  const quests = questList(state);
  const insight = coachInsights(state)[0];
  const coinRewards = state.ledger.filter((l) => l.kind === "coins").slice(0, 2);
  const gap = diffDays(todayISO(), state.streak.lastDate);
  const todaysQuests = quests.filter((q) => q.def.cadence === "daily");
  const completedQuests = todaysQuests.filter((q) => q.complete).length;
  const monthExpenses = state.expenses.filter((e) => e.date.slice(0, 7) === todayISO().slice(0, 7));
  const cats = categoryTotals(monthExpenses);
  const getLevel = getLevelInfo(state.profile.xp);

  const remainingTone = budget.usedPct >= 90 ? "coral" : budget.usedPct >= 72 ? "gold" : "primary";
  const dailyRoom = Math.max(0, monthlyPerDay(budget.remaining));

  const handleFreeze = () => {
    const result = useStreakFreeze();
    toast(
      result.ok
        ? { title: "Freeze applied", description: "One missed day is protected. Log today to keep the streak.", variant: "reward" }
        : { title: "No freeze used", description: result.message, variant: "error" },
    );
  };

  return (
    <div className="space-y-5">
      {/* Welcome */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <Pill tone="muted">{demo ? "Demo account · illustrative data" : "Private account · your data"}</Pill>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[30px]">
            Welcome back, {state.profile.name.split(" ")[0]}!
          </h1>
          <p className="mt-1 text-sm text-muted">Your city is growing. Keep making smart money moves.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => openAddExpense()} icon={<Plus className="h-4 w-4" />}>
            Add expense
          </Button>
          <Button variant="secondary" onClick={openScan} icon={<ScanLine className="h-4 w-4" />}>
            Scan receipt
          </Button>
        </div>
      </div>

      {/* City centrepiece */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="surface overflow-hidden p-4 sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-ink">Your city</h2>
              <Pill tone="primary" icon={<Sparkles className="h-3 w-3" />}>Live · 3D</Pill>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Level {getLevel.level} · {Object.values(state.buildings).filter((l) => l > 0).length} buildings ·
              click any building to inspect it
            </p>
          </div>
          <Link to="/app/city">
            <Button variant="secondary" size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>
              Open city builder
            </Button>
          </Link>
        </div>
        <CityExplorer height="h-[320px] sm:h-[400px] xl:h-[430px]" />
      </motion.section>

      {/* Stat cards */}
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Budget */}
        <motion.div variants={item} className="surface p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="eyebrow">Remaining budget</p>
              <p className={cn("num mt-1.5 text-2xl", budget.remaining < 0 ? "text-coral" : "text-ink")}>
                {formatINR(budget.remaining)}
              </p>
            </div>
            <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg border", budget.usedPct >= 90 ? "border-coral/30 bg-coral/10 text-coral" : "border-primary/25 bg-primary/10 text-primary")}>
              <ReceiptText className="h-4 w-4" />
            </span>
          </div>
          <Progress value={budget.spent} max={budget.budget} tone={remainingTone} size="sm" className="mt-3" ariaLabel="Budget used" />
          <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
            <span>{formatINR(budget.spent)} of {formatINR(budget.budget)}</span>
            <span className={cn("font-bold", budget.usedPct >= 90 ? "text-coral" : "text-ink")}>{Math.round(budget.usedPct)}% used</span>
          </div>
          <p className="mt-2.5 border-t border-line/50 pt-2 text-[10px] text-muted">
            About <span className="font-semibold text-ink">{formatINR(dailyRoom)}</span>/day for the rest of the month
          </p>
        </motion.div>

        {/* XP */}
        <motion.div variants={item} className="surface p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="eyebrow">Level progress</p>
              <p className="num mt-1.5 text-2xl text-ink">Level {info.level}</p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <Progress value={info.current} max={info.needed} size="sm" className="mt-3" ariaLabel="XP progress" />
          <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
            <span>{info.current} / {info.needed} XP</span>
            <span className="font-bold text-primary">{Math.round(info.pct)}%</span>
          </div>
          <p className="mt-2.5 border-t border-line/50 pt-2 text-[10px] text-muted">
            {info.needed - info.current} XP to level {info.level + 1}
          </p>
        </motion.div>

        {/* Streak */}
        <motion.div variants={item} className="surface p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="eyebrow">Daily streak</p>
              <p className="num mt-1.5 flex items-baseline gap-1.5 text-2xl text-ink">
                {state.streak.count}
                <span className="text-xs font-semibold text-muted">days</span>
                <Flame className="h-4 w-4 text-coral" />
              </p>
            </div>
            <Tooltip label="A streak freeze automatically protects one missed day.">
              <Pill tone={state.streak.freezes > 0 ? "blue" : "muted"} icon={<Snowflake className="h-3 w-3" />}>
                {state.streak.freezes} freeze
              </Pill>
            </Tooltip>
          </div>
          <div className="mt-3 flex items-center justify-between gap-1">
            {week.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-md border text-[9px] font-bold",
                    d.active
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : d.isToday
                        ? "border-gold/40 bg-gold/10 text-gold"
                        : "border-line bg-white/[0.02] text-muted",
                  )}
                >
                  {d.active ? <Flame className="h-3 w-3" /> : d.label}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-line/50 pt-2 text-[10px] text-muted">
            <span>Best: {state.streak.best} days</span>
            {gap === 2 && state.streak.freezes > 0 ? (
              <button onClick={handleFreeze} className="font-bold text-gold transition hover:underline">
                Use freeze
              </button>
            ) : (
              <span className="inline-flex items-center gap-1"><Snowflake className="h-3 w-3" /> auto-protect on</span>
            )}
          </div>
        </motion.div>

        {/* Coins */}
        <motion.div variants={item} className="surface p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="eyebrow">Coins</p>
              <p className="num mt-1.5 flex items-center gap-1.5 text-2xl text-gold">
                <Coins className="h-5 w-5" />
                {state.profile.coins.toLocaleString("en-IN")}
              </p>
            </div>
            <Link to="/app/rewards" className="rounded-lg border border-line p-1.5 text-muted transition hover:border-gold/40 hover:text-gold" aria-label="Open rewards">
              <Trophy className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-3 space-y-1.5">
            {coinRewards.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate text-muted">{localizeMoneyText(r.reason)}</span>
                <span className="shrink-0 font-bold text-gold">+{r.amount}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 border-t border-line/50 pt-2 text-[10px] text-muted">
            Spend coins in <Link to="/app/city" className="font-semibold text-primary hover:underline">My City</Link>
          </p>
        </motion.div>
      </motion.div>

      {/* Lower grid */}
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card>
            <SectionHeader
              title="Recent expenses"
              subtitle="Your latest five transactions"
              icon={<ReceiptText className="h-4 w-4" />}
              action={
                <Link to="/app/expenses">
                  <Button variant="ghost" size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>View all</Button>
                </Link>
              }
            />
            {recent.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No expenses yet. Add your first one to start building.</p>
            ) : (
              <div className="divide-y divide-line/40">
                {recent.map((expense) => {
                  const cat = CATEGORY_MAP[expense.category];
                  return (
                    <motion.div
                      key={expense.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 py-2.5"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                        style={{ borderColor: `${cat.color}40`, background: cat.soft, color: cat.color }}
                      >
                        <CategoryIcon category={expense.category} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{expense.description}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted">
                          <span style={{ color: cat.color }}>{cat.label}</span>
                          <span className="text-line">•</span>
                          {relativeDay(expense.date)}
                        </p>
                      </div>
                      <p className="shrink-0 text-[13px] font-bold tabular-nums text-ink">{formatINR(expense.amount)}</p>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Mini analytics */}
          <Card>
            <SectionHeader
              title="This month at a glance"
              subtitle={`${monthExpenses.length} transactions so far`}
              icon={<ChartPie className="h-4 w-4" />}
              action={
                <Link to="/app/analytics">
                  <Button variant="ghost" size="sm" icon={<ArrowUpRight className="h-3.5 w-3.5" />}>Analytics</Button>
                </Link>
              }
            />
            <div className="grid items-center gap-2 sm:grid-cols-[1fr_1.1fr]">
              <CategoryDonut data={cats} total={budget.spent} height={190} />
              <div className="space-y-1.5">
                {cats.slice(0, 4).map((c) => (
                  <div key={c.id} className="flex items-center gap-2 text-[11px]">
                    <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
                    <span className="flex-1 text-muted">{c.label}</span>
                    <span className="font-semibold tabular-nums text-ink">{formatINR(c.value)}</span>
                    <span className="w-8 text-right text-muted">{Math.round(c.percentage)}%</span>
                  </div>
                ))}
                {cats.length === 0 ? <p className="text-xs text-muted">Add expenses to see the breakdown.</p> : null}
                <div className="mt-2 flex items-center justify-between rounded-lg border border-line/60 bg-base/40 px-2.5 py-1.5 text-[10px]">
                  <span className="inline-flex items-center gap-1 text-muted"><TrendingDown className="h-3 w-3 text-primary" /> Daily average</span>
                  <span className="font-bold text-ink">{formatINR(budget.dailyAverage)}</span>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <SectionHeader title="Quick actions" subtitle="The four things you'll do most" icon={<Sparkles className="h-4 w-4" />} />
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Add expense", icon: Plus, onClick: () => openAddExpense(), tone: "text-primary bg-primary/10 border-primary/25" },
                { label: "Scan receipt", icon: ScanLine, onClick: openScan, tone: "text-gold bg-gold/10 border-gold/25" },
                { label: "View analytics", icon: ChartPie, to: "/app/analytics", tone: "text-[#93C5FD] bg-[#60A5FA]/10 border-[#60A5FA]/25" },
                { label: "Explore quests", icon: Target, to: "/app/quests", tone: "text-[#C4B5FD] bg-[#A78BFA]/10 border-[#A78BFA]/25" },
              ].map((action) =>
                action.to ? (
                  <Link
                    key={action.label}
                    to={action.to}
                    className="group flex flex-col gap-2 rounded-xl border border-line/70 bg-base/30 p-3 transition hover:border-primary/30 hover:bg-white/[0.03]"
                  >
                    <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg border", action.tone)}>
                      <action.icon className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-ink">{action.label}</span>
                  </Link>
                ) : (
                  <button
                    key={action.label}
                    onClick={action.onClick}
                    className="group flex flex-col gap-2 rounded-xl border border-line/70 bg-base/30 p-3 text-left transition hover:border-primary/30 hover:bg-white/[0.03]"
                  >
                    <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg border", action.tone)}>
                      <action.icon className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold text-ink">{action.label}</span>
                  </button>
                ),
              )}
            </div>
          </Card>

          <Card className="relative overflow-hidden">
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
            <SectionHeader
              title="Money coach"
              subtitle={`${completedQuests}/${todaysQuests.length} daily quests done today`}
              icon={<Sparkles className="h-4 w-4" />}
              action={<Pill tone="primary">AI coach</Pill>}
            />
            <div className="rounded-xl border border-primary/20 bg-primary/[0.05] p-3">
              <p className="text-xs font-bold leading-snug text-ink">{insight?.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{insight?.detail}</p>
            </div>
            <div className="mt-3 space-y-1.5">
              {todaysQuests.slice(0, 3).map((q) => (
                <div key={q.def.id} className="flex items-center gap-2 text-[11px]">
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full border",
                      q.complete ? "border-primary bg-primary text-base" : "border-line text-transparent",
                    )}
                  >
                    <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M2 6l3 3 5-5" />
                    </svg>
                  </span>
                  <span className={cn("flex-1 truncate", q.complete ? "text-muted line-through" : "text-ink")}>{localizeMoneyText(q.def.title)}</span>
                  <span className="font-bold text-gold">+{q.def.xp} XP</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="secondary" className="flex-1" onClick={openCoach} icon={<Sparkles className="h-3.5 w-3.5" />}>
                Open coach
              </Button>
              <Link to="/app/quests" className="flex-1">
                <Button size="sm" variant="ghost" className="w-full" icon={<ArrowRight className="h-3.5 w-3.5" />}>
                  Quests
                </Button>
              </Link>
            </div>
          </Card>

          <Card>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
                <CalendarDays className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">Savings goal</p>
                {state.goals[0] ? (
                  <>
                    <p className="truncate text-[11px] text-muted">
                      {state.goals[0].emoji} {state.goals[0].name}
                    </p>
                    <Progress value={state.goals[0].saved} max={state.goals[0].target} tone="gold" size="sm" className="mt-2" />
                    <div className="mt-1 flex justify-between text-[10px] text-muted">
                      <span>{formatINR(state.goals[0].saved)} saved</span>
                      <span>{formatINR(state.goals[0].target)} target</span>
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-[11px] text-muted">No goals yet — create one to start saving with intent.</p>
                )}
              </div>
            </div>
            <Link to="/app/quests">
              <Button size="sm" variant="ghost" className="mt-3 w-full" icon={<ArrowRight className="h-3.5 w-3.5" />}>
                Manage goals
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

function monthlyPerDay(remaining: number) {
  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  return Math.round(remaining / Math.max(1, daysLeft));
}
