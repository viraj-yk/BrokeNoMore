import { useMemo } from "react";
import { motion } from "framer-motion";
import { CalendarClock, Check, Info, Lock, ShieldCheck, Trophy, Users } from "lucide-react";
import { useSpendly } from "@/lib/store";
import { budgetSummary } from "@/lib/selectors";
import { clamp, cn, initials, monthKey, sum, todayISO } from "@/lib/utils";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Extras";
import { Progress } from "@/components/ui/Progress";
import { useToast } from "@/components/ui/Toast";

interface Participant {
  name: string;
  savedPct: number;
  hue: number;
}

interface Challenge {
  id: string;
  name: string;
  description: string;
  endsInDays: number;
  participants: Participant[];
}

const CHALLENGES: Challenge[] = [
  {
    id: "ch-savings",
    name: "Weekly Savings Challenge",
    description: "Save the highest share of your own budget this week. Percentages only — no amounts shared.",
    endsInDays: 4,
    participants: [
      { name: "Priya", savedPct: 42, hue: 165 },
      { name: "Rohan", savedPct: 31, hue: 210 },
      { name: "Meera", savedPct: 55, hue: 280 },
      { name: "Kabir", savedPct: 24, hue: 25 },
    ],
  },
  {
    id: "ch-nospend",
    name: "No Unnecessary Spending",
    description: "Cut discretionary spending for five days while keeping your tracking streak alive.",
    endsInDays: 6,
    participants: [
      { name: "Ananya", savedPct: 38, hue: 320 },
      { name: "Rohan", savedPct: 29, hue: 210 },
      { name: "Kabir", savedPct: 47, hue: 25 },
      { name: "Meera", savedPct: 33, hue: 280 },
    ],
  },
  {
    id: "ch-consistency",
    name: "Budget Consistency Challenge",
    description: "Stay under your daily limit for ten days in a row. Consistency beats intensity.",
    endsInDays: 9,
    participants: [
      { name: "Meera", savedPct: 61, hue: 280 },
      { name: "Priya", savedPct: 52, hue: 165 },
      { name: "Ananya", savedPct: 44, hue: 320 },
      { name: "Kabir", savedPct: 36, hue: 25 },
    ],
  },
];

export default function Friends() {
  const { state, toggleChallenge } = useSpendly();
  const toast = useToast();
  const budget = budgetSummary(state);
  // Real money set aside this month, not the budget that is left unspent.
  const monthSaved = useMemo(
    () =>
      sum(
        state.contributions
          .filter((c) => monthKey(c.date) === monthKey(todayISO()))
          .map((c) => c.amount),
      ),
    [state.contributions],
  );
  const userSavedPct = useMemo(
    () => (budget.budget > 0 ? Math.round(clamp((monthSaved / budget.budget) * 100, 0, 100)) : 0),
    [monthSaved, budget.budget],
  );

  const join = (challenge: Challenge) => {
    const joined = state.joinedChallenges.includes(challenge.id);
    toggleChallenge(challenge.id);
    toast(
      joined
        ? { title: "Left challenge", description: `You're no longer in ${challenge.name}.`, variant: "info" }
        : {
            title: "Challenge joined",
            description:
              "You're ranked by the share of your budget set aside as savings — never absolute amounts.",
            variant: "success",
          },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Friend Challenges</h1>
          <p className="mt-1 text-sm text-muted">Compete on consistency and percentages, not income or budgets.</p>
        </div>
        <Pill tone="blue" icon={<ShieldCheck className="h-3 w-3" />}>Privacy-first leaderboards</Pill>
      </div>

      <Card>
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Users className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">How ranking works</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Everyone is ranked by the <span className="font-semibold text-ink">percentage of their personal budget they have set aside as savings</span>{" "}
              this month. BrokeNoMore never shows another participant's income, exact budget or absolute saved amounts.
              Participants below are fictional demo accounts. In this demo you have set aside{" "}
              <span className="font-semibold text-primary">{userSavedPct}%</span> of this month's budget.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {CHALLENGES.map((challenge) => {
          const joined = state.joinedChallenges.includes(challenge.id);
          const rows = [
            ...challenge.participants.map((p) => ({ ...p, isYou: false })),
            ...(joined ? [{ name: state.profile.name.split(" ")[0] || "You", savedPct: userSavedPct, hue: 152, isYou: true }] : []),
          ].sort((a, b) => b.savedPct - a.savedPct);

          return (
            <Card key={challenge.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-bold text-ink">{challenge.name}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">{challenge.description}</p>
                </div>
                <Pill tone={joined ? "primary" : "muted"}>{joined ? "Joined" : "Open"}</Pill>
              </div>

              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted">
                <CalendarClock className="h-3 w-3" /> Ends in {challenge.endsInDays} days
                <span className="text-line">•</span>
                {rows.length} participants
              </div>

              <div className="mt-3 space-y-2">
                {rows.map((row, i) => (
                  <motion.div
                    key={`${challenge.id}-${row.name}-${i}`}
                    layout
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={cn(
                      "rounded-lg border px-2 py-1.5",
                      row.isYou ? "border-primary/40 bg-primary/[0.07]" : "border-line/50 bg-base/25",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-extrabold",
                          i === 0 ? "bg-gold text-base" : "bg-white/[0.06] text-muted",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-base"
                        style={{ background: `hsl(${row.hue} 55% 45%)` }}
                      >
                        {initials(row.name)}
                      </span>
                      <span className={cn("flex-1 truncate text-[11px] font-semibold", row.isYou ? "text-primary" : "text-ink")}>
                        {row.isYou ? "You" : row.name}
                      </span>
                      <span className="text-[10px] font-bold text-ink">{row.savedPct}%</span>
                    </div>
                    <Progress value={row.savedPct} max={100} size="xs" className="mt-1.5" tone={row.isYou ? "primary" : "muted"} />
                  </motion.div>
                ))}
              </div>

              {!joined ? (
                <p className="mt-2 flex items-start gap-1 text-[9px] leading-relaxed text-muted">
                  <Lock className="mt-0.5 h-2.5 w-2.5 shrink-0" /> Join to add your share of budget set aside to the board.
                </p>
              ) : null}

              <Button
                size="sm"
                variant={joined ? "secondary" : "primary"}
                className="mt-auto w-full pt-1.5"
                onClick={() => join(challenge)}
                icon={joined ? <Check className="h-3.5 w-3.5" /> : <Trophy className="h-3.5 w-3.5" />}
              >
                {joined ? "Leave challenge" : "Join challenge"}
              </Button>
            </Card>
          );
        })}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-line/60 bg-base/30 p-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#93C5FD]" />
        <p className="text-[10px] leading-relaxed text-muted">
          Demo limitation: challenges and participants are illustrative and stored locally. There is no social
          backend in this build, so no real invitations are sent and no private financial data leaves your browser.
        </p>
      </div>
    </div>
  );
}
