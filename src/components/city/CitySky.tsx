import { useMemo } from "react";
import { environmentAt } from "@/lib/daynight";

/** Seeded CSS star field. Subtle, varied, and not a visible grid. */
function starField() {
  let state = 20260101;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  const dots: string[] = [];
  for (let i = 0; i < 58; i += 1) {
    const x = (next() * 100).toFixed(2);
    const y = (next() * 62).toFixed(2);
    const r = 0.6 + next() * 1.5;
    const a = 0.25 + next() * 0.65;
    dots.push(`radial-gradient(${r.toFixed(2)}px ${r.toFixed(2)}px at ${x}% ${y}%, rgba(255,255,255,${a.toFixed(2)}), transparent)`);
  }
  return dots.join(",");
}

const STARS = starField();

function hex(value: number) {
  return `#${value.toString(16).padStart(6, "0")}`;
}

/**
 * The sky behind the 3D city. Drawn in CSS so the gradient, stars and moon are
 * always visible, smooth, and independent of the WebGL scene depth buffer.
 */
export function CitySky({ minutes, className }: { minutes: number; className?: string }) {
  const env = useMemo(() => environmentAt(minutes), [minutes]);
  const sunset = Math.max(0, 1 - Math.abs(env.night - 0.55) / 0.55) * (env.sunIntensity > 0.6 ? 1 : 0.45);

  return (
    <div className={className} aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(180deg, ${hex(env.skyTop)} 0%, ${hex(env.skyTop)} 22%, ${hex(env.skyBottom)} 62%, ${hex(env.fog)} 88%)`,
        }}
      />
      {/* warm horizon glow around sunrise and sunset */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(120% 70% at 18% 108%, ${hex(env.sunColor)} 0%, transparent 58%)`,
          opacity: 0.18 + sunset * 0.5,
          mixBlendMode: "screen",
        }}
      />
      <div
        className="absolute inset-0"
        style={{ backgroundImage: STARS, opacity: Math.min(1, env.stars) * 0.9 }}
      />
      {/* moon: small, higher in the sky, soft halo */}
      <div
        className="absolute rounded-full"
        style={{
          top: "11%",
          right: "15%",
          width: "clamp(26px, 3.4%, 46px)",
          aspectRatio: "1",
          opacity: Math.min(1, env.moon),
          background: "radial-gradient(circle at 38% 34%, #ffffff 0%, #eef4ff 46%, #c9d8ee 78%, #a9bcd8 100%)",
          boxShadow: "0 0 32px 10px rgba(186,208,246,0.32), 0 0 90px 30px rgba(120,155,214,0.16)",
        }}
      />
      {/* daytime sun haze, upper left */}
      <div
        className="absolute rounded-full"
        style={{
          top: "4%",
          left: "10%",
          width: "clamp(40px, 5.5%, 74px)",
          aspectRatio: "1",
          filter: "blur(1px)",
          background: "radial-gradient(circle, rgba(255,252,240,0.95) 0%, rgba(255,241,204,0.35) 42%, transparent 72%)",
          opacity: Math.max(0, 1 - env.night * 1.6) * 0.55,
        }}
      />
    </div>
  );
}
