import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUp, Coins, Hammer, Lock, Sparkles, Trees, Trophy } from "lucide-react";
import { BUILDINGS, DECORATIONS, getLevelInfo, upgradeCost } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { sum, formatINR } from "@/lib/utils";
import { BuildingIcon } from "@/components/icons";
import { CityExplorer } from "@/components/city/CityExplorer";
import { BuildingPanel } from "@/components/city/BuildingPanel";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Pill } from "@/components/ui/Extras";
import { Progress as Bar } from "@/components/ui/Progress";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

export default function City() {
  const { state, buyDecoration } = useSpendly();
  const toast = useToast();
  const [detail, setDetail] = useState<string | null>(null);
  const levelInfo = getLevelInfo(state.profile.xp);
  const owned = BUILDINGS.filter((b) => (state.buildings[b.id] ?? 0) > 0);
  const totalLevels = sum(Object.values(state.buildings));
  const development = Math.round((owned.length / BUILDINGS.length) * 100);
  const nextLocked = BUILDINGS.filter((b) => !(state.buildings[b.id] ?? 0)).sort(
    (a, b) => a.requiredLevel - b.requiredLevel,
  )[0];

  const buyDeco = (id: string, name: string) => {
    const result = buyDecoration(id);
    toast(
      result.ok
        ? { title: `${name} added`, description: "It's now placed in your city map.", variant: "reward" }
        : { title: "Purchase failed", description: result.message, variant: "error" },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">My City</h1>
          <p className="mt-1 text-sm text-muted">
            Spend earned coins to unlock buildings, upgrade them and decorate the skyline.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone="primary">Level {levelInfo.level}</Pill>
          <Pill tone="gold" icon={<Coins className="h-3 w-3" />}>{state.profile.coins.toLocaleString("en-IN")} coins</Pill>
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <CityExplorer height="h-[360px] sm:h-[480px]" />
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Buildings owned", value: `${owned.length} / ${BUILDINGS.length}`, icon: Hammer, tone: "text-primary bg-primary/10 border-primary/25" },
          { label: "Total building levels", value: String(totalLevels), icon: ArrowUp, tone: "text-[#93C5FD] bg-[#60A5FA]/10 border-[#60A5FA]/25" },
          { label: "Decorations placed", value: String(state.decorations.length), icon: Trees, tone: "text-[#86EFAC] bg-[#22C55E]/10 border-[#22C55E]/25" },
          { label: "City development", value: `${development}%`, icon: Trophy, tone: "text-gold bg-gold/10 border-gold/25" },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">{stat.label}</p>
                <p className="num mt-1 text-xl text-ink">{stat.value}</p>
              </div>
              <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg border", stat.tone)}>
                <stat.icon className="h-4 w-4" />
              </span>
            </div>
            {stat.label === "City development" ? (
              <Bar value={development} size="xs" className="mt-3" ariaLabel="City development" />
            ) : null}
          </Card>
        ))}
      </div>

      <Card>
        <SectionHeader
          title="Building inventory"
          subtitle="Inspect, unlock or upgrade every plot in the city"
          icon={<Hammer className="h-4 w-4" />}
          action={<Pill tone="muted">{owned.length} unlocked</Pill>}
        />
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {BUILDINGS.map((b, i) => {
            const level = state.buildings[b.id] ?? 0;
            const isOwned = level > 0;
            const lockedByLevel = levelInfo.level < b.requiredLevel;
            const maxed = level >= b.maxLevel;
            const cost = isOwned ? upgradeCost(b, level) : b.cost;
            return (
              <motion.button
                key={b.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                onClick={() => setDetail(b.id)}
                className={cn(
                  "flex flex-col rounded-xl border p-3 text-left transition hover:border-primary/40",
                  isOwned ? "border-line bg-base/30" : "border-line/60 bg-base/20",
                )}
              >
                <div className="flex items-start justify-between">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-lg border"
                    style={{
                      borderColor: isOwned ? `${b.accent}55` : "#334155",
                      background: isOwned ? `${b.accent}18` : "rgba(255,255,255,0.02)",
                      color: isOwned ? b.accent : "#64748B",
                    }}
                  >
                    <BuildingIcon kind={b.kind} className="h-4 w-4" />
                  </span>
                  {lockedByLevel ? (
                    <Pill tone="muted" icon={<Lock className="h-2.5 w-2.5" />}>Lv {b.requiredLevel}</Pill>
                  ) : maxed ? (
                    <Pill tone="gold">Max</Pill>
                  ) : (
                    <Pill tone={isOwned ? "primary" : "muted"}>{isOwned ? `Lv ${level}` : "Locked"}</Pill>
                  )}
                </div>
                <p className="mt-2.5 text-[13px] font-bold text-ink">{b.name}</p>
                <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-muted">{b.description}</p>
                <div className="mt-2.5 flex items-center gap-1">
                  {Array.from({ length: b.maxLevel }).map((_, idx) => (
                    <span key={idx} className={cn("h-1 flex-1 rounded-full", idx < level ? "bg-primary" : "bg-line/70")} />
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-line/50 pt-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-muted">
                    <Coins className="h-3 w-3" />
                    {maxed ? "Maxed" : cost.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] font-semibold text-primary">
                    {isOwned ? (maxed ? "View" : "Upgrade") : lockedByLevel ? "Locked" : "Unlock"}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {nextLocked ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-gold/25 bg-gold/[0.05] px-3 py-2.5">
            <Sparkles className="h-4 w-4 text-gold" />
            <p className="text-[11px] text-muted">
              Next unlock: <span className="font-semibold text-ink">{nextLocked.name}</span>
              {levelInfo.level < nextLocked.requiredLevel
                ? ` · reach level ${nextLocked.requiredLevel} (${levelInfo.needed - levelInfo.current} XP to go)`
                : ` · ${nextLocked.cost.toLocaleString("en-IN")} coins`}
            </p>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setDetail(nextLocked.id)}>
              Inspect
            </Button>
          </div>
        ) : null}
      </Card>

      <Card>
        <SectionHeader
          title="Decorations"
          subtitle="Small details that make the city feel lived in"
          icon={<Trees className="h-4 w-4" />}
          action={<Pill tone="gold" icon={<Coins className="h-3 w-3" />}>{state.profile.coins}</Pill>}
        />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DECORATIONS.map((d) => {
            const count = state.decorations.filter((x) => x === d.id).length;
            const affordable = state.profile.coins >= d.cost;
            return (
              <div key={d.id} className="rounded-xl border border-line/70 bg-base/30 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-bold text-ink">{d.name}</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{d.description}</p>
                  </div>
                  {count ? <Pill tone="primary">×{count}</Pill> : null}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gold">
                    <Coins className="h-3 w-3" /> {d.cost}
                  </span>
                  <Button
                    size="sm"
                    variant={affordable ? "secondary" : "ghost"}
                    disabled={!affordable}
                    onClick={() => buyDeco(d.id, d.name)}
                  >
                    {affordable ? "Place" : "Need coins"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[10px] text-muted">
          Decorations are cosmetic and persist in your city. Total city value: {formatINR(sum(BUILDINGS.map((b) => (state.buildings[b.id] ?? 0) * b.cost)))}.
        </p>
      </Card>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Building details"
        description="Unlock and upgrade using coins earned from quests."
        size="sm"
      >
        {detail ? <BuildingPanel buildingId={detail} onClose={() => setDetail(null)} /> : null}
      </Modal>
    </div>
  );
}
