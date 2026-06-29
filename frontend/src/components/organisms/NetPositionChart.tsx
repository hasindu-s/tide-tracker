import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { NetPositionItem } from "@/api/client";

type Props = { data: NetPositionItem[] };

const fmt = (v: number) => `${(v / 1_000_000).toFixed(1)}M`;

export function NetPositionChart({ data }: Props) {
  const sorted = [...data].sort(
    (a, b) => Math.abs(b.net_position) - Math.abs(a.net_position)
  );

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Net Foreign Position
      </h3>
      <ResponsiveContainer width="100%" height={Math.max(200, sorted.length * 36)}>
        <BarChart data={sorted} layout="vertical" margin={{ left: 16, right: 32 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11 }} />
          <YAxis
            type="category"
            dataKey="code"
            tick={{ fontSize: 11, fontFamily: "monospace" }}
            width={56}
          />
          <Tooltip formatter={(v: number) => [`LKR ${fmt(v)}`, "Net Position"]} />
          <Bar dataKey="net_position" radius={[0, 3, 3, 0]}>
            {sorted.map((entry, i) => (
              <Cell key={i} fill={entry.net_position >= 0 ? "#22c55e" : "#ef4444"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}