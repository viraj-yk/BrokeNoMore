import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarCheck,
  ChartPie,
  Check,
  Coins,
  Flame,
  LayoutDashboard,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { BUILDINGS, BUILDING_MAP } from "@/lib/config";
import { formatINR, pct } from "@/lib/utils";
import { CityView } from "@/components/city/CityView";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Extras";
import { Progress } from "@/components/ui/Progress";
import { CategoryDonut } from "@/components/charts/CategoryDonut";
import { TrendChart } from "@/components/charts/TrendChart";
import { CategoryIcon } from "@/components/icons";

const PREVIEW_LEVELS: Record<string, number> = {
  "starter-home": 3,
  "green-park": 2,
  "coffee-shop": 2,
  library: 2,
  "shopping-center": 1,
  "community-center": 1,
  "eco-tower": 1,
  "finance-hub": 0,
};

const PREVIEW_DECORATIONS = ["tree", "tree", "tree", "lamp", "lamp", "fountain", "bench", "flowers", "statue"];

const SAMPLE_CATEGORIES = [
  { id: "food" as const, label: "Food", color: "#FB7185", value: 2480, percentage: 21 },
  { id: "shopping" as const, label: "Shopping", color: "#FACC15", value: 3500, percentage: 29 },
  { id: "bills" as const, label: "Bills", color: "#22C55E", value: 2659, percentage: 22 },
  { id: "transport" as const, label: "Transport", color: "#60A5FA", value: 700, percentage: 6 },
  { id: "entertainment" as const, label: "Entertainment", color: "#A78BFA", value: 1279, percentage: 11 },
  { id: "other" as const, label: "Other", color: "#94A3B8", value: 1332, percentage: 11 },
];

const SAMPLE_TREND = [
  { label: "Jul", total: 18200 },
  { label: "Aug", total: 16400 },
  { label: "Sep", total: 19800 },
  { label: "Oct", total: 15900 },
  { label: "Nov", total: 17650 },
  { label: "Dec", total: 12450 },
];

const fadeUp = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-line/50 bg-base/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/logo-mark.png"
            alt=""
            width={256}
            height={256}
            draggable={false}
            className="h-9 w-9 shrink-0 select-none object-contain"
          />
          <span className="whitespace-nowrap font-display text-lg font-extrabold tracking-tight">
            BrokeNoMore
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-[13px] font-semibold text-muted md:flex">
          <a href="#how" className="transition hover:text-ink">How it works</a>
          <a href="#city" className="transition hover:text-ink">City</a>
          <a href="#rewards" className="transition hover:text-ink">Rewards</a>
          <a href="#analytics" className="transition hover:text-ink">Analytics</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/app/dashboard" className="hidden text-[13px] font-semibold text-muted transition hover:text-ink sm:block">
            Open demo
          </Link>
          <Link to="/app/dashboard">
            <Button size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>
              Try Demo
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const [selected, setSelected] = useState<string | null>(null);
  const selectedDef = selected ? BUILDING_MAP[selected] : null;

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-noise" />
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/10 blur-[110px]" />
      <div className="pointer-events-none absolute right-0 top-40 h-72 w-72 rounded-full bg-gold/[0.07] blur-[120px]" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.02fr_1fr] lg:items-center lg:gap-8 lg:pb-24">
        <div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Pill tone="primary" icon={<Sparkles className="h-3 w-3" />}>
              Gamified personal finance · demo inside
            </Pill>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className="mt-5 font-display text-[42px] font-extrabold leading-[1.03] tracking-[-0.03em] text-ink sm:text-[56px] lg:text-[62px]"
          >
            Spend smart.
            <br />
            <span className="bg-gradient-to-r from-primary via-[#4ade80] to-[#a3e635] bg-clip-text text-transparent">
              Build your world.
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12 }}
            className="mt-5 max-w-[520px] text-[15px] leading-relaxed text-muted"
          >
            Your money habits shape your city. Track expenses, complete quests, earn rewards and build a world
            that grows with every smart financial decision.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18 }}
            className="mt-7 flex flex-wrap items-center gap-3"
          >
            <Link to="/app/dashboard">
              <Button size="lg" icon={<LayoutDashboard className="h-4 w-4" />}>
                Try Demo
              </Button>
            </Link>
            <a href="#how">
              <Button size="lg" variant="secondary" icon={<ArrowRight className="h-4 w-4" />}>
                Explore Features
              </Button>
            </a>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium text-muted"
          >
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" /> No sign-up needed</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" /> Real interactive demo</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-primary" /> Data stays in your browser</span>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="relative"
        >
          <div className="relative rounded-[22px] border border-line/80 bg-panel/70 p-2 shadow-2xl">
            <CityView
              levels={PREVIEW_LEVELS}
              decorations={PREVIEW_DECORATIONS}
              selectedId={selected}
              onSelect={(id) => setSelected((prev) => (prev === id ? null : id))}
              floating
              autoRotate
              className="h-[340px] sm:h-[420px] lg:h-[460px]"
            />
            <div className="pointer-events-none absolute right-4 top-4 flex flex-col items-end gap-2">
              <span className="flex items-center gap-1.5 rounded-lg border border-line/70 bg-base/85 px-2.5 py-1.5 text-[11px] font-bold text-ink backdrop-blur">
                <Zap className="h-3.5 w-3.5 text-primary" /> Level 4
              </span>
              <span className="flex items-center gap-1.5 rounded-lg border border-gold/30 bg-base/85 px-2.5 py-1.5 text-[11px] font-bold text-gold backdrop-blur">
                <Coins className="h-3.5 w-3.5" /> 850
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-2">
              <div className="rounded-xl border border-line/70 bg-base/85 px-3 py-2 backdrop-blur">
                <p className="text-[9px] font-bold uppercase tracking-wider text-muted">Remaining budget</p>
                <p className="num mt-0.5 text-lg text-ink">{formatINR(7550)}</p>
                <Progress value={62} size="xs" className="mt-1.5 w-28" />
              </div>
              <div className="rounded-xl border border-primary/30 bg-base/85 px-3 py-2 backdrop-blur">
                <p className="flex items-center gap-1.5 text-[10px] font-bold text-primary">
                  <Target className="h-3 w-3" /> Quest complete
                </p>
                <p className="mt-0.5 text-[10px] text-muted">+20 XP · +10 coins</p>
              </div>
            </div>
            {selectedDef ? (
              <div className="absolute left-4 top-4 max-w-[190px] rounded-lg border border-gold/30 bg-base/90 px-3 py-2 backdrop-blur">
                <p className="text-[10px] font-bold text-gold">{selectedDef.name}</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{selectedDef.description}</p>
              </div>
            ) : null}
          </div>
          <p className="mt-2 text-center text-[10px] text-muted">Drag to orbit · click a building</p>
        </motion.div>
      </div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string }) {
  return (
    <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
      <p className="eyebrow text-primary">{eyebrow}</p>
      <h2 className="mt-2 font-display text-[28px] font-extrabold tracking-tight text-ink sm:text-[34px]">{title}</h2>
      {body ? <p className="mt-3 text-sm leading-relaxed text-muted">{body}</p> : null}
    </motion.div>
  );
}

const STEPS = [
  {
    icon: ReceiptText,
    step: "01",
    title: "Log your spending",
    body: "Add an expense in seconds. Choose a category, confirm the amount and your budget updates instantly.",
  },
  {
    icon: Target,
    step: "02",
    title: "Complete money quests",
    body: "Daily and weekly quests reward tracking, staying under budget and moving money into savings.",
  },
  {
    icon: Building2,
    step: "03",
    title: "Grow your city",
    body: "Spend coins on homes, parks, libraries and towers. Every smart decision leaves a mark on the skyline.",
  },
];

export default function Landing() {
  const [citySelection, setCitySelection] = useState<string | null>("eco-tower");
  const selectedDef = citySelection ? BUILDING_MAP[citySelection] : null;

  return (
    <div className="min-h-screen bg-base text-ink">
      <Nav />
      <Hero />

      {/* social proof strip */}
      <div className="border-y border-line/50 bg-base-deep/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-4 text-[11px] font-semibold text-muted sm:px-6">
          <span className="inline-flex items-center gap-1.5"><ReceiptText className="h-3.5 w-3.5 text-primary" /> Track in seconds</span>
          <span className="inline-flex items-center gap-1.5"><Flame className="h-3.5 w-3.5 text-coral" /> Streaks that stick</span>
          <span className="inline-flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-gold" /> Badges worth earning</span>
          <span className="inline-flex items-center gap-1.5"><ChartPie className="h-3.5 w-3.5 text-[#60A5FA]" /> Analytics from real data</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Private by default</span>
        </div>
      </div>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          eyebrow="How BrokeNoMore works"
          title="A finance app that feels like a game"
          body="The loop is simple: log, earn, build. Everything you do in the app has a visible consequence in your city."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <motion.div
              key={s.step}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.08 }}
              className="surface relative overflow-hidden p-6"
            >
              <span className="num absolute right-4 top-3 text-4xl text-line/60">{s.step}</span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <s.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-bold text-ink">{s.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{s.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Interactive city */}
      <section id="city" className="border-y border-line/40 bg-base-deep/40 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <motion.div {...fadeUp} className="overflow-hidden rounded-[22px] border border-line bg-panel/60 p-2">
              <CityView
                levels={PREVIEW_LEVELS}
                decorations={PREVIEW_DECORATIONS}
                selectedId={citySelection}
                onSelect={(id) => setCitySelection(id)}
                autoRotate
                className="h-[330px] sm:h-[420px]"
              />
            </motion.div>
            <div>
              <motion.div {...fadeUp}>
                <p className="eyebrow text-primary">Interactive city preview</p>
                <h2 className="mt-2 font-display text-[28px] font-extrabold tracking-tight sm:text-[34px]">
                  Your progress, rendered in 3D
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Buildings unlock with levels and coins. Upgrading a building changes how it looks, and every
                  decoration you place stays in your world.
                </p>
              </motion.div>
              {selectedDef ? (
                <motion.div
                  key={selectedDef.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-5 rounded-xl border border-line bg-panel/80 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-ink">{selectedDef.name}</p>
                    <Pill tone={(PREVIEW_LEVELS[selectedDef.id] ?? 0) > 0 ? "primary" : "muted"}>
                      {(PREVIEW_LEVELS[selectedDef.id] ?? 0) > 0
                        ? `Level ${PREVIEW_LEVELS[selectedDef.id]}`
                        : `Needs level ${selectedDef.requiredLevel}`}
                    </Pill>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{selectedDef.description}</p>
                </motion.div>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-2">
                {["Starter Home", "Green Park", "Coffee Shop", "Library", "Eco Tower"].map((name) => (
                  <button
                    key={name}
                    onClick={() => {
                      const def = BUILDINGS.find((b) => b.name === name);
                      if (def) setCitySelection(def.id);
                    }}
                    className="rounded-full border border-line bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:border-primary/40 hover:text-primary"
                  >
                    {name}
                  </button>
                ))}
              </div>
              <Link to="/app/city" className="mt-5 inline-block">
                <Button variant="ghost" size="sm" className="px-0" icon={<ArrowUpRight className="h-3.5 w-3.5" />}>
                  Explore the full city builder
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Gamification */}
      <section id="rewards" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          eyebrow="Gamification that means something"
          title="Rewards are earned, never decorative"
          body="XP, coins and streaks are driven by real actions and persisted so the progress is genuinely yours."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Zap, title: "XP that levels you", body: "Earn +10 XP per logged expense, +20 to +150 for quests.", tone: "text-primary bg-primary/10 border-primary/25" },
            { icon: Coins, title: "Coins that build", body: "Complete quests to earn coins. Spend them on buildings and upgrades.", tone: "text-gold bg-gold/10 border-gold/25" },
            { icon: Flame, title: "Streaks with grace", body: "Seven-day view, plus a streak freeze so one missed day doesn't reset you.", tone: "text-coral bg-coral/10 border-coral/25" },
            { icon: Trophy, title: "Badges to collect", body: "Seven achievements from First Save to City Architect.", tone: "text-[#93C5FD] bg-[#60A5FA]/10 border-[#60A5FA]/25" },
          ].map((f, i) => (
            <motion.div key={f.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.06 }} className="surface p-5">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${f.tone}`}>
                <f.icon className="h-4.5 w-4.5" style={{ height: 18, width: 18 }} />
              </span>
              <h3 className="mt-3 text-sm font-bold">{f.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{f.body}</p>
            </motion.div>
          ))}
        </div>

        <motion.div {...fadeUp} className="surface mt-4 grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.1fr]">
          <div>
            <p className="eyebrow">XP progress preview</p>
            <div className="mt-3 flex items-end justify-between">
              <span className="num text-3xl">Level 4</span>
              <span className="text-xs font-semibold text-muted">320 / 450 XP</span>
            </div>
            <Progress value={320} max={450} className="mt-2.5" />
            <p className="mt-2 text-[11px] text-muted">Next level unlocks the Community Center.</p>
          </div>
          <div>
            <p className="eyebrow">Daily streaks</p>
            <div className="mt-3 flex items-center justify-between gap-1">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <span
                  key={`${d}-${i}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-[11px] font-bold ${
                    i < 5 ? "border-primary/40 bg-primary/15 text-primary" : "border-line bg-white/[0.03] text-muted"
                  }`}
                >
                  {d}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">5 days active · 1 freeze available</p>
          </div>
          <div>
            <p className="eyebrow">Badge preview</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { n: "First Save", icon: Sparkles },
                { n: "7-Day Tracker", icon: CalendarCheck },
                { n: "Sport Tracker", icon: Star },
                { n: "Budget Master", icon: ShieldCheck },
              ].map((b, i) => (
                <span
                  key={b.n}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-semibold ${
                    i < 2 ? "border-gold/30 bg-gold/10 text-gold" : "border-line bg-white/[0.03] text-muted"
                  }`}
                >
                  <b.icon className="h-3 w-3" /> {b.n}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">Badges unlock from real milestones.</p>
          </div>
        </motion.div>
      </section>

      {/* Analytics */}
      <section id="analytics" className="border-y border-line/40 bg-base-deep/40 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="Analytics preview"
            title="Patterns you can actually act on"
            body="Charts are built from the same expense records you edit — not a separate, hardcoded dashboard."
          />
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
            <motion.div {...fadeUp} className="surface p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="eyebrow">Monthly spending</p>
                  <p className="num mt-1 text-2xl">{formatINR(12450)}</p>
                </div>
                <Pill tone="primary">Sample demo data</Pill>
              </div>
              <TrendChart data={SAMPLE_TREND} height={220} />
            </motion.div>
            <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.08 }} className="surface p-5">
              <p className="eyebrow">Spending by category</p>
              <CategoryDonut data={SAMPLE_CATEGORIES} total={12450} height={200} />
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {SAMPLE_CATEGORIES.slice(0, 4).map((c) => (
                  <span key={c.id} className="flex items-center gap-1.5 text-[10px] text-muted">
                    <CategoryIcon category={c.id} className="h-3 w-3" />
                    {c.label} <span className="ml-auto font-semibold text-ink">{c.percentage}%</span>
                  </span>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Goals & quests */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <motion.div {...fadeUp}>
            <p className="eyebrow text-gold">Goals & quests preview</p>
            <h2 className="mt-2 font-display text-[28px] font-extrabold tracking-tight sm:text-[34px]">
              Turn intentions into a checklist
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Savings goals show exactly what's left and by when. Quests break better habits into small,
              claimable wins — each reward can only be collected once.
            </p>
            <div className="mt-5 space-y-2">
              {[
                { label: "Track today's spending", xp: 20, done: true },
                { label: "Stay under today's limit", xp: 25, done: true },
                { label: `Save ${formatINR(500)} this week`, xp: 150, done: false },
              ].map((q) => (
                <div key={q.label} className="flex items-center gap-2.5 rounded-xl border border-line/70 bg-panel/60 px-3 py-2.5">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-md border ${q.done ? "border-primary/40 bg-primary/15 text-primary" : "border-line text-muted"}`}>
                    {q.done ? <Check className="h-3.5 w-3.5" /> : <Target className="h-3.5 w-3.5" />}
                  </span>
                  <span className="text-xs font-medium text-ink">{q.label}</span>
                  <span className="ml-auto text-[10px] font-bold text-gold">+{q.xp} XP</span>
                </div>
              ))}
            </div>
          </motion.div>
          <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.08 }} className="surface p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="eyebrow">Savings goal</p>
                <p className="mt-1 text-base font-bold">🎧 Noise-cancelling headphones</p>
              </div>
              <Pill tone="gold">{formatINR(1250)} saved</Pill>
            </div>
            <div className="mt-4">
              <div className="flex items-end justify-between">
                <span className="num text-3xl">{pct(1250, 2000).toFixed(0)}%</span>
                <span className="text-[11px] text-muted">{formatINR(750)} to go · 45 days left</span>
              </div>
              <Progress value={1250} max={2000} tone="gold" className="mt-2.5" />
            </div>
            <div className="mt-5 space-y-2 border-t border-line/60 pt-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-muted"><Flame className="h-3.5 w-3.5 text-coral" /> 5-day streak</span>
                <span className="font-semibold text-ink">Best: 12 days</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-muted"><BadgeCheck className="h-3.5 w-3.5 text-primary" /> Quests claimed</span>
                <span className="font-semibold text-ink">4 rewards</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-muted"><Coins className="h-3.5 w-3.5 text-gold" /> Coin balance</span>
                <span className="font-semibold text-gold">850 coins</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-16 sm:px-6 sm:pb-20">
        <motion.div
          {...fadeUp}
          className="relative mx-auto max-w-6xl overflow-hidden rounded-[24px] border border-primary/25 bg-gradient-to-br from-[#132e24] via-panel to-[#152a3d] px-6 py-10 text-center sm:px-12 sm:py-14"
        >
          <div className="pointer-events-none absolute inset-0 dot-grid opacity-30" />
          <div className="relative">
            <Pill tone="gold" icon={<Sparkles className="h-3 w-3" />}>No credit card. No sign-up.</Pill>
            <h2 className="mx-auto mt-4 max-w-xl font-display text-[28px] font-extrabold tracking-tight sm:text-[36px]">
              Your city is waiting to be built
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted">
              Step into Alex's demo account: {formatINR(20000)} budget, 5-day streak, 850 coins and a skyline ready for
              its next upgrade.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/app/dashboard">
                <Button size="lg" icon={<ArrowRight className="h-4 w-4" />}>Try the demo</Button>
              </Link>
              <Link to="/app/analytics">
                <Button size="lg" variant="secondary" icon={<ScanLine className="h-4 w-4" />}>See analytics</Button>
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-line/50 bg-base-deep/60">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-6">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-mark.png"
                alt=""
                width={256}
                height={256}
                draggable={false}
                className="h-8 w-8 shrink-0 select-none object-contain"
              />
              <span className="whitespace-nowrap font-display text-base font-extrabold">BrokeNoMore</span>
            </div>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted">
              Spend smart. Build your world. A demo financial world where every smart money decision leaves a
              mark on the skyline.
            </p>
            <p className="mt-3 text-[10px] text-muted/70">Demo information is illustrative. Data is stored in your browser.</p>
          </div>
          <div>
            <p className="eyebrow">Product</p>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              {[
                ["Dashboard", "/app/dashboard"],
                ["My City", "/app/city"],
                ["Analytics", "/app/analytics"],
                ["Goals & Quests", "/app/quests"],
              ].map(([label, to]) => (
                <li key={to}><Link to={to} className="transition hover:text-ink">{label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow">Explore</p>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              {[
                ["Rewards", "/app/rewards"],
                ["Friend Challenges", "/app/friends"],
                ["Money Tools", "/app/tools"],
                ["Settings", "/app/settings"],
              ].map(([label, to]) => (
                <li key={to}><Link to={to} className="transition hover:text-ink">{label}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-line/40 px-4 py-4 text-center text-[10px] text-muted/70 sm:px-6">
          © {new Date().getFullYear()} BrokeNoMore · Built as a fully interactive product demo
        </div>
      </footer>
    </div>
  );
}
