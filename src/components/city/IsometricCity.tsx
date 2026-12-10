import { useMemo } from "react";
import type { BuildingDef } from "@/lib/types";
import { BUILDINGS } from "@/lib/config";

interface IsoProps {
  levels: Record<string, number>;
  decorations: string[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
  compact?: boolean;
}

const PROJECT = (x: number, z: number, y = 0) => ({
  px: 400 + (x - z) * 21,
  py: 230 + (x + z) * 10.5 - y * 19,
});

function shade(hex: string, amount: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function IsoBuilding({
  def,
  level,
  selected,
  onSelect,
}: {
  def: BuildingDef;
  level: number;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const [x, z] = def.position;
  const [w, d] = def.footprint;
  const owned = level > 0;
  const h = def.kind === "park" ? 0.25 : def.height * (0.82 + level * 0.16);
  const wall = owned ? def.accent : "#334155";

  const top = [
    PROJECT(x - w / 2, z - d / 2, h),
    PROJECT(x + w / 2, z - d / 2, h),
    PROJECT(x + w / 2, z + d / 2, h),
    PROJECT(x - w / 2, z + d / 2, h),
  ];
  const right = [
    PROJECT(x + w / 2, z + d / 2, 0),
    PROJECT(x + w / 2, z - d / 2, 0),
    PROJECT(x + w / 2, z - d / 2, h),
    PROJECT(x + w / 2, z + d / 2, h),
  ];
  const left = [
    PROJECT(x - w / 2, z + d / 2, 0),
    PROJECT(x - w / 2, z - d / 2, 0),
    PROJECT(x - w / 2, z - d / 2, h),
    PROJECT(x - w / 2, z + d / 2, h),
  ];
  const polygon = (pts: { px: number; py: number }[]) => pts.map((p) => `${p.px},${p.py}`).join(" ");
  const center = PROJECT(x, z, h);

  return (
    <g
      onClick={() => onSelect(def.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(def.id);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`${def.name}, ${owned ? `level ${level}` : "locked"}`}
      className="cursor-pointer outline-none focus-visible:opacity-80"
    >
      {def.kind === "park" ? (
        <>
          <polygon points={polygon(top)} fill={owned ? "#166534" : "#1e293b"} stroke={selected ? "#FACC15" : "#334155"} strokeWidth={selected ? 2 : 1} />
          {owned &&
            [0, 1, 2].map((i) => {
              const p = PROJECT(x - w / 3 + i * (w / 3), z + (i % 2 === 0 ? 0.4 : -0.4), h);
              return <circle key={i} cx={p.px} cy={p.py - 6} r={5} fill="#22C55E" />;
            })}
        </>
      ) : (
        <>
          <polygon points={polygon(left)} fill={owned ? shade(wall, -55) : "#1e293b"} opacity={owned ? 1 : 0.5} />
          <polygon points={polygon(right)} fill={owned ? shade(wall, -25) : "#293548"} opacity={owned ? 1 : 0.5} />
          <polygon
            points={polygon(top)}
            fill={owned ? wall : "#334155"}
            opacity={owned ? 1 : 0.55}
            stroke={selected ? "#FACC15" : owned ? shade(wall, -40) : "#475569"}
            strokeWidth={selected ? 2.5 : 1}
            strokeDasharray={owned ? undefined : "4 4"}
          />
          {owned && def.kind !== "home" ? (
            <rect x={center.px - 4} y={center.py + h * 6} width={8} height={16} rx={1.5} fill="#FACC15" opacity={0.75} />
          ) : null}
        </>
      )}
      {!owned ? (
        <text x={center.px} y={center.py - 10} textAnchor="middle" fill="#94A3B8" fontSize="9" fontWeight="600">
          🔒 Lv {def.requiredLevel}
        </text>
      ) : null}
    </g>
  );
}

/** Polished isometric SVG city — fallback when WebGL is unavailable. */
export function IsometricCity({ levels, decorations, selectedId, onSelect, className }: IsoProps) {
  const island = useMemo(() => {
    const a = PROJECT(-13, -13);
    const b = PROJECT(13, -13);
    const c = PROJECT(13, 13);
    const d = PROJECT(-13, 13);
    return `${a.px},${a.py} ${b.px},${b.py} ${c.px},${c.py} ${d.px},${d.py}`;
  }, []);

  const decoPositions = decorations.map((type, i) => {
    const angle = (i * 137.5 * Math.PI) / 180;
    return { type, ...PROJECT(Math.cos(angle) * 10, Math.sin(angle) * 10, 0.1) };
  });

  return (
    <svg
      viewBox="0 0 800 470"
      className={className}
      role="img"
      aria-label="Isometric view of your BrokeNoMore city"
    >
      <defs>
        <linearGradient id="isoSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0b1220" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="isoIsland" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#12352a" />
          <stop offset="100%" stopColor="#0b2a22" />
        </linearGradient>
      </defs>
      <rect width="800" height="470" fill="url(#isoSky)" />
      <ellipse cx="400" cy="410" rx="290" ry="46" fill="#020617" opacity="0.55" />
      <polygon points={island} fill="url(#isoIsland)" stroke="#1f4d3c" strokeWidth="2" />
      {[-1, 1].map((axis) => {
        const p1 = axis === 1 ? PROJECT(-13, -1.7) : PROJECT(-1.7, -13);
        const p2 = axis === 1 ? PROJECT(13, -1.7) : PROJECT(-1.7, 13);
        const p3 = axis === 1 ? PROJECT(13, 1.7) : PROJECT(1.7, 13);
        const p4 = axis === 1 ? PROJECT(-13, 1.7) : PROJECT(1.7, -13);
        return (
          <polygon
            key={axis}
            points={`${p1.px},${p1.py} ${p2.px},${p2.py} ${p3.px},${p3.py} ${p4.px},${p4.py}`}
            fill="#1b2431"
          />
        );
      })}
      {[...BUILDINGS]
        .sort((a, b) => a.position[0] + a.position[1] - (b.position[0] + b.position[1]))
        .map((def) => (
          <IsoBuilding
            key={def.id}
            def={def}
            level={levels[def.id] ?? 0}
            selected={selectedId === def.id}
            onSelect={onSelect}
          />
        ))}
      {decoPositions.map((p, i) => (
        <g key={i} transform={`translate(${p.px}, ${p.py})`}>
          {p.type === "fountain" ? (
            <circle r={9} fill="#38BDF8" opacity={0.7} />
          ) : p.type === "lamp" ? (
            <>
              <rect x={-1} y={-14} width={2} height={14} fill="#64748B" />
              <circle cy={-16} r={3.5} fill="#FACC15" />
            </>
          ) : (
            <>
              <rect x={-1.5} y={-6} width={3} height={6} fill="#8B5E3C" />
              <circle cy={-10} r={5.5} fill="#22C55E" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
