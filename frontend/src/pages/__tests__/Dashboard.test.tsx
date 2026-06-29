import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { Dashboard } from "../Dashboard";
import { api } from "@/api/client";

vi.mock("@/api/client", () => ({
  api: {
    days: vi.fn(),
    day: vi.fn(),
  },
}));

const mockDay = {
  date: "2024-01-15",
  buys: [{ code: "JKH", company: "John Keells Holdings", closing_price: 184.75, value_lkr: 5234000, id: 1, type: "BUY" as const }],
  sells: [],
  net_positions: [{ code: "JKH", company: "John Keells Holdings", net_position: 5234000 }],
};

test("shows empty state when no days uploaded", async () => {
  vi.mocked(api.days).mockResolvedValueOnce([]);
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  await waitFor(() => {
    expect(screen.getByText(/no data yet/i)).toBeInTheDocument();
  });
});

test("loads and displays the latest day's data", async () => {
  vi.mocked(api.days).mockResolvedValueOnce([{ date: "2024-01-15" }]);
  vi.mocked(api.day).mockResolvedValueOnce(mockDay);
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  await waitFor(() => {
    expect(screen.getByText("JKH")).toBeInTheDocument();
  });
});
