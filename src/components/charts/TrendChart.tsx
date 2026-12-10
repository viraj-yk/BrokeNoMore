import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactINR, formatINR } from "@/lib/utils";

interface Point {
  label: string;
  total: number;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value?: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-base-deep/95 px-2.5 py-2 text-[11px] shadow-xl">
      <p className="font-bold text-ink">{label}</p>
      <p className="mt-0.5 text-muted">{formatINR(Number(payload[0]?.value ?? 0))}</p>
    </div>
  );
}

const axis = {
  stroke: "#334155",
  tick: { fill: "#94A3B8", fontSize: 11 },
};

export function TrendChart({
  data,
  type = "area",
  height = 260,
  showAxis = true,
}: {
  data: Point[];
  type?: "area" | "bar";
  height?: number;
  showAxis?: boolean;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {type === "area" ? (
          <AreaChart data={data} margin={{ top: 10, right: 8, left: showAxis ? -12 : 0, bottom: 0 }}>
            <defs>
              <linearGradient id="spendlyArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22C55E" stopOpacity={0.42} />
                <stop offset="100%" stopColor="#22C55E" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {showAxis ? (
              <CartesianGrid strokeDasharray="3 6" stroke="#334155" vertical={false} />
            ) : null}
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axis.tick} dy={6} hide={!showAxis} />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={axis.tick}
              tickFormatter={(v) => formatCompactINR(Number(v))}
              width={54}
              hide={!showAxis}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#475569", strokeDasharray: "4 4" }} />
            <Area
              type="monotone"
              dataKey="total"
              stroke="#22C55E"
              strokeWidth={2.5}
              fill="url(#spendlyArea)"
              animationDuration={800}
              activeDot={{ r: 4, fill: "#22C55E", stroke: "#0F172A", strokeWidth: 2 }}
            />
          </AreaChart>
        ) : (
          <BarChart data={data} margin={{ top: 10, right: 8, left: showAxis ? -12 : 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 6" stroke="#334155" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axis.tick} dy={6} hide={!showAxis} />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={axis.tick}
              tickFormatter={(v) => formatCompactINR(Number(v))}
              width={54}
              hide={!showAxis}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
            <Bar dataKey="total" fill="#22C55E" radius={[5, 5, 0, 0]} maxBarSize={38} animationDuration={700} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
