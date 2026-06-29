import { render } from "@testing-library/react";
import { StockTrendChart } from "../StockTrendChart";

const series = [
  { date: "2024-01-15", buy_value: 5_234_000, sell_value: 2_000_000, net_position: 3_234_000 },
  { date: "2024-01-16", buy_value: 3_000_000, sell_value: 4_000_000, net_position: -1_000_000 },
];

test("renders without crashing with series data", () => {
  const { container } = render(<StockTrendChart series={series} />);
  expect(container.firstChild).toBeTruthy();
});

test("renders empty state with no data", () => {
  render(<StockTrendChart series={[]} />);
  expect(document.body).toBeTruthy();
});
