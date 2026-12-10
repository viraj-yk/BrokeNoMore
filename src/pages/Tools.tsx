import { useMemo, useState } from "react";
import { CalendarClock, Plus, ReceiptText, Trash2, Users, Wallet, X } from "lucide-react";
import { useSpendly } from "@/lib/store";
import type { Subscription } from "@/lib/types";
import {
  addDays,
  addMonthsClamped,
  cn,
  diffDays,
  formatDate,
  formatINR,
  splitShares,
  todayISO,
} from "@/lib/utils";
import { currencySymbol, fromDisplayAmount } from "@/lib/currency";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill, EmptyState } from "@/components/ui/Extras";
import { ErrorText, Input, Label, Select, Switch } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

/**
 * Roll a billing date forward until it is today or later. Every step is
 * computed from the original date with month clamping, so Jan 31 becomes the
 * last day of February (leap years included) and later months keep day 31
 * instead of drifting. All arithmetic stays on local calendar dates.
 */
function nextBilling(date: string, frequency: Subscription["frequency"]) {
  const today = todayISO();
  if (!date || date >= today) return date;
  let step = 0;
  let next = date;
  while (next < today && step < 240) {
    step += 1;
    if (frequency === "monthly") next = addMonthsClamped(date, step);
    else if (frequency === "yearly") next = addMonthsClamped(date, step * 12);
    else next = addDays(date, step * 7);
  }
  return next;
}

export default function Tools() {
  const { state, addBillSplit, deleteBillSplit, addSubscription, toggleSubscription, deleteSubscription } = useSpendly();
  const toast = useToast();

  // Bill split
  const [title, setTitle] = useState("Dinner with friends");
  const [total, setTotal] = useState("");
  const [participants, setParticipants] = useState<string[]>(["Alex", "Priya", "Rohan"]);
  const [newPerson, setNewPerson] = useState("");
  const [billError, setBillError] = useState<string | null>(null);

  // The bill total is typed in the display currency; shares are computed in INR.
  const totalInBase = Number.isFinite(Number(total)) ? fromDisplayAmount(Number(total)) : 0;
  const shares = useMemo(
    () => (totalInBase > 0 ? splitShares(totalInBase, participants) : []),
    [totalInBase, participants],
  );

  const saveSplit = () => {
    const result = addBillSplit({ title, total: totalInBase, participants });
    if (!result.ok) {
      setBillError(result.message ?? "Could not save this split.");
      return;
    }
    toast({ title: "Bill saved", description: `Split between ${participants.length} people.`, variant: "success" });
    setBillError(null);
    setTotal("");
    setParticipants(["Alex", "Priya", "Rohan"]);
    setTitle("Dinner with friends");
  };

  // Subscriptions
  const [subName, setSubName] = useState("");
  const [subAmount, setSubAmount] = useState("");
  const [subDate, setSubDate] = useState(addDays(todayISO(), 7));
  const [subFrequency, setSubFrequency] = useState<Subscription["frequency"]>("monthly");
  const [subError, setSubError] = useState<string | null>(null);

  const monthlyLoad = state.subscriptions.reduce((acc, s) => {
    if (s.frequency === "yearly") return acc + s.amount / 12;
    if (s.frequency === "weekly") return acc + s.amount * 4.33;
    return acc + s.amount;
  }, 0);

  const addSub = () => {
    if (!subName.trim()) {
      setSubError("Give the subscription a name.");
      return;
    }
    const amount = Number(subAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSubError("Enter a monthly or billing amount.");
      return;
    }
    if (!subDate) {
      setSubError("Choose a billing date.");
      return;
    }
    addSubscription({
      name: subName.trim(),
      amount: Math.round(fromDisplayAmount(amount) * 100) / 100,
      billingDate: subDate,
      frequency: subFrequency,
      reminder: true,
    });
    toast({ title: "Subscription added", description: `${subName.trim()} will appear in your reminders.`, variant: "success" });
    setSubName("");
    setSubAmount("");
    setSubError(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Money Tools</h1>
          <p className="mt-1 text-sm text-muted">Split shared bills and keep recurring charges visible.</p>
        </div>
        <Pill tone="muted">Local demo data</Pill>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Bill splitting */}
        <Card>
          <SectionHeader title="Bill splitting" subtitle="Enter a total, add people, split equally" icon={<Users className="h-4 w-4" />} />
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Bill name</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={48} />
              </div>
              <div>
                <Label>Total amount</Label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">
                    {currencySymbol(state.displayCurrency)}
                  </span>
                  <Input
                    inputMode="decimal"
                    value={total}
                    onChange={(e) => {
                      setTotal(e.target.value.replace(/[^\d.]/g, ""));
                      setBillError(null);
                    }}
                    className="pl-7"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            <div>
              <Label hint={`${participants.length} people`}>Participants</Label>
              <div className="flex flex-wrap gap-1.5">
                {participants.map((p) => (
                  <span key={p} className="inline-flex items-center gap-1 rounded-full border border-line bg-base/40 py-1 pl-2.5 pr-1 text-[11px] font-medium text-ink">
                    {p}
                    <button
                      onClick={() => setParticipants((prev) => prev.filter((x) => x !== p))}
                      aria-label={`Remove ${p}`}
                      disabled={participants.length <= 2}
                      className="rounded-full p-0.5 text-muted transition hover:bg-white/10 hover:text-coral disabled:opacity-30"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <Input
                  value={newPerson}
                  onChange={(e) => setNewPerson(e.target.value)}
                  placeholder="Add a name"
                  maxLength={24}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const name = newPerson.trim();
                      if (name && !participants.includes(name)) setParticipants((prev) => [...prev, name]);
                      setNewPerson("");
                    }
                  }}
                />
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    const name = newPerson.trim();
                    if (name && !participants.includes(name)) setParticipants((prev) => [...prev, name]);
                    setNewPerson("");
                  }}
                  icon={<Plus className="h-4 w-4" />}
                >
                  Add
                </Button>
              </div>
            </div>

            {shares.length ? (
              <div className="rounded-xl border border-primary/25 bg-primary/[0.05] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Equal split</p>
                <div className="mt-2 space-y-1">
                  {participants.map((p, i) => (
                    <div key={p} className="flex items-center justify-between text-[11px]">
                      <span className="text-muted">{p}</span>
                      <span className="font-bold text-ink">{formatINR(shares[i].amount, { decimals: true })}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 border-t border-primary/20 pt-1.5 text-[10px] text-muted">
                  Rounding remainders distributed so the shares add up exactly to {formatINR(totalInBase, { decimals: true })}.
                </p>
              </div>
            ) : null}

            <ErrorText>{billError}</ErrorText>
            <Button size="sm" onClick={saveSplit} icon={<ReceiptText className="h-3.5 w-3.5" />}>Save split</Button>
          </div>

          <div className="mt-4 border-t border-line/60 pt-3">
            <p className="eyebrow">Recent splits</p>
            {state.billSplits.length === 0 ? (
              <p className="mt-2 text-[11px] text-muted">No saved splits yet.</p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {state.billSplits.map((split) => (
                  <div key={split.id} className="flex items-center gap-2 rounded-lg border border-line/50 bg-base/25 px-2.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-ink">{split.title}</p>
                      <p className="text-[9px] text-muted">
                        {split.participants.length} people · {formatDate(split.createdAt, "medium")}
                      </p>
                      {split.shares?.length ? (
                        <p
                          className="text-[9px] leading-snug text-muted"
                          title={split.shares
                            .map((s) => `${s.name} ${formatINR(s.amount, { decimals: true })}`)
                            .join(" · ")}
                        >
                          {split.shares
                            .map((s) => `${s.name} ${formatINR(s.amount, { decimals: true })}`)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-bold text-ink">{formatINR(split.total)}</p>
                      <p className="text-[9px] text-muted">exact split</p>
                    </div>
                    <button
                      onClick={() => {
                        deleteBillSplit(split.id);
                        toast({ title: "Split removed", variant: "info" });
                      }}
                      aria-label={`Delete ${split.title}`}
                      className="rounded-lg p-1 text-muted transition hover:bg-white/5 hover:text-coral"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Subscriptions */}
        <Card>
          <SectionHeader
            title="Subscriptions"
            subtitle="Recurring charges and reminder status"
            icon={<Wallet className="h-4 w-4" />}
            action={<Pill tone="gold">≈ {formatINR(Math.round(monthlyLoad))}/mo</Pill>}
          />
          <div className="space-y-2">
            {state.subscriptions.length === 0 ? (
              <EmptyState icon={<CalendarClock className="h-5 w-5" />} title="No subscriptions tracked" description="Add Netflix, Spotify or any recurring charge below." />
            ) : (
              state.subscriptions.map((sub) => {
                const next = nextBilling(sub.billingDate, sub.frequency);
                const days = diffDays(next, todayISO());
                return (
                  <div key={sub.id} className="rounded-xl border border-line/60 bg-base/25 p-2.5">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gold/25 bg-gold/10 text-gold">
                        <CalendarClock className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[12px] font-semibold text-ink">{sub.name}</p>
                          <span
                            className={cn(
                              "w-9 shrink-0 text-right text-[10px] font-bold tabular-nums",
                              days <= 3 ? "text-coral" : "text-muted",
                            )}
                          >
                            {days === 0 ? "Today" : `${days}d`}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[9px] text-muted">
                          {formatINR(sub.amount)} · {sub.frequency} · next {formatDate(next, "medium")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                        <Switch
                          checked={sub.reminder}
                          onChange={() => toggleSubscription(sub.id)}
                          label={`Toggle reminder for ${sub.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            deleteSubscription(sub.id);
                            toast({ title: "Subscription removed", variant: "info" });
                          }}
                          aria-label={`Delete ${sub.name}`}
                          className="rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-coral"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 rounded-xl border border-line/60 bg-base/25 p-3">
            <p className="eyebrow">Add a subscription</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div>
                <Label>Name</Label>
                <Input value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="e.g. Netflix" maxLength={36} />
              </div>
              <div>
                <Label>Amount ({state.displayCurrency})</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-muted">
                    {currencySymbol(state.displayCurrency)}
                  </span>
                  <Input
                    inputMode="decimal"
                    value={subAmount}
                    onChange={(e) => setSubAmount(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="649"
                    className="pl-8"
                  />
                </div>
              </div>
              <div>
                <Label>Next billing date</Label>
                <Input type="date" value={subDate} onChange={(e) => setSubDate(e.target.value)} />
              </div>
              <div>
                <Label>Frequency</Label>
                <Select value={subFrequency} onChange={(e) => setSubFrequency(e.target.value as Subscription["frequency"])}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="weekly">Weekly</option>
                </Select>
              </div>
            </div>
            <ErrorText>{subError}</ErrorText>
            <Button size="sm" className="mt-2.5" onClick={addSub} icon={<Plus className="h-3.5 w-3.5" />}>Add subscription</Button>
          </div>
          <p className="mt-2 text-[10px] text-muted">
            Reminders are stored in the demo only; no emails or notifications are sent outside the app.
          </p>
        </Card>
      </div>
    </div>
  );
}
