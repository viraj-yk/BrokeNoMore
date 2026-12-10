import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { CATEGORY_MAP } from "@/lib/config";
import type { CategoryId } from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";

interface Slice {
  id: CategoryId;
  label: string;
  color: string;
  value: number;
  percentage: number;
}

export function CategoryDonut({
  data,
  total,
  height = 260,
  activeCategory,
  onHover,
}: {
  data: Slice[];
  total: number;
  height?: number;
  activeCategory?: CategoryId | null;
  onHover?: (id: CategoryId | null) => void;
}) {
  const [hovered, setHovered] = useState<CategoryId | null>(null);
  const activeId = hovered ?? activeCategory ?? null;
  const active = data.find((d) => d.id === activeId) ?? null;
  const dataSum = data.reduce((acc, d) => acc + d.value, 0) || total || 1;
  const activeIndex = active ? data.findIndex((d) => d.id === active.id) : -1;

  // Mid-angle of the active slice, used only to pick the quadrant its tooltip
  // appears in. The tooltip is anchored to a corner of the chart box so it can
  // never sit over the central total/percentage and never be clipped.
  let quadrant = "";
  if (active && activeIndex >= 0) {
    const before = data.slice(0, activeIndex).reduce((acc, d) => acc + d.value, 0);
    const angle = (90 - ((before + active.value / 2) / dataSum) * 360) * (Math.PI / 180);
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    quadrant = cn(
      x >= 0 ? "right-1.5" : "left-1.5",
      y >= 0 ? "top-1.5" : "bottom-1.5",
    );
  }

  return (
    <div className="relative w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="62%"
            outerRadius="90%"
            paddingAngle={2}
            stroke="#1E293B"
            strokeWidth={2}
            onMouseEnter={(entry) => {
              const payload = entry?.payload as Slice | undefined;
              if (payload) {
                setHovered(payload.id);
                onHover?.(payload.id);
              }
            }}
            onMouseLeave={() => {
              setHovered(null);
              onHover?.(null);
            }}
          >
            {data.map((slice) => (
              <Cell
                key={slice.id}
                fill={slice.color}
                opacity={activeId && activeId !== slice.id ? 0.35 : 1}
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      {active ? (
        <div
          className={cn(
            "pointer-events-none absolute z-20 max-w-[9.5rem] rounded-lg border border-line bg-base-deep/95 px-2.5 py-1.5 text-[11px] shadow-xl",
            quadrant,
          )}
          aria-live="polite"
        >
          <p className="font-bold text-ink">{active.label || CATEGORY_MAP[active.id].label}</p>
          <p className="mt-0.5 text-muted">
            {formatINR(active.value)} · {Math.round(active.percentage)}%
          </p>
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center">
        <span className="eyebrow">{active ? active.label : "Total"}</span>
        <span className="num mt-0.5 text-xl text-ink sm:text-2xl">
          {formatINR(active ? active.value : total)}
        </span>
        <span className="mt-0.5 text-[10px] text-muted">
          {active ? `${Math.round(active.percentage)}% of spending` : "this month"}
        </span>
      </div>
    </div>
  );
}
