import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, HelpCircle, MessageCircle, ReceiptText, Sparkles } from "lucide-react";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Extras";
import { useAppModals } from "@/components/AppModals";

const FAQS = [
  {
    q: "How does BrokeNoMore decide how much XP and how many coins I earn?",
    a: "Logging a new expense awards +10 XP. Daily quests award between +15 and +25 XP, and weekly challenges award +100 to +150 XP. Completing quests also awards coins, which can only be claimed once per period. Level-ups add a 25-coin bonus.",
  },
  {
    q: "Do edits or duplicate submissions earn XP again?",
    a: "No. Each expense earns XP exactly once, keyed by its ID. Editing an expense updates your budget and analytics without paying out XP again, and quest rewards are locked to their period.",
  },
  {
    q: "What is a streak freeze?",
    a: "A streak freeze protects one missed day. You start with one. If you miss exactly one day, BrokeNoMore uses the freeze automatically (or via the button on the dashboard) so the streak continues instead of resetting.",
  },
  {
    q: "Can I spend more coins than I have?",
    a: "No. Every unlock, upgrade and decoration purchase checks the live coin balance and the building's level requirement before deducting anything. The balance can never go negative.",
  },
  {
    q: "Is the money coach an AI model?",
    a: "No. No AI API is configured in this build. The coach is a rule-based engine that analyses your own tracked expenses and clearly labels the panel as rule-based.",
  },
  {
    q: "Why can't the receipt scanner extract the total?",
    a: "No OCR service is configured, so the scanner shows an honest manual-entry fallback. You upload and preview the receipt, type the verified total and merchant, review, then save. Nothing is auto-saved from an unverified image.",
  },
  {
    q: "Is this demo data real?",
    a: "No. Alex Morgan, the expenses, challenges and participants are all illustrative. BrokeNoMore stores the demo in your browser's localStorage and never transmits it. Use Settings → Reset demo to start over.",
  },
  {
    q: "How are friend challenges ranked?",
    a: "By the percentage of each participant's own budget saved — never by the absolute amount. Exact budgets and income are never shown to other participants.",
  },
];

export default function Help() {
  const { openAddExpense, openCoach } = useAppModals();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Help & Guide</h1>
          <p className="mt-1 text-sm text-muted">Everything you need to get the most out of the demo.</p>
        </div>
        <Pill tone="muted" icon={<HelpCircle className="h-3 w-3" />}>Demo support</Pill>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <SectionHeader title="Frequently asked questions" subtitle="Tap a question to expand" icon={<MessageCircle className="h-4 w-4" />} />
          <div className="divide-y divide-line/50">
            {FAQS.map((faq, i) => {
              const isOpen = open === i;
              return (
                <div key={faq.q} className="py-1">
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
                  >
                    <span className="text-[12px] font-semibold text-ink">{faq.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen ? (
                    <p className="pb-3 pr-6 text-[11px] leading-relaxed text-muted">{faq.a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <SectionHeader title="Quick start" subtitle="The core loop in four steps" icon={<Sparkles className="h-4 w-4" />} />
            <ol className="space-y-2.5">
              {[
                "Log an expense with the Add expense modal.",
                "Claim completed daily quests for XP and coins.",
                "Open My City and unlock or upgrade a building.",
                "Check Analytics to see what changed in your spending.",
              ].map((step, i) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-[10px] font-bold text-primary">
                    {i + 1}
                  </span>
                  <span className="text-[11px] leading-relaxed text-muted">{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex gap-2">
              <Button size="sm" className="flex-1" onClick={() => openAddExpense()} icon={<ReceiptText className="h-3.5 w-3.5" />}>
                Log an expense
              </Button>
              <Button size="sm" variant="secondary" onClick={openCoach}>Money coach</Button>
            </div>
          </Card>

          <Card>
            <SectionHeader title="Where to find things" subtitle="A quick map of the app" />
            <ul className="space-y-1.5 text-[11px]">
              {[
                ["Dashboard", "Budget, streak, coins, city and recent activity", "/app/dashboard"],
                ["My City", "Building inventory, upgrades and decorations", "/app/city"],
                ["Expenses", "Search, filter, edit and delete transactions", "/app/expenses"],
                ["Analytics", "Category donut, spending trends and insights", "/app/analytics"],
                ["Goals & Quests", "Savings goals and claimable rewards", "/app/quests"],
                ["Rewards", "Coin collection and the full reward ledger", "/app/rewards"],
                ["Money Tools", "Bill splitting and subscription reminders", "/app/tools"],
                ["Friend Challenges", "Percentage-based demo leaderboards", "/app/friends"],
              ].map(([label, desc, to]) => (
                <li key={label} className="flex flex-wrap items-baseline gap-1.5 rounded-lg border border-line/50 bg-base/20 px-2.5 py-1.5">
                  <Link to={to} className="font-semibold text-primary hover:underline">{label}</Link>
                  <span className="text-muted">— {desc}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <p className="text-[11px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">Note:</span> BrokeNoMore is a product demo. The AI coach is
              rule-based, receipt extraction is manual until an OCR service is configured, and all data is
              illustrative and stored locally in your browser.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
