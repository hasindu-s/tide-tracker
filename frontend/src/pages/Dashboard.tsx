import { useEffect, useState } from "react";
import { PageShell } from "@/components/templates/PageShell";
import { DatePickerField } from "@/components/molecules/DatePickerField";
import { TransactionsTable } from "@/components/organisms/TransactionsTable";
import { NetPositionChart } from "@/components/organisms/NetPositionChart";
import { api, type DayDetail } from "@/api/client";

export function Dashboard() {
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.days().then((days) => {
      const dates = days.map((d) => d.date);
      setAvailableDates(dates);
      if (dates.length > 0) setSelectedDate(dates[0]);
    });
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    setLoading(true);
    api
      .day(selectedDate)
      .then((d) => { setDayDetail(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selectedDate]);

  return (
    <PageShell title="Daily View" description="Foreign buy & sell activity for a trading day">
      {availableDates.length === 0 && !loading ? (
        <p className="text-sm text-slate-400">
          No data yet. Upload an image to get started.
        </p>
      ) : (
        <>
          <DatePickerField
            availableDates={availableDates}
            value={selectedDate}
            onChange={setSelectedDate}
          />
          {loading && <p className="text-sm text-slate-400">Loading...</p>}
          {dayDetail && !loading && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <TransactionsTable type="BUY" rows={dayDetail.buys} />
                <TransactionsTable type="SELL" rows={dayDetail.sells} />
              </div>
              <NetPositionChart data={dayDetail.net_positions} />
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}
