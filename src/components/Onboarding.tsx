import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Building2, ReceiptText, Sparkles, Target, TrendingUp } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useSpendly } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { getLevelInfo } from "@/lib/config";
import { cn, formatINR } from "@/lib/utils";

const STEPS = [
  {
    icon: ReceiptText,
    title: "Log money like it's a game",
    body: "Add an expense in seconds. Every valid entry earns XP and moves your level bar forward — no spreadsheets required.",
    accent: "text-primary bg-primary/10 border-primary/30",
  },
  {
    icon: Target,
    title: "Quests turn habits into rewards",
    body: "Daily and weekly quests reward staying under budget, tracking consistently and hitting savings goals. Claim coins once you complete them.",
    accent: "text-gold bg-gold/10 border-gold/30",
  },
  {
    icon: Building2,
    title: "Build a city with your wins",
    body: "Spend earned coins on buildings, upgrades and decorations. Your skyline is a visual record of every smart financial decision.",
    accent: "text-[#93C5FD] bg-[#60A5FA]/10 border-[#60A5FA]/30",
  },
];

export function Onboarding() {
  const { state, completeOnboarding } = useSpendly();
  const { demo } = useAuth();
  const [step, setStep] = useState(0);

  if (state.onboarded) return null;

  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];
  const Icon = current.icon;

  return (
    <Modal
      open
      onClose={completeOnboarding}
      title="Welcome to BrokeNoMore"
      description={
        demo
          ? "A quick tour of your demo city — everything here is illustrative and fully interactive."
          : "A quick tour of BrokeNoMore — your account, your city, your rules."
      }
      size="md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={completeOnboarding}
            className="text-xs font-semibold text-muted transition hover:text-ink"
          >
            Skip tour
          </button>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className={cn("h-1.5 rounded-full transition-all", i === step ? "w-5 bg-primary" : "w-1.5 bg-line")}
                />
              ))}
            </div>
            <Button
              size="sm"
              onClick={() => (isLast ? completeOnboarding() : setStep(step + 1))}
              icon={isLast ? <Sparkles className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
            >
              {isLast ? "Enter my city" : "Next"}
            </Button>
          </div>
        </div>
      }
    >
      <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
        <div className={cn("mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border", current.accent)}>
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-extrabold tracking-tight text-ink">{current.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{current.body}</p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            { k: "Budget", v: formatINR(state.monthlyBudget) },
            { k: "Coins", v: state.profile.coins.toLocaleString("en-IN") },
            { k: "Level", v: String(getLevelInfo(state.profile.xp).level) },
          ].map((s) => (
            <div key={s.k} className="rounded-xl border border-line/70 bg-base/40 p-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-muted">{s.k}</p>
              <p className="num mt-0.5 text-sm text-ink">{s.v}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          {demo
            ? "Demo data lives in your browser only. Use Settings → Reset demo whenever you want a clean slate."
            : "Your records are saved to your account. Change the budget or reset your data any time in Settings."}
        </p>
      </motion.div>
    </Modal>
  );
}
