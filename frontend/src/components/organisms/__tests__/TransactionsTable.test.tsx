import { render, screen } from "@testing-library/react";
import { TransactionsTable } from "../TransactionsTable";

const rows = [
  { code: "JKH", company: "John Keells Holdings", closing_price: 184.75, value_lkr: 5_234_000 },
  { code: "DIAL", company: "Dialog Axiata", closing_price: 8.50, value_lkr: 1_200_000 },
];

test("renders buy table with header and rows", () => {
  render(<TransactionsTable type="BUY" rows={rows} />);
  expect(screen.getByText("Foreign Buys")).toBeInTheDocument();
  expect(screen.getByText("JKH")).toBeInTheDocument();
  expect(screen.getByText("DIAL")).toBeInTheDocument();
});

test("renders sell table with correct header", () => {
  render(<TransactionsTable type="SELL" rows={rows} />);
  expect(screen.getByText("Foreign Sells")).toBeInTheDocument();
});

test("shows empty state when no rows", () => {
  render(<TransactionsTable type="BUY" rows={[]} />);
  expect(screen.getByText(/no buys recorded/i)).toBeInTheDocument();
});