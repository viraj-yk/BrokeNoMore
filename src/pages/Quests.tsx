import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarCheck,
  Check,
  Coins,
  Flame,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Wallet,
  Zap,
} from "lucide-react";
import { QUESTS } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { questList } from "@/lib/selectors";
import type { QuestDef } from "@/lib/config";
import { cn, formatDate, formatINR, pct, todayISO, toISO } from "@/lib/utils";
import {
  currencySymbol,
  fromDisplayAmount,
  localizeMoneyText,
  toDisplayAmount,
} from "@/lib/currency";
import { QuestIcon } from "@/components/icons";
import { formatQuestProgress } from "@/lib/config";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Progress } from "@/components/ui/Progress";
import { EmptyState, Pill, Tooltip } from "@/components/ui/Extras";
import { ErrorText, Input, Label } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Confetti } from "@/components/LevelUpCelebration";
import { useToast } from "@/components/ui/Toast";

export default function Quests() {
  const { state, claimQuest, addGoal, contributeGoal, deleteGoal } = useSpendly();
  const toast = useToast();
  const quests = questList(state);
  const [celebration, setCelebration] = useState<{ def: QuestDef } | null>(null);
  const [goalModal, setGoalModal] = useState(false);
  const [contributeTo, setContributeTo] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const daily = quests.filter((q) => q.def.cadence === "daily");
  const weekly = quests.filter((q) => q.def.cadence === "weekly");
  const claimable = quests.filter((q) => q.complete && !q.claimed).length;

  const handleClaim = (def: QuestDef) => {
    const result = claimQuest(def.id);
    if (!result.ok) {
      toast({ title: "Not claimable", description: result.message, variant: "error" });
      return;
    }
    setCelebration({ def });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Goals & Quests</h1>
          <p className="mt-1 text-sm text-muted">
            Build savings goals and claim quest rewards once you've earned them.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone="gold" icon={<Coins className="h-3 w-3" />}>{state.profile.coins} coins</Pill>
          <Pill tone={claimable ? "primary" : "muted"}>{claimable} ready to claim</Pill>
          <Button size="sm" onClick={() => setGoalModal(true)} icon={<Plus className="h-3.5 w-3.5" />}>
            New goal
          </Button>
        </div>
      </div>

      {/* Savings goals */}
      <Card>
        <SectionHeader
          title="Savings goals"
          subtitle="Money set aside on purpose, with a deadline"
          icon={<PiggyBank className="h-4 w-4" />}
          action={<Pill tone="muted">{state.goals.length} active</Pill>}
        />
        {state.goals.length === 0 ? (
          <EmptyState
            icon={<Target className="h-5 w-5" />}
            title="No savings goals yet"
            description={`Create a goal like 'Save ${formatINR(2000)} for headphones' and watch the progress bar fill up.`}
            action={<Button size="sm" onClick={() => setGoalModal(true)} icon={<Plus className="h-3.5 w-3.5" />}>Create a goal</Button>}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {state.goals.map((goal) => {
              const progress = pct(goal.saved, goal.target);
              const complete = goal.saved >= goal.target;
              const days = Math.max(0, Math.ceil((new Date(goal.targetDate).getTime() - Date.now()) / 86400000));
              return (
                <motion.div
                  key={goal.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-line/70 bg-base/30 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/25 bg-gold/10 text-lg">
                        {goal.emoji}
                      </span>
                      <div>
                        <p className="text-[13px] font-bold text-ink">{goal.name}</p>
                        <p className="mt-0.5 text-[10px] text-muted">
                          {complete ? "Goal reached 🎉" : `${days} days left · due ${formatDate(goal.targetDate, "medium")}`}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setDeleteTarget(goal.id)}
                      aria-label={`Delete goal ${goal.name}`}
                      className="rounded-lg p-1 text-muted transition hover:bg-white/5 hover:text-coral"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-3 flex items-end justify-between">
                    <span className="num text-xl text-ink">
                      {formatINR(goal.saved)}
                      <span className="ml-1 text-[11px] font-semibold text-muted">/ {formatINR(goal.target)}</span>
                    </span>
                    <span className={cn("text-[11px] font-bold", complete ? "text-primary" : "text-gold")}>
                      {Math.round(progress)}%
                    </span>
                  </div>
                  <Progress value={goal.saved} max={goal.target} tone={complete ? "primary" : "gold"} size="sm" className="mt-2" />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-muted">
                      {complete ? "Fully funded" : `${formatINR(goal.target - goal.saved)} remaining`}
                    </span>
                    <Button
                      size="sm"
                      variant={complete ? "secondary" : "gold"}
                      disabled={complete}
                      onClick={() => setContributeTo(goal.id)}
                      icon={<Wallet className="h-3.5 w-3.5" />}
                    >
                      {complete ? "Completed" : "Add money"}
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
        <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
          Completing a savings goal awards +100 XP and +100 coins. Savings milestones award bonus coins.
        </p>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <QuestSection
          title="Daily quests"
          subtitle="Reset every day at midnight"
          icon={<CalendarCheck className="h-4 w-4" />}
          quests={daily}
          onClaim={handleClaim}
        />
        <QuestSection
          title="Weekly challenges"
          subtitle="Reset on Monday · bigger rewards"
          icon={<Trophy className="h-4 w-4" />}
          quests={weekly}
          onClaim={handleClaim}
        />
      </div>

      {/* celebration */}
      <Modal
        open={Boolean(celebration)}
        onClose={() => setCelebration(null)}
        title="Quest complete!"
        size="sm"
      >
        <div className="relative flex flex-col items-center pb-2 pt-2 text-center">
          <Confetti count={44} />
          <motion.span
            initial={{ scale: 0.5, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/35 bg-primary/10 text-primary"
          >
            <Trophy className="h-7 w-7" />
          </motion.span>
          <h3 className="mt-3 text-lg font-extrabold text-ink">{localizeMoneyText(celebration?.def.title ?? "")}</h3>
          <p className="mt-1 text-xs text-muted">Rewards are added to your account immediately.</p>
          <div className="mt-4 grid w-full grid-cols-2 gap-2">
            <div className="rounded-xl border border-primary/25 bg-primary/[0.07] p-3">
              <p className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted"><Zap className="h-3 w-3 text-primary" /> XP</p>
              <p className="num mt-1 text-xl text-primary">+{celebration?.def.xp}</p>
            </div>
            <div className="rounded-xl border border-gold/25 bg-gold/[0.07] p-3">
              <p className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted"><Coins className="h-3 w-3 text-gold" /> Coins</p>
              <p className="num mt-1 text-xl text-gold">+{celebration?.def.coins}</p>
            </div>
          </div>
          <Button className="mt-4 w-full" onClick={() => setCelebration(null)} icon={<Flame className="h-4 w-4" />}>
            Keep the streak going
          </Button>
          <p className="mt-2 text-[10px] text-muted">This reward can only be claimed once for this period.</p>
        </div>
      </Modal>

      {/* new goal */}
      <NewGoalModal open={goalModal} onClose={() => setGoalModal(false)} />

      {/* contribute */}
      <ContributeModal
        goalId={contributeTo}
        onClose={() => setContributeTo(null)}
        onContributed={(message) => {
          setContributeTo(null);
          toast({ title: "Savings updated", description: message, variant: "reward" });
        }}
      />

      {/* delete goal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete savings goal?"
        description="Progress and contributions for this goal are removed. Other goals are unaffected."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>Keep goal</Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (deleteTarget) deleteGoal(deleteTarget);
                setDeleteTarget(null);
                toast({ title: "Goal deleted", variant: "info" });
              }}
              icon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Delete
            </Button>
          </div>
        }
      >
        <p className="text-xs text-muted">You can create a new goal at any time.</p>
      </Modal>

      <div className="sr-only">{QUESTS.length} quest definitions loaded · {todayISO()}</div>
    </div>
  );
}

function QuestSection({
  title,
  subtitle,
  icon,
  quests,
  onClaim,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  quests: ReturnType<typeof questList>;
  onClaim: (def: QuestDef) => void;
}) {
  return (
    <Card>
      <SectionHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        action={<Pill tone="muted">{quests.filter((q) => q.complete).length}/{quests.length} done</Pill>}
      />
      <div className="space-y-2">
        {quests.map((q) => {
          const percent = Math.min(100, (q.progress / q.target) * 100);
          return (
            <div
              key={q.def.id}
              className={cn(
                "rounded-xl border p-3 transition",
                q.claimed
                  ? "border-line/50 bg-base/20 opacity-80"
                  : q.complete
                    ? "border-primary/35 bg-primary/[0.05]"
                    : "border-line/70 bg-base/30",
              )}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                    q.complete ? "border-primary/35 bg-primary/10 text-primary" : "border-line bg-white/[0.03] text-muted",
                  )}
                >
                  {q.claimed ? <Check className="h-4 w-4" /> : <QuestIcon iconKey={q.def.iconKey} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[13px] font-semibold text-ink">{localizeMoneyText(q.def.title)}</p>
                    {q.claimed ? <Pill tone="primary">Claimed</Pill> : q.complete ? <Pill tone="gold">Ready</Pill> : null}
                  </div>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{localizeMoneyText(q.def.description)}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Progress
                      value={q.progress}
                      max={q.target}
                      size="xs"
                      tone={q.complete ? "primary" : "gold"}
                      ariaLabel={`${localizeMoneyText(q.def.title)} progress`}
                    />
                    <span className="shrink-0 text-[9px] font-semibold tabular-nums text-muted">
                      {formatQuestProgress(q.def.unit, q.progress, q.target)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-line/40 pt-2">
                <div className="flex items-center gap-2 text-[10px] font-bold">
                  <span className="inline-flex items-center gap-0.5 text-primary"><Zap className="h-3 w-3" />+{q.def.xp} XP</span>
                  <span className="inline-flex items-center gap-0.5 text-gold"><Coins className="h-3 w-3" />+{q.def.coins}</span>
                </div>
                <Tooltip label={q.claimed ? "Claimed for this period" : q.complete ? "Collect your reward" : "Finish the quest to unlock"}>
                  <Button
                    size="sm"
                    variant={q.complete && !q.claimed ? "gold" : "secondary"}
                    disabled={!q.complete || q.claimed}
                    onClick={() => onClaim(q.def)}
                    className="h-7 px-2.5 text-[10px]"
                  >
                    {q.claimed ? "Claimed" : q.complete ? "Claim reward" : `${Math.round(percent)}%`}
                  </Button>
                </Tooltip>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2.5 text-[10px] text-muted">
        Rewards are validated locally in this demo build — there is no connected backend, so nothing here is
        server-verified. Claim state is stored in your browser and each reward can only be collected once per period.
      </p>
    </Card>
  );
}

function NewGoalModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addGoal } = useSpendly();
  const toast = useToast();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return toISO(d);
  });
  const [initial, setInitial] = useState("");
  const [emoji, setEmoji] = useState("🎯");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const result = addGoal({
      name,
      // Goal targets are entered in the display currency and stored in INR.
      target: Math.round(fromDisplayAmount(Number(target))),
      targetDate: date,
      initial: initial ? Math.round(fromDisplayAmount(Number(initial))) : 0,
      emoji,
    });
    if (!result.ok) {
      setError(result.message ?? "Could not create this goal.");
      return;
    }
    toast({ title: "Goal created", description: "Add money whenever you can — every contribution counts.", variant: "success" });
    setName("");
    setTarget("");
    setInitial("");
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a savings goal"
      description="Give the goal a name, a target and a date. You can change it later by creating a new one."
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={submit} icon={<Target className="h-3.5 w-3.5" />}>Create goal</Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <Label>Goal name</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`e.g. Save ${formatINR(2000)} for headphones`}
            maxLength={60}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Target amount ({state.displayCurrency})</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-muted">
                {currencySymbol(state.displayCurrency)}
              </span>
              <Input
                inputMode="numeric"
                value={target}
                onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="2000"
                className="pl-8"
              />
            </div>
          </div>
          <div>
            <Label>Target date</Label>
            <Input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <Label>Already saved (optional)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-muted">
                {currencySymbol(state.displayCurrency)}
              </span>
              <Input
                inputMode="numeric"
                value={initial}
                onChange={(e) => setInitial(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="0"
                className="pl-8"
              />
            </div>
          </div>
          <div>
            <Label>Icon</Label>
            <div className="flex gap-1">
              {["🎯", "🎧", "🏔️", "💻", "🚲", "🎁"].map((e) => (
                <button
                  key={e}
                  onClick={() => setEmoji(e)}
                  aria-label={`Choose icon ${e}`}
                  className={cn(
                    "flex h-11 w-10 items-center justify-center rounded-lg border text-base",
                    emoji === e ? "border-gold/50 bg-gold/10" : "border-line bg-base/40",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        </div>
        <ErrorText>{error}</ErrorText>
      </div>
    </Modal>
  );
}

function ContributeModal({
  goalId,
  onClose,
  onContributed,
}: {
  goalId: string | null;
  onClose: () => void;
  onContributed: (message: string) => void;
}) {
  const { state, contributeGoal } = useSpendly();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const goal = state.goals.find((g) => g.id === goalId);
  const remaining = goal ? Math.max(0, goal.target - goal.saved) : 0;

  const submit = () => {
    if (!goal) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    const result = contributeGoal(goal.id, Math.round(fromDisplayAmount(value) * 100) / 100);
    if (!result.ok) {
      setError(result.message ?? "Could not add this contribution.");
      return;
    }
    setAmount("");
    setError(null);
    onContributed(`${formatINR(Math.min(fromDisplayAmount(value), remaining))} added to ${goal.name}.`);
  };

  return (
    <Modal
      open={Boolean(goal)}
      onClose={onClose}
      title="Add to savings"
      description={goal ? `${goal.name} · ${formatINR(remaining)} remaining` : undefined}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" variant="gold" onClick={submit} icon={<PiggyBank className="h-3.5 w-3.5" />}>Add money</Button>
        </div>
      }
    >
      {goal ? (
        <div className="space-y-3">
          <div>
            <Label hint="Capped at the remaining amount">Contribution</Label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">
                {currencySymbol(state.displayCurrency)}
              </span>
              <Input
                inputMode="numeric"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value.replace(/[^\d]/g, ""));
                  setError(null);
                }}
                className="pl-7 text-lg font-bold"
                placeholder="0"
                autoFocus
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[100, 250, 500, remaining].map((base, i) => (
              <button
                key={i}
                onClick={() => setAmount(String(Math.round(toDisplayAmount(base))))}
                className="rounded-full border border-line bg-base/40 px-2.5 py-1 text-[10px] font-semibold text-muted transition hover:border-gold/40 hover:text-gold"
              >
                {i === 3 ? `Fill ${formatINR(base)}` : `+${formatINR(base)}`}
              </button>
            ))}
          </div>
          <Progress value={goal.saved} max={goal.target} tone="gold" size="sm" />
          <p className="text-[10px] text-muted">
            Saving is tracked separately from spending — the demo does not move money between accounts.
          </p>
          <ErrorText>{error}</ErrorText>
        </div>
      ) : null}
    </Modal>
  );
}
