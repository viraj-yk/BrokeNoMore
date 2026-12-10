import { useMemo } from "react";
import { motion } from "framer-motion";
import { Sparkles, Star } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useSpendly } from "@/lib/store";
import { getLevelInfo } from "@/lib/config";
import { prefersReducedMotion } from "@/lib/utils";

const COLORS = ["#22C55E", "#FACC15", "#FB7185", "#60A5FA", "#A78BFA"];

export function Confetti({ count = 40 }: { count?: number }) {
  const reduced = prefersReducedMotion();
  const pieces = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 320,
        y: -80 - Math.random() * 140,
        rotate: Math.random() * 360,
        delay: Math.random() * 0.25,
        color: COLORS[i % COLORS.length],
        size: 5 + Math.random() * 6,
      })),
    [count],
  );
  if (reduced) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-8 flex justify-center">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
          animate={{ opacity: [1, 1, 0], x: p.x, y: p.y + 260, rotate: p.rotate + 220 }}
          transition={{ duration: 1.6, delay: p.delay, ease: "easeOut" }}
          style={{
            position: "absolute",
            width: p.size,
            height: p.size * 1.6,
            background: p.color,
            borderRadius: 2,
          }}
        />
      ))}
    </div>
  );
}

export function LevelUpCelebration() {
  const { state, clearLevelUp } = useSpendly();
  const level = state.pendingLevelUp;
  if (!level) return null;
  const info = getLevelInfo(state.profile.xp);

  return (
    <Modal open onClose={clearLevelUp} title="Level up!" size="sm">
      <div className="relative flex flex-col items-center pb-2 pt-4 text-center">
        <Confetti count={46} />
        <motion.div
          initial={{ scale: 0.6, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
          className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-gold/40 bg-gold/10 text-gold shadow-glow-gold"
        >
          <Star className="h-9 w-9" />
          <Sparkles className="absolute -right-2 -top-2 h-5 w-5 text-primary" />
        </motion.div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-muted">Level {level}</p>
        <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Your city grew with you</h3>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
          You earned <span className="font-bold text-gold">+25 coins</span> for the level-up. New buildings and
          upgrades may be waiting in My City.
        </p>
        <div className="mt-5 w-full rounded-xl border border-line/70 bg-base/40 px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
            <span>Progress to level {level + 1}</span>
            <span className="text-ink">
              {info.current} / {info.needed} XP
            </span>
          </div>
        </div>
        <Button className="mt-4 w-full" onClick={clearLevelUp} icon={<Sparkles className="h-4 w-4" />}>
          Keep building
        </Button>
      </div>
    </Modal>
  );
}
