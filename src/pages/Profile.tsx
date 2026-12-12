import { Link } from "react-router-dom";
import { Coins, Flame, Settings, Sparkles, Target, Trophy, Wallet, Zap } from "lucide-react";
import { BADGES, BUILDINGS, badgeStats, getLevelInfo } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { savingsTotal, totalStats } from "@/lib/selectors";
import { cn, formatDate, formatINR, initials } from "@/lib/utils";
import { localizeMoneyText } from "@/lib/currency";
import { BadgeIcon, BuildingIcon } from "@/components/icons";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill, Tooltip } from "@/components/ui/Extras";
import { Progress } from "@/components/ui/Progress";

export default function Profile() {
  const { state } = useSpendly();
  const info = getLevelInfo(state.profile.xp);
  const stats = badgeStats(state);
  const totals = totalStats(state);
  const saved = savingsTotal(state);
  const unlocked = BADGES.filter((b) => b.check(stats));
  const ownedBuildings = BUILDINGS.filter((b) => (state.buildings[b.id] ?? 0) > 0);
  const claims = state.claimedQuests.slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Profile</h1>
          <p className="mt-1 text-sm text-muted">Your progress, achievements and the city you've built.</p>
        </div>
        <Link to="/app/settings">
          <Button size="sm" variant="secondary" icon={<Settings className="h-4 w-4" />}>Settings</Button>
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-wrap items-center gap-4">
            <div className="relative">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/85 to-[#0d9488] text-xl font-extrabold text-base ring-4 ring-line/60">
                {initials(state.profile.name)}
              </span>
              <span className="absolute -bottom-1.5 -right-1.5 flex items-center gap-1 rounded-full border border-gold/40 bg-base px-1.5 py-0.5 text-[9px] font-extrabold text-gold">
                <Sparkles className="h-2.5 w-2.5" /> Lv {info.level}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-ink">{state.profile.name}</h2>
                <Pill tone="muted">{state.profile.isDemo ? "Demo account" : "Personal account"}</Pill>
              </div>
              <p className="text-xs text-muted">{state.profile.email}</p>
              <p className="mt-1 text-[10px] text-muted">Exploring BrokeNoMore since {formatDate(state.profile.joinedAt, "medium")}</p>
            </div>
            <div className="flex gap-3 text-center">
              <div>
                <p className="num text-lg text-gold">{state.profile.coins}</p>
                <p className="text-[9px] uppercase tracking-wide text-muted">Coins</p>
              </div>
              <div>
                <p className="num flex items-center justify-center gap-1 text-lg text-coral">
                  {state.streak.count}<Flame className="h-3.5 w-3.5" />
                </p>
                <p className="text-[9px] uppercase tracking-wide text-muted">Streak</p>
              </div>
            </div>
          </div>

          <div className="relative mt-5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-ink">Level {info.level}</span>
              <span className="text-muted">{info.current} / {info.needed} XP</span>
            </div>
            <Progress value={info.current} max={info.needed} className="mt-2" ariaLabel="XP progress" />
            <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
              <span>{info.needed - info.current} XP to level {info.level + 1}</span>
              <span>{formatINR(saved)} saved in goals</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line/50 pt-3 sm:grid-cols-4">
            {[
              { label: "Expenses", value: String(totals.totalTracked) },
              { label: "Recorded savings", value: formatINR(saved) },
              { label: "Quests claimed", value: String(state.claimedQuests.length) },
              { label: "Best streak", value: `${state.streak.best}d` },
            ].map((s) => (
              <div key={s.label} className="rounded-lg bg-base/30 px-2 py-1.5">
                <p className="num truncate text-[13px] text-ink">{s.value}</p>
                <p className="text-[9px] uppercase tracking-wide text-muted">{s.label}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionHeader
            title="Achievements"
            subtitle={`${unlocked.length} of ${BADGES.length} badges unlocked`}
            icon={<Trophy className="h-4 w-4" />}
            action={<Pill tone="gold">{Math.round((unlocked.length / BADGES.length) * 100)}%</Pill>}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            {BADGES.map((badge) => {
              const isUnlocked = unlocked.some((b) => b.id === badge.id);
              return (
                <Tooltip key={badge.id} label={localizeMoneyText(badge.description)}>
                  <div
                    className={cn(
                      "w-full rounded-xl border p-2.5 transition",
                      isUnlocked
                        ? "border-gold/30 bg-gold/[0.06]"
                        : "border-line/60 bg-base/20 opacity-60",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-lg border",
                          isUnlocked ? "border-gold/40 bg-gold/15 text-gold" : "border-line bg-white/[0.02] text-muted",
                        )}
                      >
                        <BadgeIcon iconKey={badge.iconKey} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className={cn("truncate text-[11px] font-bold", isUnlocked ? "text-ink" : "text-muted")}>{badge.name}</p>
                        <p className="text-[9px] text-muted">{isUnlocked ? "Unlocked" : "Locked"}</p>
                      </div>
                    </div>
                  </div>
                </Tooltip>
              );
            })}
          </div>
          <p className="mt-3 text-[10px] text-muted">
            Locked badges show their requirement on hover. Badge progress updates automatically as your stats change.
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <SectionHeader
            title="Your buildings"
            subtitle="Each one represents a milestone in your financial journey"
            icon={<BuildingIcon kind="civic" className="h-4 w-4" />}
            action={<Link to="/app/city"><Button size="sm" variant="ghost">Manage city</Button></Link>}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {ownedBuildings.map((b) => {
              const level = state.buildings[b.id] ?? 0;
              return (
                <div key={b.id} className="flex items-center gap-2.5 rounded-xl border border-line/60 bg-base/25 p-2.5">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg border"
                    style={{ borderColor: `${b.accent}45`, background: `${b.accent}15`, color: b.accent }}
                  >
                    <BuildingIcon kind={b.kind} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-ink">{b.name}</p>
                    <p className="text-[9px] text-muted">Level {level} of {b.maxLevel}</p>
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: b.maxLevel }).map((_, i) => (
                      <span key={i} className={cn("h-1 w-2 rounded-full", i < level ? "bg-primary" : "bg-line")} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <SectionHeader title="Recent quest rewards" subtitle="Claimed once per period" icon={<Target className="h-4 w-4" />} />
          {claims.length === 0 ? (
            <p className="py-4 text-xs text-muted">No quest rewards claimed yet. Visit Goals & Quests to get started.</p>
          ) : (
            <div className="space-y-2">
              {claims.map((claim) => (
                <div key={`${claim.questId}-${claim.period}`} className="flex items-center gap-2 rounded-lg border border-line/50 bg-base/25 px-2.5 py-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
                    <Zap className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-ink">{claim.questId.replace(/-/g, " ")}</p>
                    <p className="text-[9px] text-muted">{formatDate(claim.at.slice(0, 10), "medium")}</p>
                  </div>
                  <span className="text-[10px] font-bold text-primary">+{claim.xp} XP</span>
                  <span className="text-[10px] font-bold text-gold">+{claim.coins}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 flex items-center justify-between rounded-lg border border-gold/20 bg-gold/[0.05] px-2.5 py-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] text-muted"><Wallet className="h-3.5 w-3.5 text-gold" /> Recorded savings</span>
            <span className="text-[11px] font-bold text-gold">{formatINR(saved)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between rounded-lg border border-line/60 bg-base/25 px-2.5 py-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] text-muted"><Coins className="h-3.5 w-3.5 text-gold" /> Coin balance</span>
            <span className="text-[11px] font-bold text-ink">{state.profile.coins}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
