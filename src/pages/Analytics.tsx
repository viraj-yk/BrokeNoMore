import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  ChartPie,
  ChartSpline,
  Landmark,
  Percent,
  ReceiptText,
} from "lucide-react";
import { CATEGORY_MAP } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import {
  budgetSummary,
  categoryTotals,
  expensesForMonth,
  monthOverMonth,
  monthlySeries,
  topCategory,
  weeklySeries,
} from "@/lib/selectors";
import type { CategoryId } from "@/lib/types";
import { cn, formatINR, monthKey, sum, todayISO, toISO } from "@/lib/utils";
import { CategoryDonut } from "@/components/charts/CategoryDonut";
import { TrendChart } from "@/components/charts/TrendChart";
import { Tabs } from "@/components/ui/Tabs";
import { Card, SectionHeader } from "@/components/ui/Card";
import { EmptyState, Pill } from "@/components/ui/Extras";
import { Progress } from "@/components/ui/Progress";
import { CategoryIcon } from "@/components/icons";

type RangeKey = "weekly" | "monthly" | "six";

export default function Analytics() {
  const { state } = useSpendly();
  const [range, setRange] = useState<RangeKey>("monthly");
  const [activeCat, setActiveCat] = useState<CategoryId | null>(null);
  const budget = budgetSummary(state);
  const monthExpenses = expensesForMonth(state);
  const cats = categoryTotals(monthExpenses);
  const top = topCategory(monthExpenses);
  const mom = monthOverMonth(state.expenses);

  const trend = useMemo(() => {
    if (range === "weekly") {
      const weeks = Array.from({ length: 8 }).map((_, i) => {
        const end = new Date();
        end.setDate(end.getDate() - i * 7);
        const start = new Date(end);
        start.setDate(start.getDate() - 6);
        // Local ISO dates: toISOString() would shift the day in IST.
        const from = toISO(start);
        const to = toISO(end);
        return {
          label: `${start.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
          total: sum(state.expenses.filter((e) => e.date >= from && e.date <= to).map((e) => e.amount)),
        };
      });
      return [...weeks].reverse();
    }
    return monthlySeries(state.expenses, 6);
  }, [range, state.expenses]);

  const rangeTotal = sum(trend.map((t) => t.total));
  const weekDays = weeklySeries(state.expenses, 7);

  if (state.expenses.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<ChartPie className="h-5 w-5" />}
          title="No analytics yet"
          description="Analytics are built from your tracked expenses. Add a few transactions and charts will fill in automatically."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Analytics</h1>
          <p className="mt-1 text-sm text-muted">
            {state.expenses.length} transactions analysed · {formatINR(budget.spent)} spent this month
          </p>
        </div>
        <Pill tone="muted" icon={<CalendarRange className="h-3 w-3" />}>
          {monthKey(todayISO())}
        </Pill>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Monthly spending", value: formatINR(budget.spent), icon: ReceiptText, note: `${monthExpenses.length} transactions` },
          { label: "Average per day", value: formatINR(Math.round(budget.dailyAverage)), icon: ChartSpline, note: `Today ${formatINR(budget.todaySpent)}` },
          { label: "Highest category", value: top?.label ?? "—", icon: ChartPie, note: top ? formatINR(top.value) : "—" },
          { label: "Budget utilization", value: `${Math.round(budget.usedPct)}%`, icon: Percent, note: `${formatINR(Math.max(0, budget.remaining))} left` },
          {
            label: "Month over month",
            value: `${mom.changePct >= 0 ? "+" : ""}${Math.round(mom.changePct)}%`,
            icon: mom.changePct >= 0 ? ArrowUpRight : ArrowDownRight,
            note: `${formatINR(mom.previous)} last month`,
            tone: mom.changePct > 0 ? "text-coral" : "text-primary",
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-start justify-between">
              <p className="eyebrow">{stat.label}</p>
              <stat.icon className={cn("h-3.5 w-3.5", stat.tone ?? "text-muted")} />
            </div>
            <p className={cn("num mt-1.5 truncate text-xl", stat.tone ?? "text-ink")}>{stat.value}</p>
            <p className="mt-0.5 text-[10px] text-muted">{stat.note}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Card>
          <SectionHeader
            title="Spending trend"
            subtitle={range === "weekly" ? "Last 8 weeks" : range === "monthly" ? "Last 6 months" : "Six-month totals"}
            icon={<ChartSpline className="h-4 w-4" />}
            action={
              <Tabs
                items={[
                  { id: "weekly", label: "Weekly" },
                  { id: "monthly", label: "Monthly" },
                  { id: "six", label: "Six months" },
                ]}
                value={range}
                onChange={(v) => setRange(v as RangeKey)}
                size="sm"
              />
            }
          />
          <TrendChart data={trend} type={range === "weekly" || range === "six" ? "bar" : "area"} height={280} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line/50 pt-2.5 text-[10px] text-muted">
            <span>
              Range total <span className="ml-1 font-bold text-ink">{formatINR(rangeTotal)}</span>
            </span>
            <span>
              Avg / {range === "weekly" ? "week" : "month"}{" "}
              <span className="ml-1 font-bold text-ink">{formatINR(Math.round(rangeTotal / Math.max(1, trend.length)))}</span>
            </span>
          </div>
        </Card>

        <Card>
          <SectionHeader
            title="Spending by category"
            subtitle="This month · hover or tap a slice"
            icon={<ChartPie className="h-4 w-4" />}
          />
          <CategoryDonut
            data={cats}
            total={budget.spent}
            height={240}
            activeCategory={activeCat}
            onHover={setActiveCat}
          />
          <div className="mt-2 space-y-1">
            {cats.map((c) => (
              <button
                key={c.id}
                onMouseEnter={() => setActiveCat(c.id)}
                onMouseLeave={() => setActiveCat(null)}
                onFocus={() => setActiveCat(c.id)}
                onBlur={() => setActiveCat(null)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition",
                  activeCat === c.id ? "bg-white/[0.05]" : "hover:bg-white/[0.03]",
                )}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
                <span className="flex-1 text-muted">{c.label}</span>
                <span className="font-semibold tabular-nums text-ink">{formatINR(c.value)}</span>
                <span className="w-9 text-right text-muted">{Math.round(c.percentage)}%</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <SectionHeader title="Budget utilization" subtitle="Monthly budget consumption" icon={<Landmark className="h-4 w-4" />} />
          <div className="flex items-end justify-between">
            <p className="num text-3xl text-ink">{Math.round(budget.usedPct)}%</p>
            <p className="text-[11px] text-muted">{formatINR(budget.spent)} / {formatINR(budget.budget)}</p>
          </div>
          <Progress
            value={budget.spent}
            max={budget.budget}
            tone={budget.usedPct >= 90 ? "coral" : budget.usedPct >= 72 ? "gold" : "primary"}
            className="mt-3"
          />
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">Projected month-end</span>
              <span className={cn("font-bold", budget.projected > budget.budget ? "text-coral" : "text-primary")}>
                {formatINR(Math.round(budget.projected))}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">Remaining</span>
              <span className="font-bold text-ink">{formatINR(budget.remaining)}</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">Daily limit</span>
              <span className="font-bold text-ink">{formatINR(budget.todayLimit)}</span>
            </div>
          </div>
          {budget.projected > budget.budget ? (
            <p className="mt-3 rounded-lg border border-coral/25 bg-coral/[0.06] px-2.5 py-2 text-[10px] leading-relaxed text-muted">
              At your current pace you'd finish the month about{" "}
              <span className="font-semibold text-coral">{formatINR(Math.round(budget.projected - budget.budget))}</span>{" "}
              over budget. Two no-spend days would pull it back.
            </p>
          ) : (
            <p className="mt-3 rounded-lg border border-primary/25 bg-primary/[0.06] px-2.5 py-2 text-[10px] leading-relaxed text-muted">
              You're pacing <span className="font-semibold text-primary">{formatINR(Math.round(budget.budget - budget.projected))}</span>{" "}
              under budget. Consider moving the surplus to a goal.
            </p>
          )}
        </Card>

        <Card>
          <SectionHeader
            title="Category breakdown"
            subtitle="Where this month's money actually went"
            icon={<ChartPie className="h-4 w-4" />}
            action={<Pill tone="muted">{cats.length} active categories</Pill>}
          />
          <div className="space-y-2.5">
            {cats.map((c) => (
              <div key={c.id} className="group">
                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-md"
                    style={{ background: c.soft, color: c.color }}
                  >
                    <CategoryIcon category={c.id} className="h-3 w-3" />
                  </span>
                  <span className="flex-1 font-medium text-ink">{c.label}</span>
                  <span className="text-muted">{c.count}×</span>
                  <span className="font-bold tabular-nums text-ink">{formatINR(c.value)}</span>
                  <span className="w-8 text-right text-muted">{Math.round(c.percentage)}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-base/70">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${c.percentage}%`, background: CATEGORY_MAP[c.id].color }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-line/50 pt-3">
            <p className="eyebrow">Last 7 days</p>
            <div className="mt-2 flex items-end justify-between gap-1.5">
              {weekDays.map((d) => {
                const max = Math.max(...weekDays.map((x) => x.total), 1);
                return (
                  <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-14 w-full items-end rounded-md bg-base/60">
                      <div
                        className="w-full rounded-md bg-primary/70 transition-all"
                        style={{ height: `${Math.max(4, (d.total / max) * 100)}%` }}
                        title={`${d.label}: ${formatINR(d.total)}`}
                      />
                    </div>
                    <span className="text-[9px] text-muted">{d.label.slice(0, 1)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
