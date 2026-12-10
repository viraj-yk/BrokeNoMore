import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownWideNarrow,
  CalendarDays,
  Pencil,
  Plus,
  ReceiptText,
  ScanLine,
  Search,
  Trash2,
} from "lucide-react";
import { CATEGORIES, CATEGORY_MAP } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { budgetSummary, categoryTotals } from "@/lib/selectors";
import type { CategoryId, Expense } from "@/lib/types";
import { addDays, cn, formatDate, formatINR, monthKey, todayISO } from "@/lib/utils";
import { CategoryIcon } from "@/components/icons";
import { useAppModals } from "@/components/AppModals";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState, Pill } from "@/components/ui/Extras";
import { Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

type Range = "all" | "7d" | "month" | "last-month";
type Sort = "newest" | "oldest" | "highest" | "lowest";

export default function Expenses() {
  const { state, deleteExpense } = useSpendly();
  const { openAddExpense, openScan } = useAppModals();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [range, setRange] = useState<Range>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);

  const budget = budgetSummary(state);
  const monthCats = categoryTotals(state.expenses.filter((e) => monthKey(e.date) === monthKey(todayISO())));

  const filtered = useMemo(() => {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = `${lastMonth.getFullYear()}-${`${lastMonth.getMonth() + 1}`.padStart(2, "0")}`;
    const sevenISO = addDays(todayISO(), -6);

    let list = state.expenses.filter((e) => {
      if (category !== "all" && e.category !== category) return false;
      if (range === "7d" && e.date < sevenISO) return false;
      if (range === "month" && monthKey(e.date) !== monthKey(todayISO())) return false;
      if (range === "last-month" && monthKey(e.date) !== lastMonthKey) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const cat = CATEGORY_MAP[e.category].label.toLowerCase();
        if (!e.description.toLowerCase().includes(q) && !cat.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sort === "highest") return b.amount - a.amount;
      if (sort === "lowest") return a.amount - b.amount;
      if (sort === "oldest") return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [state.expenses, category, range, sort, search]);

  const filteredTotal = filtered.reduce((acc, e) => acc + e.amount, 0);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteExpense(pendingDelete.id);
    toast({
      title: "Expense deleted",
      description: `${pendingDelete.description} · ${formatINR(pendingDelete.amount)} removed.`,
      variant: "info",
    });
    setPendingDelete(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Expenses</h1>
          <p className="mt-1 text-sm text-muted">Search, filter and manage every transaction in the demo.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={openScan} icon={<ScanLine className="h-4 w-4" />}>Scan receipt</Button>
          <Button size="sm" onClick={() => openAddExpense()} icon={<Plus className="h-4 w-4" />}>Add expense</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "This month", value: formatINR(budget.spent), note: `${state.expenses.filter((e) => monthKey(e.date) === monthKey(todayISO())).length} transactions` },
          { label: "Remaining budget", value: formatINR(budget.remaining), note: `${Math.round(budget.usedPct)}% used` },
          { label: "Average per day", value: formatINR(budget.dailyAverage), note: `${formatINR(budget.todaySpent)} today` },
          { label: "Top category", value: monthCats[0]?.label ?? "—", note: monthCats[0] ? formatINR(monthCats[0].value) : "No expenses yet" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="eyebrow">{s.label}</p>
            <p className="num mt-1 truncate text-xl text-ink">{s.value}</p>
            <p className="mt-0.5 text-[10px] text-muted">{s.note}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description or category…"
              className="pl-9"
              aria-label="Search expenses"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:w-[430px]">
            <Select value={category} onChange={(e) => setCategory(e.target.value as CategoryId | "all")} aria-label="Filter by category">
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </Select>
            <Select value={range} onChange={(e) => setRange(e.target.value as Range)} aria-label="Filter by date">
              <option value="all">All time</option>
              <option value="7d">Last 7 days</option>
              <option value="month">This month</option>
              <option value="last-month">Last month</option>
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort expenses" className="col-span-2 sm:col-span-1">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="highest">Highest amount</option>
              <option value="lowest">Lowest amount</option>
            </Select>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px] text-muted">
          <span className="inline-flex items-center gap-1"><ReceiptText className="h-3 w-3" /> {filtered.length} results</span>
          <span className="text-line">•</span>
          <span>Total {formatINR(filteredTotal)}</span>
          {(search || category !== "all" || range !== "all") ? (
            <button
              onClick={() => {
                setSearch("");
                setCategory("all");
                setRange("all");
              }}
              className="ml-auto font-semibold text-primary transition hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </Card>

      <Card>
        <SectionHeader
          title="Transaction history"
          subtitle="Edit or delete any entry — analytics and budget recalculate instantly"
          icon={<CalendarDays className="h-4 w-4" />}
          action={<Pill tone="muted">{formatINR(filteredTotal)} filtered</Pill>}
        />
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="h-5 w-5" />}
            title={state.expenses.length ? "No expenses match these filters" : "No expenses yet"}
            description={
              state.expenses.length
                ? "Try a different search, category or date range."
                : "Add your first expense to see analytics, earn XP and start building your city."
            }
            action={<Button size="sm" onClick={() => openAddExpense()} icon={<Plus className="h-3.5 w-3.5" />}>Add expense</Button>}
          />
        ) : (
          <div className="divide-y divide-line/40">
            {filtered.slice(0, 120).map((expense, i) => {
              const cat = CATEGORY_MAP[expense.category];
              return (
                <motion.div
                  key={expense.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.015, 0.25) }}
                  className="group flex items-center gap-2.5 py-2.5 sm:gap-3"
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                    style={{ borderColor: `${cat.color}40`, background: cat.soft, color: cat.color }}
                  >
                    <CategoryIcon category={expense.category} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">{expense.description}</p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted">
                      <span style={{ color: cat.color }}>{cat.label}</span>
                      <span className="text-line">•</span>
                      <span>{formatDate(expense.date, "medium")}</span>
                      {expense.source === "receipt" ? (
                        <span className="hidden rounded border border-line px-1 text-[9px] sm:inline">receipt</span>
                      ) : null}
                    </div>
                  </div>
                  <p className="shrink-0 text-[13px] font-bold tabular-nums text-ink">{formatINR(expense.amount)}</p>
                  <div className="flex shrink-0 items-center gap-0.5 sm:opacity-60 sm:transition sm:group-hover:opacity-100">
                    <button
                      onClick={() => openAddExpense(expense)}
                      aria-label={`Edit ${expense.description}`}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setPendingDelete(expense)}
                      aria-label={`Delete ${expense.description}`}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-coral"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
        {filtered.length > 120 ? (
          <p className="mt-3 text-center text-[10px] text-muted">Showing the first 120 of {filtered.length} matching expenses.</p>
        ) : null}
      </Card>

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Delete this expense?"
        description="This removes it from your budget, analytics and quest progress. XP already earned stays in your history."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPendingDelete(null)}>Keep it</Button>
            <Button variant="danger" size="sm" onClick={confirmDelete} icon={<Trash2 className="h-3.5 w-3.5" />}>
              Delete expense
            </Button>
          </div>
        }
      >
        {pendingDelete ? (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-base/40 p-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ background: CATEGORY_MAP[pendingDelete.category].soft, color: CATEGORY_MAP[pendingDelete.category].color }}
            >
              <CategoryIcon category={pendingDelete.category} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{pendingDelete.description}</p>
              <p className="text-[10px] text-muted">{formatDate(pendingDelete.date, "medium")} · {CATEGORY_MAP[pendingDelete.category].label}</p>
            </div>
            <p className="text-sm font-bold text-ink">{formatINR(pendingDelete.amount)}</p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
