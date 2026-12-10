import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Coins, Gift, History, Sparkles, Trophy, Zap } from "lucide-react";
import { BUILDINGS, DECORATIONS, upgradeCost } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { formatINR, formatDate, sum } from "@/lib/utils";
import { localizeMoneyText } from "@/lib/currency";
import { BuildingIcon } from "@/components/icons";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill, EmptyState } from "@/components/ui/Extras";
import { Progress } from "@/components/ui/Progress";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";

export default function Rewards() {
  const { state, buyDecoration, upgradeBuilding } = useSpendly();
  const toast = useToast();
  const [tab, setTab] = useState("collection");
  const earnedCoins = sum(state.ledger.filter((l) => l.kind === "coins").map((l) => l.amount));
  const ownedBuildings = BUILDINGS.filter((b) => (state.buildings[b.id] ?? 0) > 0);

  const placeDecoration = (id: string, name: string) => {
    const result = buyDecoration(id);
    toast(
      result.ok
        ? { title: `${name} placed`, description: "Check My City to see it in the scene.", variant: "reward" }
        : { title: "Not enough coins", description: result.message, variant: "error" },
    );
  };

  const upgrade = (id: string, name: string) => {
    const result = upgradeBuilding(id);
    toast(
      result.ok
        ? { title: `${name} upgraded`, description: "Your skyline changed immediately.", variant: "reward" }
        : { title: "Upgrade unavailable", description: result.message, variant: "error" },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Rewards</h1>
          <p className="mt-1 text-sm text-muted">Everything you've earned, and everything you can build with it.</p>
        </div>
        <Pill tone="gold" icon={<Coins className="h-3 w-3" />}>{state.profile.coins.toLocaleString("en-IN")} coins available</Pill>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Coin balance", value: state.profile.coins.toLocaleString("en-IN"), icon: Coins, tone: "text-gold bg-gold/10 border-gold/25" },
          { label: "Coins earned (demo history)", value: earnedCoins.toLocaleString("en-IN"), icon: Trophy, tone: "text-primary bg-primary/10 border-primary/25" },
          { label: "Reward entries", value: String(state.ledger.length), icon: History, tone: "text-[#93C5FD] bg-[#60A5FA]/10 border-[#60A5FA]/25" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">{s.label}</p>
                <p className="num mt-1 text-xl text-ink">{s.value}</p>
              </div>
              <span className={`flex h-9 w-9 items-center justify-center rounded-lg border ${s.tone}`}>
                <s.icon className="h-4 w-4" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Tabs
          items={[
            { id: "collection", label: "Collection", icon: <Gift className="h-3.5 w-3.5" /> },
            { id: "history", label: "Reward history", icon: <History className="h-3.5 w-3.5" />, count: state.ledger.length },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Link to="/app/city" className="hidden sm:block">
          <Button size="sm" variant="secondary" icon={<Sparkles className="h-3.5 w-3.5" />}>Open city</Button>
        </Link>
      </div>

      {tab === "collection" ? (
        <div className="space-y-4">
          <Card>
            <SectionHeader
              title="City upgrades"
              subtitle="Owned buildings you can keep improving"
              icon={<ArrowUp className="h-4 w-4" />}
              action={<Pill tone="muted">{ownedBuildings.length} owned</Pill>}
            />
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {ownedBuildings.map((b) => {
                const level = state.buildings[b.id] ?? 0;
                const maxed = level >= b.maxLevel;
                const cost = upgradeCost(b, level);
                const affordable = state.profile.coins >= cost;
                return (
                  <div key={b.id} className="rounded-xl border border-line/70 bg-base/30 p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ borderColor: `${b.accent}45`, background: `${b.accent}15`, color: b.accent }}>
                          <BuildingIcon kind={b.kind} className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-[12px] font-bold text-ink">{b.name}</p>
                          <p className="text-[10px] text-muted">Level {level} of {b.maxLevel}</p>
                        </div>
                      </div>
                      {maxed ? <Pill tone="gold">Max</Pill> : null}
                    </div>
                    <Progress value={level} max={b.maxLevel} size="xs" className="mt-2.5" />
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gold">
                        <Coins className="h-3 w-3" /> {maxed ? "—" : cost}
                      </span>
                      <Button size="sm" variant={affordable && !maxed ? "secondary" : "ghost"} disabled={maxed || !affordable} onClick={() => upgrade(b.id, b.name)} className="h-7 px-2 text-[10px]">
                        {maxed ? "Fully upgraded" : affordable ? "Upgrade" : "Need coins"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <SectionHeader
              title="Decoration collection"
              subtitle="Cosmetic pieces you can place multiple times"
              icon={<Gift className="h-4 w-4" />}
              action={<Pill tone="muted">{state.decorations.length} placed</Pill>}
            />
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {DECORATIONS.map((d) => {
                const count = state.decorations.filter((x) => x === d.id).length;
                const affordable = state.profile.coins >= d.cost;
                return (
                  <div key={d.id} className="rounded-xl border border-line/70 bg-base/30 p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-[12px] font-bold text-ink">{d.name}</p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{d.description}</p>
                      </div>
                      {count ? <Pill tone="gold">×{count}</Pill> : null}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-line/50 pt-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gold">
                        <Coins className="h-3 w-3" /> {d.cost}
                      </span>
                      <Button size="sm" variant={affordable ? "secondary" : "ghost"} disabled={!affordable} onClick={() => placeDecoration(d.id, d.name)} className="h-7 px-2 text-[10px]">
                        {affordable ? "Place in city" : "Locked by coins"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      ) : (
        <Card>
          <SectionHeader
            title="Reward transaction history"
            subtitle="XP and coins awarded by real actions"
            icon={<History className="h-4 w-4" />}
            action={<Pill tone="muted">Auditable ledger</Pill>}
          />
          {state.ledger.length === 0 ? (
            <EmptyState icon={<Gift className="h-5 w-5" />} title="No rewards yet" description="Log an expense or complete a quest to start your reward history." />
          ) : (
            <div className="divide-y divide-line/40">
              {state.ledger.slice(0, 60).map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 py-2.5">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg border ${entry.kind === "coins" ? "border-gold/30 bg-gold/10 text-gold" : "border-primary/30 bg-primary/10 text-primary"}`}>
                    {entry.kind === "coins" ? <Coins className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-ink">{localizeMoneyText(entry.reason)}</p>
                    <p className="text-[10px] text-muted">{formatDate(entry.at.slice(0, 10), "medium")}</p>
                  </div>
                  <span className={`shrink-0 text-[12px] font-bold ${entry.kind === "coins" ? "text-gold" : "text-primary"}`}>
                    +{entry.amount} {entry.kind === "coins" ? "coins" : "XP"}
                  </span>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 border-t border-line/50 pt-2.5 text-[10px] text-muted">
            Purchases are deducted from the live coin balance; this ledger records only earned rewards. Total value earned:{" "}
            {formatINR(earnedCoins)} coins.
          </p>
        </Card>
      )}
    </div>
  );
}
