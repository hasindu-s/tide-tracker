import { useEffect, useState } from "react";
import { PageShell } from "@/components/templates/PageShell";
import { StockSearchCombo } from "@/components/molecules/StockSearchCombo";
import { StockTrendChart } from "@/components/organisms/StockTrendChart";
import { StatBadge } from "@/components/atoms/StatBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, type StockListItem, type StockTimeSeries } from "@/api/client";

export function Stock() {
  const [stocks, setStocks] = useState<StockListItem[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [timeSeries, setTimeSeries] = useState<StockTimeSeries | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.stocks().then(setStocks);
  }, []);

  useEffect(() => {
    if (!selectedCode) return;
    setLoading(true);
    api
      .stock(selectedCode)
      .then((ts) => { setTimeSeries(ts); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selectedCode]);

  return (
    <PageShell title="Stock Trends" description="Foreign flow history for a single stock">
      <StockSearchCombo stocks={stocks} value={selectedCode} onChange={setSelectedCode} />
      {!selectedCode && (
        <p className="text-sm text-slate-400">Select a stock to view its trend.</p>
      )}
      {loading && <p className="text-sm text-slate-400">Loading...</p>}
      {timeSeries && !loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Total Net Position
                </CardTitle>
              </CardHeader>
              <CardContent>
                <StatBadge
                  value={timeSeries.total_net}
                  format={(v) => `${v >= 0 ? "+" : ""}${(v / 1_000_000).toFixed(2)}M`}
                  className="text-sm"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Days Tracked
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{timeSeries.days_tracked}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Last Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{timeSeries.last_activity ?? "—"}</p>
              </CardContent>
            </Card>
          </div>
          <StockTrendChart series={timeSeries.series} />
        </div>
      )}
    </PageShell>
  );
}
