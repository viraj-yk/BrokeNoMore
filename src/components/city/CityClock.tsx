import { useEffect, useState } from "react";
import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
import { clockLabel, phaseAt, phaseLabel, parseClockOverride } from "@/lib/daynight";
import { cn } from "@/lib/utils";

const POLL_MS = 20_000;

/**
 * Minutes from local midnight, refreshed on a timer. Uses the browser's own
 * clock and timezone — never a fixed demo time.
 *
 * Development override: add `?cityTime=18:40` to the URL (dev builds only).
 */
export function useLocalMinutes() {
  const [minutes, setMinutes] = useState(() => localMinutes());

  useEffect(() => {
    const tick = () => setMinutes(localMinutes());
    tick();
    const timer = window.setInterval(tick, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return minutes;
}

function localMinutes() {
  if (typeof window !== "undefined" && import.meta.env.DEV) {
    const override = parseClockOverride(new URLSearchParams(window.location.search).get("cityTime"));
    if (override !== null) return override;
  }
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

const ICONS = {
  morning: Sunrise,
  day: Sun,
  sunset: Sunset,
  night: Moon,
} as const;

const TONES = {
  morning: "border-gold/30 bg-gold/10 text-gold",
  day: "border-primary/30 bg-primary/10 text-primary",
  sunset: "border-coral/30 bg-coral/10 text-coral",
  night: "border-[#93C5FD]/30 bg-[#93C5FD]/10 text-[#93C5FD]",
} as const;

/** Small, non-blocking city clock: local time, phase and a matching icon. */
export function CityClock({ minutes, className }: { minutes: number; className?: string }) {
  const phase = phaseAt(minutes);
  const Icon = ICONS[phase];
  return (
    <div
      className={cn(
        "pointer-events-none flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur",
        TONES[phase],
        className,
      )}
      title={`Local time ${clockLabel(minutes)} — ${phaseLabel(phase)}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span className="num tabular-nums">{clockLabel(minutes)}</span>
      <span className="text-muted/80">·</span>
      <span>{phaseLabel(phase)}</span>
    </div>
  );
}
