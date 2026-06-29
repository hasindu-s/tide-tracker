import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";
import type { StockTimeSeriesPoint } from "@/api/client";

type Props = { series: StockTimeSeriesPoint[] };

const fmt = (v: number) => `${(v / 1_000_000).toFixed(1)}M`;

export function StockTrendChart({ series }: Props) {
  if (series.length === 0) {
    return <p className="text-sm text-slate-400">No data available for this stock.</p>;
  }

  const data = series.map((p) => ({
    ...p,
    label: format(new Date(p.date + "T00:00:00"), "dd MMM"),
  }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={data} margin={{ left: 8, right: 16 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
        <Tooltip formatter={(v: number) => `LKR ${fmt(v)}`} />
        <Legend />
        <Line type="monotone" dataKey="buy_value" stroke="#22c55e" name="Buy Value" dot={false} strokeWidth={2} />
        <Line type="monotone" dataKey="sell_value" stroke="#ef4444" name="Sell Value" dot={false} strokeWidth={2} />
        <Line type="monotone" dataKey="net_position" stroke="#3b82f6" name="Net Position" dot={false} strokeWidth={2} strokeDasharray="4 2" />
      </LineChart>
    </ResponsiveContainer>
  );
}
