const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const detail = err.detail ?? err;
    throw Object.assign(new Error(detail.error ?? res.statusText), {
      status: res.status,
      detail: detail,
    });
  }
  return res.json();
}

export type TransactionItem = {
  code: string;
  company: string;
  closing_price: number;
  value_lkr: number;
};

export type ExtractionPreview = {
  date: string;
  buy_count: number;
  sell_count: number;
  buys: TransactionItem[];
  sells: TransactionItem[];
};

export type TransactionResponse = {
  id: number;
  type: "BUY" | "SELL";
  code: string;
  company: string;
  closing_price: number;
  value_lkr: number;
};

export type NetPositionItem = {
  code: string;
  company: string;
  net_position: number;
};

export type DayDetail = {
  date: string;
  buys: TransactionResponse[];
  sells: TransactionResponse[];
  net_positions: NetPositionItem[];
};

export type StockListItem = {
  code: string;
  company: string;
};

export type StockTimeSeriesPoint = {
  date: string;
  buy_value: number;
  sell_value: number;
  net_position: number;
};

export type StockTimeSeries = {
  code: string;
  company: string;
  series: StockTimeSeriesPoint[];
  total_net: number;
  days_tracked: number;
  last_activity: string | null;
};

export const api = {
  days: () => request<{ date: string }[]>("/days"),

  day: (date: string) => request<DayDetail>(`/day/${date}`),

  stocks: () => request<StockListItem[]>("/stocks"),

  stock: (code: string) => request<StockTimeSeries>(`/stock/${code}`),

  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<ExtractionPreview>("/upload", { method: "POST", body: fd });
  },

  confirm: (preview: ExtractionPreview) =>
    request<{ saved: boolean; date: string }>("/upload/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preview),
    }),
};
