import { render, screen } from "@testing-library/react";
import { StatBadge } from "../StatBadge";

test("shows green styling for positive value", () => {
  render(<StatBadge value={1_000_000} />);
  const el = screen.getByText(/\+1\.00M/);
  expect(el).toHaveClass("text-green-800");
});

test("shows red styling for negative value", () => {
  render(<StatBadge value={-500_000} />);
  const el = screen.getByText(/-0\.50M/);
  expect(el).toHaveClass("text-red-800");
});

test("uses custom format function", () => {
  render(<StatBadge value={42} format={(v) => `$${v}`} />);
  expect(screen.getByText("$42")).toBeInTheDocument();
});