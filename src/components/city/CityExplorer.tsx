import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Coins, Lock, MapPin, Sparkles } from "lucide-react";
import { BUILDINGS } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Pill, Tooltip } from "@/components/ui/Extras";
import { Progress } from "@/components/ui/Progress";
import { CityView } from "./CityView";
import { BuildingPanel } from "./BuildingPanel";

export function CityExplorer({
  height = "h-[330px] sm:h-[420px]",
  autoRotate = false,
  showHint = true,
}: {
  height?: string;
  autoRotate?: boolean;
  showHint?: boolean;
}) {
  const { state } = useSpendly();
  const [selected, setSelected] = useState<string | null>(null);
  const owned = BUILDINGS.filter((b) => (state.buildings[b.id] ?? 0) > 0);
  const development = Math.round((owned.length / BUILDINGS.length) * 100);

  return (
    <div className="relative">
      <div className="relative overflow-hidden rounded-xl border border-line/60">
        <CityView
          levels={state.buildings}
          decorations={state.decorations}
          selectedId={selected}
          onSelect={setSelected}
          autoRotate={autoRotate}
          className={height}
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="rounded-lg border border-line/70 bg-base/80 px-2.5 py-1.5 backdrop-blur">
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted">City development</p>
              <div className="mt-1 flex items-center gap-2">
                <Progress value={development} max={100} size="xs" className="w-20" ariaLabel="City development" />
                <span className="text-[11px] font-bold text-primary">{development}%</span>
              </div>
            </div>
            <div className="hidden items-center gap-1 rounded-lg border border-line/70 bg-base/80 px-2.5 py-1.5 text-[11px] font-semibold text-ink backdrop-blur sm:flex">
              <Building2 className="h-3.5 w-3.5 text-muted" /> {owned.length}/{BUILDINGS.length}
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-line/70 bg-base/80 px-2.5 py-1.5 text-[11px] font-semibold text-gold backdrop-blur">
              <Coins className="h-3.5 w-3.5" /> {state.profile.coins.toLocaleString("en-IN")}
            </div>
          </div>
          {owned.length < BUILDINGS.length ? (
            <Tooltip label="Earn coins from quests to unlock more buildings" side="bottom">
              <span className="pointer-events-auto rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-1.5 text-[10px] font-semibold text-gold backdrop-blur">
                <Sparkles className="mr-1 inline h-3 w-3" />
                {BUILDINGS.length - owned.length} to unlock
              </span>
            </Tooltip>
          ) : null}
        </div>

        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-3 rounded-full border border-line/60 bg-base/75 px-3 py-1.5 text-[10px] font-medium text-muted backdrop-blur md:flex">
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Owned</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-gold" /> Upgradeable</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-line" /> Locked</span>
        </div>

        {showHint && !selected ? (
          <div className="pointer-events-none absolute bottom-12 right-3 hidden max-w-[180px] items-start gap-2 rounded-lg border border-line/70 bg-base/80 p-2.5 text-[10px] leading-relaxed text-muted backdrop-blur sm:flex">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            Tap any building to inspect, unlock or upgrade it.
          </div>
        ) : null}

        <AnimatePresence>
          {selected ? (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="absolute right-3 top-16 z-20 hidden w-[290px] sm:block"
            >
              <BuildingPanel buildingId={selected} onClose={() => setSelected(null)} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selected ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="mt-3 sm:hidden"
          >
            <BuildingPanel buildingId={selected} onClose={() => setSelected(null)} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function BuildingLegendBadge({ locked }: { locked: boolean }) {
  return (
    <Pill tone={locked ? "muted" : "primary"} icon={locked ? <Lock className="h-3 w-3" /> : undefined}>
      {locked ? "Locked" : "Owned"}
    </Pill>
  );
}

export function cityLevelLabel(level: number) {
  return cn("text-xs font-semibold", level >= 7 ? "text-gold" : "text-primary");
}
