import { motion } from "framer-motion";
import { cn, clamp } from "@/lib/utils";

export function Progress({
  value,
  max = 100,
  tone = "primary",
  size = "md",
  className,
  ariaLabel,
}: {
  value: number;
  max?: number;
  tone?: "primary" | "gold" | "coral" | "muted";
  size?: "xs" | "sm" | "md";
  className?: string;
  ariaLabel?: string;
}) {
  const percent = clamp(max ? (value / max) * 100 : 0, 0, 100);
  const tones = {
    primary: "bg-primary",
    gold: "bg-gold",
    coral: "bg-coral",
    muted: "bg-muted",
  } as const;
  const heights = { xs: "h-1", sm: "h-1.5", md: "h-2.5" } as const;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={ariaLabel}
      className={cn("w-full overflow-hidden rounded-full bg-base/80 ring-1 ring-inset ring-line/60", heights[size], className)}
    >
      <motion.div
        className={cn("h-full rounded-full", tones[tone])}
        initial={false}
        animate={{ width: `${percent}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 24 }}
      />
    </div>
  );
}
