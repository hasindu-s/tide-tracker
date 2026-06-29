import { render, screen } from "@testing-library/react";
import { NetPositionChart } from "../NetPositionChart";

// Recharts relies on SVG layout APIs not available in jsdom.
// Mock the chart primitives so we can test data-driven rendering.
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    BarChart: ({ data, children }: { data: { code: string }[]; children: React.ReactNode }) => (
      <div>
        {data.map((d) => (
          <span key={d.code} data-testid="bar-entry">
            {d.code}
          </span>
        ))}
        {children}
      </div>
    ),
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    Cell: () => null,
  };
});

const data = [
  { code: "JKH", company: "John Keells Holdings", net_position: 5_234_000 },
  { code: "DIAL", company: "Dialog Axiata", net_position: -1_200_000 },
  { code: "COMB", company: "Commercial Bank", net_position: 3_100_000 },
];

test("renders net position chart with stock codes", () => {
  render(<NetPositionChart data={data} />);
  expect(screen.getByText("JKH")).toBeInTheDocument();
  expect(screen.getByText("DIAL")).toBeInTheDocument();
  expect(screen.getByText("COMB")).toBeInTheDocument();
});

test("renders heading", () => {
  render(<NetPositionChart data={data} />);
  expect(screen.getByText(/net foreign position/i)).toBeInTheDocument();
});

test("renders with empty data", () => {
  render(<NetPositionChart data={[]} />);
  expect(screen.getByText(/net foreign position/i)).toBeInTheDocument();
});