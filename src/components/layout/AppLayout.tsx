import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  ChevronRight,
  Coins,
  Flame,
  Gift,
  LogOut,
  Settings,
  Sparkles,
  UserRound,
  Zap,
} from "lucide-react";
import { MAIN_NAV, MOBILE_NAV, PAGE_TITLES, SECONDARY_NAV } from "@/lib/nav";
import { useSpendly } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { getLevelInfo } from "@/lib/config";
import { unreadNotifications } from "@/lib/selectors";
import { cn, initials } from "@/lib/utils";
import { Progress } from "@/components/ui/Progress";
import { Tooltip } from "@/components/ui/Extras";
import { NotificationsPanel } from "./NotificationsPanel";
import { CurrencyPicker } from "@/components/ui/CurrencyPicker";
import { Onboarding } from "@/components/Onboarding";
import { LevelUpCelebration } from "@/components/LevelUpCelebration";
import { AppModalsProvider, useAppModals } from "@/components/AppModals";

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src="/logo-mark.png"
        alt={compact ? "BrokeNoMore" : ""}
        width={256}
        height={256}
        draggable={false}
        className={cn("shrink-0 select-none object-contain", compact ? "h-9 w-9" : "h-9 w-9")}
      />
      {!compact ? (
        <p className="min-w-0 whitespace-nowrap font-display text-[17px] font-extrabold leading-none tracking-tight text-ink">
          BrokeNoMore
        </p>
      ) : null}
    </div>
  );
}

function Sidebar() {
  const { state } = useSpendly();
  const { demo } = useAuth();
  const info = getLevelInfo(state.profile.xp);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[258px] flex-col border-r border-line/70 bg-base-deep/95 px-4 pb-4 pt-5 backdrop-blur lg:flex">
      <div className="px-1.5">
        <Logo />
      </div>

      <p className="mb-2 mt-7 px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted/70">Workspace</p>
      <nav aria-label="Main navigation" className="space-y-1">
        {MAIN_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all",
                isActive
                  ? "bg-primary/10 text-ink"
                  : "text-muted hover:bg-white/[0.04] hover:text-ink",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-primary"
                  />
                ) : null}
                <item.icon className={cn("h-[18px] w-[18px]", isActive ? "text-primary" : "text-muted group-hover:text-ink")} />
                <span className="flex-1">{item.label}</span>
                {item.label === "Rewards" ? (
                  <span className="rounded-md bg-gold/10 px-1.5 py-0.5 text-[9px] font-bold text-gold">
                    {state.profile.coins}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <p className="mb-2 mt-5 px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted/70">More</p>
      <nav aria-label="Secondary navigation" className="space-y-1">
        {SECONDARY_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all",
                isActive ? "bg-white/[0.06] text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink",
              )
            }
          >
            <item.icon className="h-[17px] w-[17px]" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto">
        <div className="mb-3 rounded-xl border border-line/70 bg-panel/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Level {info.level}</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-gold">
              <Coins className="h-3 w-3" /> {state.profile.coins.toLocaleString("en-IN")}
            </span>
          </div>
          <Progress value={info.current} max={info.needed} size="xs" className="mt-2" ariaLabel="XP progress" />
          <p className="mt-1.5 text-[10px] text-muted">
            {info.current} / {info.needed} XP to level {info.level + 1}
          </p>
          <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-coral">
              <Flame className="h-3 w-3" /> {state.streak.count}-day streak
            </span>
            <span className="rounded-md border border-gold/25 bg-gold/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold">
              {demo ? "Demo mode" : "Private"}
            </span>
          </div>
        </div>

        <NavLink
          to="/app/profile"
          className="flex items-center gap-2.5 rounded-xl border border-line/70 bg-panel/50 p-2.5 transition hover:border-primary/30 hover:bg-panel"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary/80 to-[#0d9488] text-[12px] font-extrabold text-base">
            {initials(state.profile.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-bold text-ink">{state.profile.name}</span>
            <span className="block truncate text-[10px] text-muted">
              {demo ? "Demo account" : "Personal account"} · Level {info.level}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted" />
        </NavLink>
      </div>
    </aside>
  );
}

function CoinChip({ coins }: { coins: number }) {
  const previous = useRef(coins);
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    if (coins > previous.current) {
      setDelta(coins - previous.current);
      const t = window.setTimeout(() => setDelta(null), 1800);
      previous.current = coins;
      return () => window.clearTimeout(t);
    }
    previous.current = coins;
  }, [coins]);

  return (
    <div className="relative">
      <Tooltip label="Coins unlock buildings, upgrades and decorations">
        <span className="flex h-9 items-center gap-1.5 rounded-xl border border-gold/25 bg-gold/[0.08] px-2.5 text-xs font-bold text-gold">
          <Coins className="h-3.5 w-3.5" />
          {coins.toLocaleString("en-IN")}
        </span>
      </Tooltip>
      <AnimatePresence>
        {delta ? (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: -18 }}
            exit={{ opacity: 0, y: -30 }}
            className="pointer-events-none absolute -right-1 top-0 text-[11px] font-extrabold text-gold"
          >
            +{delta}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function TopBar({ onOpenNotifications }: { onOpenNotifications: () => void }) {
  const { state } = useSpendly();
  const { demo, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };
  const { openCoach } = useAppModals();
  const location = useLocation();
  const info = getLevelInfo(state.profile.xp);
  const unread = unreadNotifications(state);
  const page = PAGE_TITLES[location.pathname] ?? { title: "BrokeNoMore", subtitle: "" };
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-base/85 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="lg:hidden">
            <Logo compact />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-extrabold tracking-tight text-ink sm:text-lg">{page.title}</h1>
            <p className="hidden truncate text-[11px] text-muted sm:block">{page.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Tooltip label={`${info.current}/${info.needed} XP this level`} side="bottom">
            <span className="hidden h-9 items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.08] px-2.5 sm:flex">
              <Zap className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold text-ink">Lv {info.level}</span>
              <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-base/80 md:block">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${info.pct}%` }} />
              </span>
            </span>
          </Tooltip>

          <CoinChip coins={state.profile.coins} />

          <CurrencyPicker compact />

          <button
            onClick={openCoach}
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-line bg-white/[0.04] px-2.5 text-[11px] font-semibold text-ink transition hover:border-primary/40 hover:text-primary md:flex"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Money coach
          </button>

          <div className="relative">
            <button
              onClick={onOpenNotifications}
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-muted transition hover:text-ink"
            >
              <Bell className="h-4 w-4" />
              {unread ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[9px] font-extrabold text-base ring-2 ring-base">
                  {unread}
                </span>
              ) : null}
            </button>
          </div>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Account menu"
              aria-expanded={menuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary/80 to-[#0d9488] text-[11px] font-extrabold text-base ring-2 ring-line transition hover:ring-primary/50"
            >
              {initials(state.profile.name)}
            </button>
            <AnimatePresence>
              {menuOpen ? (
                <>
                  <button className="fixed inset-0 z-40 cursor-default" aria-hidden="true" tabIndex={-1} onClick={() => setMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-xl border border-line bg-panel p-1.5 shadow-2xl"
                  >
                    <div className="px-2.5 py-2">
                      <p className="text-xs font-bold text-ink">{state.profile.name}</p>
                      <p className="text-[10px] text-muted">{state.profile.email}</p>
                    </div>
                    <div className="my-1 h-px bg-line/60" />
                    <NavLink to="/app/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted hover:bg-white/5 hover:text-ink">
                      <UserRound className="h-3.5 w-3.5" /> Profile & achievements
                    </NavLink>
                    <NavLink to="/app/rewards" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted hover:bg-white/5 hover:text-ink">
                      <Gift className="h-3.5 w-3.5" /> Rewards
                    </NavLink>
                    <NavLink to="/app/settings" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted hover:bg-white/5 hover:text-ink">
                      <Settings className="h-3.5 w-3.5" /> Settings
                    </NavLink>
                    <div className="my-1 h-px bg-line/60" />
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        void signOut();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-muted hover:bg-coral/10 hover:text-coral"
                    >
                      <LogOut className="h-3.5 w-3.5" /> {demo ? "Exit demo" : "Sign out"}
                    </button>
                  </motion.div>
                </>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-base-deep/95 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 6px)" }}
    >
      <div className="grid grid-cols-6 px-1 pt-1.5">
        {MOBILE_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center gap-1 rounded-lg py-1.5 text-[9px] font-semibold transition",
                isActive ? "text-primary" : "text-muted",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className={cn("flex h-7 w-9 items-center justify-center rounded-lg", isActive && "bg-primary/12")}>
                  <item.icon className="h-[17px] w-[17px]" />
                </span>
                {item.shortLabel ?? item.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function AppShell() {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { demo } = useAuth();
  const location = useLocation();
  const { openAddExpense } = useAppModals();

  return (
    <div className="min-h-screen bg-base">
      <Sidebar />
      <div className="flex min-h-screen flex-col lg:pl-[258px]">
        {demo ? (
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 border-b border-gold/20 bg-gold/10 px-4 py-1.5 text-[11px] font-semibold text-gold">
            <span>Demo mode — changes stay in this browser only.</span>
            <Link to="/register" className="underline underline-offset-2 hover:text-ink">
              Create a free account
            </Link>
          </div>
        ) : null}
        <div className="relative">
          <TopBar onOpenNotifications={() => setNotificationsOpen((v) => !v)} />
          <div className="absolute right-4 top-16 z-40 sm:right-6 lg:right-8">
            <NotificationsPanel open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
          </div>
        </div>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <button
        onClick={() => openAddExpense()}
        aria-label="Add expense"
        className="fixed bottom-[86px] right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-base shadow-[0_10px_30px_-6px_rgba(34,197,94,0.6)] transition active:scale-95 lg:hidden"
      >
        <span className="text-2xl font-bold leading-none">+</span>
      </button>

      <MobileNav />
      <Onboarding />
      <LevelUpCelebration />
    </div>
  );
}

export function AppLayout() {
  return (
    <AppModalsProvider>
      <AppShell />
    </AppModalsProvider>
  );
}
