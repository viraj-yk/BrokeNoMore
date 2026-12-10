import { motion } from "framer-motion";
import { ArrowUp, Check, Coins, Lock, Sparkles, X } from "lucide-react";
import { BUILDING_MAP, getLevelInfo, upgradeCost } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { BuildingIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Extras";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

export function BuildingPanel({
  buildingId,
  onClose,
  className,
}: {
  buildingId: string;
  onClose?: () => void;
  className?: string;
}) {
  const { state, buyBuilding, upgradeBuilding } = useSpendly();
  const toast = useToast();
  const def = BUILDING_MAP[buildingId];
  if (!def) return null;

  const level = state.buildings[def.id] ?? 0;
  const levelInfo = getLevelInfo(state.profile.xp);
  const owned = level > 0;
  const maxed = level >= def.maxLevel;
  const unlockCost = def.cost;
  const nextCost = owned ? upgradeCost(def, level) : unlockCost;
  const levelLocked = levelInfo.level < def.requiredLevel;
  const canAfford = state.profile.coins >= nextCost;

  const handleAction = () => {
    const result = owned ? upgradeBuilding(def.id) : buyBuilding(def.id);
    if (!result.ok) {
      toast({ title: "Can't do that yet", description: result.message, variant: "error" });
      return;
    }
    toast({
      title: owned ? `${def.name} upgraded` : `${def.name} unlocked`,
      description: owned
        ? `Level ${level + 1} of ${def.maxLevel} is live in your city.`
        : "Your skyline just grew. Keep the streak going.",
      variant: "reward",
    });
  };

  return (
    <motion.div
      key={def.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.22 }}
      className={cn(
        "rounded-xl border border-line/80 bg-panel/95 p-4 shadow-2xl backdrop-blur-md",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
            style={{ borderColor: `${def.accent}55`, background: `${def.accent}18`, color: def.accent }}
          >
            <BuildingIcon kind={def.kind} className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-ink">{def.name}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {owned ? (
                <Pill tone="primary" icon={<Check className="h-3 w-3" />}>Owned · Lv {level}</Pill>
              ) : levelLocked ? (
                <Pill tone="muted" icon={<Lock className="h-3 w-3" />}>Needs level {def.requiredLevel}</Pill>
              ) : (
                <Pill tone="gold" icon={<Sparkles className="h-3 w-3" />}>Available</Pill>
              )}
              {maxed ? <Pill tone="gold">Maxed</Pill> : null}
            </div>
          </div>
        </div>
        {onClose ? (
          <button
            onClick={onClose}
            aria-label="Close building details"
            className="rounded-lg p-1 text-muted transition hover:bg-white/5 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted">{def.description}</p>

      <div className="mt-3 flex items-center gap-1.5">
        {Array.from({ length: def.maxLevel }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              i < level ? "bg-primary" : "bg-line/70",
            )}
          />
        ))}
      </div>

      {!levelLocked ? (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-line/70 bg-base/40 px-3 py-2">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted">
              {owned ? "Upgrade cost" : "Unlock cost"}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-ink">
              <Coins className="h-3.5 w-3.5 text-gold" />
              {maxed ? "—" : nextCost.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-muted">Balance</p>
            <p className={cn("mt-0.5 text-sm font-bold", canAfford ? "text-primary" : "text-coral")}>
              {state.profile.coins.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-lg border border-line/70 bg-base/40 px-3 py-2 text-xs text-muted">
          Reach <span className="font-semibold text-ink">level {def.requiredLevel}</span> to build this.
          You're level {levelInfo.level} with {levelInfo.current}/{levelInfo.needed} XP this level.
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant={owned ? "secondary" : "gold"}
          className="flex-1"
          disabled={maxed || levelLocked || (!owned && !canAfford) || (owned && !canAfford)}
          onClick={handleAction}
          icon={owned ? <ArrowUp className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
        >
          {maxed
            ? "Fully upgraded"
            : levelLocked
              ? `Level ${def.requiredLevel} required`
              : !canAfford
                ? `Need ${(nextCost - state.profile.coins).toLocaleString("en-IN")} more coins`
                : owned
                  ? `Upgrade · ${nextCost.toLocaleString("en-IN")}`
                  : `Unlock · ${nextCost.toLocaleString("en-IN")}`}
        </Button>
      </div>

      {owned ? (
        <p className="mt-2 text-center text-[10px] text-muted">
          Building value: {formatINR(def.cost + level * 120)} · Earns +30 XP on unlock
        </p>
      ) : null}
    </motion.div>
  );
}
