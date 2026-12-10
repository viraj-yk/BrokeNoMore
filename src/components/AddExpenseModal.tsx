import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Check, Sparkles } from "lucide-react";
import { CATEGORIES } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import type { CategoryId, Expense } from "@/lib/types";
import { cn, formatINR, todayISO } from "@/lib/utils";
import { currencySymbol, fromDisplayAmount, toDisplayAmount } from "@/lib/currency";
import { CategoryIcon } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ErrorText, Input, Label, Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

export function AddExpenseModal({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Expense | null;
}) {
  const { state, addExpense, updateExpense } = useSpendly();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryId>("food");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSaving(false);
    setSaved(false);
    if (editing) {
      setAmount(String(Math.round(toDisplayAmount(editing.amount) * 100) / 100));
      setCategory(editing.category);
      setDescription(editing.description);
      setDate(editing.date);
    } else {
      setAmount("");
      setCategory("food");
      setDescription("");
      setDate(todayISO());
    }
  }, [open, editing]);

  const submit = () => {
    if (saving) return;
    const value = Number(amount.replace(/,/g, ""));
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (!date) {
      setError("Choose a date.");
      return;
    }
    if (date > todayISO()) {
      setError("Expenses can't be dated in the future.");
      return;
    }
    setError(null);
    setSaving(true);
    // The field is in the display currency; the store always keeps INR.
    const baseAmount = Math.round(fromDisplayAmount(value) * 100) / 100;
    const entryCurrency = state.displayCurrency;
    const result = editing
      ? updateExpense({
          ...editing,
          amount: baseAmount,
          currency: entryCurrency,
          originalAmount: Math.round(value * 100) / 100,
          category,
          description: description.trim() || `${CATEGORY_LABEL(category)} expense`,
          date,
        })
      : addExpense({
          amount: baseAmount,
          currency: entryCurrency,
          originalAmount: Math.round(value * 100) / 100,
          category,
          description,
          date,
        });

    if (!result.ok) {
      setSaving(false);
      setError(result.message ?? "Something went wrong.");
      return;
    }

    setSaved(true);
    window.setTimeout(() => {
      onClose();
      setSaving(false);
      setSaved(false);
      toast(
        editing
          ? { title: "Expense updated", description: "Your budget and analytics are up to date.", variant: "info" }
          : {
              title: "Expense logged",
              description: "+10 XP added. Complete quests to earn coins for your city.",
              variant: "success",
            },
      );
    }, 650);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title={editing ? "Edit expense" : "Add expense"}
      description={editing ? "Update the details — edits don't award XP again." : "Log it in a few seconds. Speed is the whole point."}
      size="md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-[10px] text-muted sm:block">
            {editing ? "Changes update budget + analytics" : "Valid entries earn +10 XP · one reward per entry"}
          </p>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={submit} loading={saving} icon={<Check className="h-3.5 w-3.5" />}>
              {editing ? "Save changes" : "Save expense"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="relative">
        {saved ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-xl bg-panel/95"
          >
            <motion.span
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary"
            >
              <Check className="h-6 w-6" />
            </motion.span>
            <p className="text-sm font-bold text-ink">{editing ? "Updated" : "Logged"}</p>
          </motion.div>
        ) : null}

        <div className="rounded-xl border border-line bg-base/40 p-3.5">
          <Label htmlFor="expense-amount">Amount</Label>
          <div className="flex items-baseline gap-2">
            <span className="num text-2xl text-muted">{currencySymbol(state.displayCurrency)}</span>
            <input
              id="expense-amount"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^\d.,]/g, ""));
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              aria-label={`Expense amount in ${state.displayCurrency}`}
              className="num w-full min-w-0 bg-transparent text-4xl text-ink placeholder:text-muted/40 focus:outline-none"
              autoFocus
            />
          </div>
          <div className="mt-2 flex gap-1.5">
            {[100, 250, 500, 1000].map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => {
                  setAmount(String(quick));
                  setError(null);
                }}
                className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold text-muted transition hover:border-primary/40 hover:text-primary"
              >
                +{quick}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <Label>Category</Label>
          <div className="grid grid-cols-4 gap-1.5">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-[10px] font-semibold transition",
                    active ? "text-ink" : "border-line bg-white/[0.02] text-muted hover:border-muted/40 hover:text-ink",
                  )}
                  style={
                    active
                      ? { borderColor: `${c.color}80`, background: c.soft, color: c.color }
                      : undefined
                  }
                >
                  <CategoryIcon category={c.id} className="h-4 w-4" />
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="expense-date">Date</Label>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                id="expense-date"
                type="date"
                value={date}
                max={todayISO()}
                onChange={(e) => setDate(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="expense-description" hint="Optional">
              Description
            </Label>
            <Input
              id="expense-description"
              placeholder={`e.g. ${category === "food" ? "Lunch with team" : "Short note"}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={60}
            />
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-line/60 bg-base/30 px-3 py-2">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <p className="text-[10px] leading-relaxed text-muted">
            Today you've spent{" "}
            <span className="font-semibold text-ink">
              {formatINR(state.expenses.filter((e) => e.date === todayISO()).reduce((a, e) => a + e.amount, 0))}
            </span>{" "}
            of a {formatINR(Math.round(state.monthlyBudget / 30))} daily limit.
          </p>
        </div>

        <ErrorText>{error}</ErrorText>
      </div>
    </Modal>
  );
}

function CATEGORY_LABEL(id: CategoryId) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Other";
}
