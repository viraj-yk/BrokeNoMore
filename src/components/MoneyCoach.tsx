import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CircleAlert,
  CircleDollarSign,
  Info,
  Lightbulb,
  RotateCcw,
  Send,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useSpendly } from "@/lib/store";
import { coachInsights } from "@/lib/selectors";
import type { InsightTone } from "@/lib/insights";
import { cn, formatDate, todayISO } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { buildCoachContext } from "@/lib/coach-context";
import {
  CoachError,
  getCoachStatus,
  sendCoachMessage,
  type CoachMessage,
  type CoachStatus,
} from "@/lib/coach-api";

const TONES: Record<InsightTone, { border: string; chip: string; icon: string }> = {
  positive: { border: "border-primary/25", chip: "bg-primary/10 text-primary", icon: "text-primary" },
  warning: { border: "border-coral/30", chip: "bg-coral/10 text-coral", icon: "text-coral" },
  neutral: { border: "border-line", chip: "bg-white/5 text-muted", icon: "text-[#93C5FD]" },
  idea: { border: "border-gold/25", chip: "bg-gold/10 text-gold", icon: "text-gold" },
};

const SUGGESTIONS = [
  "Where am I spending the most?",
  "How much of my budget remains?",
  "How can I save more this month?",
  "Explain my spending trends",
  "Which subscriptions should I review?",
];

export function MoneyCoach({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useSpendly();
  const context = useMemo(() => buildCoachContext(state), [state]);
  const insights = useMemo(() => coachInsights(state), [state]);

  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<CoachStatus | null>(null);
  const [outcome, setOutcome] = useState<"ok" | "error" | null>(null);
  const [showInsights, setShowInsights] = useState(false);
  // Free UnoRouter models allow about one request a minute. A countdown stops
  // the user from sending a request that will only fail again.
  const [cooldown, setCooldown] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getCoachStatus().then((next) => {
      if (!active) return;
      setStatus(next);
      if (!next.configured) setShowInsights(true);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 250);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading, error, showInsights]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const configured = status?.configured !== false;

  const runRequest = useCallback(
    async (history: CoachMessage[]) => {
      setError(null);
      setLoading(true);
      try {
        const { reply } = await sendCoachMessage(history, context);
        setMessages([...history, { role: "assistant", content: reply }]);
        setOutcome("ok");
        setCooldown(0);
      } catch (err) {
        setOutcome("error");
        setError(
          err instanceof CoachError
            ? err.message
            : "The coach is unavailable right now. Your expenses and analytics are unaffected.",
        );
        if (err instanceof CoachError && err.code === "provider_rate_limited") {
          setCooldown(60);
        }
        setShowInsights(true);
      } finally {
        setLoading(false);
      }
    },
    [context],
  );

  const send = (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading || !configured || cooldown > 0) return;
    const history: CoachMessage[] = [...messages, { role: "user", content }];
    setMessages(history);
    setInput("");
    void runRequest(history);
  };

  const retry = () => {
    if (loading || cooldown > 0 || messages.length === 0) return;
    const lastUserIndex = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIndex === -1) return;
    void runRequest(messages.slice(0, messages.length - lastUserIndex));
  };

  const reset = () => {
    setMessages([]);
    setError(null);
    setInput("");
    setCooldown(0);
    inputRef.current?.focus();
  };

  /** Four distinct states: checking, not configured, configured-but-untested, unavailable. */
  const connection = (() => {
    if (status === null) {
      return { label: "Checking AI…", tone: "muted" as const };
    }
    if (!status.configured) {
      return { label: "Offline insights", tone: "warning" as const };
    }
    if (outcome === "error") {
      return { label: "AI unavailable", tone: "danger" as const };
    }
    if (outcome === "ok") {
      return { label: "UnoRouter AI", tone: "ok" as const };
    }
    return { label: "AI configured · not tested", tone: "idle" as const };
  })();

  const connectionStyles = {
    ok: "border-primary/30 bg-primary/10 text-primary",
    idle: "border-[#93C5FD]/30 bg-[#93C5FD]/10 text-[#93C5FD]",
    warning: "border-gold/30 bg-gold/10 text-gold",
    danger: "border-coral/30 bg-coral/10 text-coral",
    muted: "border-line bg-white/5 text-muted",
  } as const;
  const dotStyles = {
    ok: "bg-primary",
    idle: "bg-[#93C5FD]",
    warning: "bg-gold",
    danger: "bg-coral",
    muted: "bg-muted",
  } as const;

  const greeting = `Hi${
    state.profile.name ? `, ${state.profile.name.split(" ")[0]}` : ""
  } — I'm your AI money coach. This month you've spent ${context.month.spent} of ${
    context.month.budget
  } and ${context.month.remaining} is left. Ask me anything about your spending.`;

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-label="Close money coach"
            className="fixed inset-0 z-[70] bg-[#020617]/70 backdrop-blur-sm"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="AI money coach"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-[430px] flex-col border-l border-line bg-base shadow-2xl"
          >
            <div className="border-b border-line/70 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-ink">Money coach</h2>
                    <p className="text-[10px] text-muted">Ask about your own spending data</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={reset}
                    aria-label="Start a new conversation"
                    disabled={messages.length === 0 && !error}
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close money coach">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold",
                    connectionStyles[connection.tone],
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", dotStyles[connection.tone])} />
                  {connection.label}
                </span>
                {configured && status?.model ? (
                  <span className="rounded-full border border-line/70 px-2 py-0.5 text-[10px] text-muted">
                    {status.model}
                  </span>
                ) : null}
              </div>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              <div className="flex gap-2">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  <Sparkles className="h-3 w-3" />
                </span>
                <div className="rounded-xl rounded-tl-sm border border-line bg-panel/70 px-3 py-2.5 text-[11px] leading-relaxed text-ink">
                  {greeting}
                  <p className="mt-1.5 text-[10px] text-muted">
                    Figures come from your {context.totals.recordedExpenses} recorded expenses, in{" "}
                    {context.currency.code}.
                  </p>
                </div>
              </div>

              {messages.length === 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SUGGESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => send(question)}
                      disabled={!configured || loading || cooldown > 0 || status === null}
                      className="rounded-full border border-line bg-panel/60 px-2.5 py-1.5 text-[10px] font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              ) : null}

              {messages.map((message, index) =>
                message.role === "user" ? (
                  <div key={index} className="flex justify-end">
                    <div className="max-w-[85%] rounded-xl rounded-tr-sm border border-primary/30 bg-primary/15 px-3 py-2 text-[11px] leading-relaxed text-ink">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={index} className="flex gap-2">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                      <Sparkles className="h-3 w-3" />
                    </span>
                    <div className="max-w-[85%] whitespace-pre-wrap rounded-xl rounded-tl-sm border border-line bg-panel/70 px-3 py-2.5 text-[11px] leading-relaxed text-ink">
                      {message.content}
                      <p className="mt-1.5 border-t border-line/50 pt-1.5 text-[9px] uppercase tracking-wider text-muted">
                        AI suggestion
                      </p>
                    </div>
                  </div>
                ),
              )}

              {loading ? (
                <div className="flex gap-2" aria-live="polite">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <div className="flex items-center gap-1 rounded-xl rounded-tl-sm border border-line bg-panel/70 px-3 py-3">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-1.5 w-1.5 rounded-full bg-primary"
                        animate={{ opacity: [0.25, 1, 0.25] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.15 }}
                      />
                    ))}
                    <span className="sr-only">Coach is thinking</span>
                  </div>
                </div>
              ) : null}

              {error ? (
                <div className="rounded-xl border border-coral/30 bg-coral/10 p-3">
                  <div className="flex items-start gap-2">
                    <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coral" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-ink">Coach unavailable</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{error}</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-muted">
                        Your expense tracking, budgets and analytics keep working. Rule-based insights are
                        shown below.
                      </p>
                      {cooldown > 0 ? (
                        <p className="mt-1 text-[10px] font-semibold text-gold" aria-live="polite">
                          This free model allows about one message a minute. Try again in {cooldown}s.
                        </p>
                      ) : null}
                      <button
                        type="button"
                        onClick={retry}
                        disabled={loading || cooldown > 0}
                        className="mt-2 rounded-md border border-line bg-base/60 px-2 py-1 text-[10px] font-semibold text-ink hover:border-coral/40 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {cooldown > 0 ? `Try again in ${cooldown}s` : "Try again"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {showInsights ? (
                <div className="space-y-3 border-t border-line/60 pt-3">
                  <div className="flex items-start gap-2 rounded-lg border border-line/70 bg-panel/50 px-3 py-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#93C5FD]" />
                    <p className="text-[10px] leading-relaxed text-muted">
                      <span className="font-semibold text-ink">Computed locally.</span> These insights use only
                      your recorded expenses — no AI model is involved.
                    </p>
                  </div>
                  {insights.map((insight) => {
                    const tone = TONES[insight.tone];
                    return (
                      <article key={insight.id} className={cn("rounded-xl border bg-panel/70 p-3.5", tone.border)}>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-[12px] font-bold leading-snug text-ink">{insight.title}</h3>
                          {insight.metric ? (
                            <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold", tone.chip)}>
                              {insight.metric}
                            </span>
                          ) : (
                            <TrendingUp className={cn("h-4 w-4 shrink-0", tone.icon)} />
                          )}
                        </div>
                        <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{insight.detail}</p>
                        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-base/50 px-2 py-1.5 text-[10px] leading-relaxed text-muted">
                          <Lightbulb className={cn("mt-0.5 h-3 w-3 shrink-0", tone.icon)} />
                          {insight.suggestion}
                        </p>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowInsights(true)}
                  className="w-full rounded-lg border border-line/70 bg-panel/40 px-3 py-2 text-[10px] font-semibold text-muted hover:text-ink"
                >
                  Show rule-based insights
                </button>
              )}
            </div>

            <div className="border-t border-line/70 px-4 py-3">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  send();
                }}
                className="flex items-end gap-2"
              >
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  disabled={!configured || loading}
                  maxLength={1000}
                  placeholder={configured ? "Ask about your spending…" : "AI coaching is not configured"}
                  aria-label="Message the money coach"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-panel/70 px-3 text-[12px] text-ink placeholder:text-muted/70 focus:border-primary/50 focus:outline-none disabled:opacity-60"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!configured || loading || cooldown > 0 || !input.trim()}
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </form>
              <p className="mt-2 text-[9px] leading-relaxed text-muted">
                Educational guidance, not financial advice. Totals are calculated by BrokeNoMore, not the AI.
              </p>
              <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CircleDollarSign className="h-3.5 w-3.5 text-primary" />
                  {context.month.transactionsThisMonth} transactions this month
                </span>
                <span>Updated {formatDate(todayISO(), "medium")}</span>
              </div>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
