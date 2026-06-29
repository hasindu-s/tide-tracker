import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { UploadPanel } from "../UploadPanel";
import { api } from "@/api/client";

vi.mock("@/api/client", () => ({
  api: {
    upload: vi.fn(),
    confirm: vi.fn(),
  },
}));

const mockPreview = {
  date: "2024-01-15",
  buy_count: 1,
  sell_count: 0,
  buys: [{ code: "JKH", company: "John Keells Holdings", closing_price: 184.75, value_lkr: 5234000 }],
  sells: [],
};

test("shows upload zone in idle state", () => {
  render(<UploadPanel />);
  expect(screen.getByText(/drag & drop/i)).toBeInTheDocument();
});

test("shows extraction preview after successful upload", async () => {
  vi.mocked(api.upload).mockResolvedValueOnce(mockPreview);
  render(<UploadPanel />);
  const file = new File(["img"], "report.png", { type: "image/png" });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await waitFor(() => {
    expect(screen.getByText("Confirm & Save")).toBeInTheDocument();
  });
  expect(screen.getByText("JKH")).toBeInTheDocument();
});

test("shows error message on parse failure", async () => {
  vi.mocked(api.upload).mockRejectedValueOnce(
    Object.assign(new Error("parse_failed"), { detail: { error: "parse_failed", raw: "bad output" } })
  );
  render(<UploadPanel />);
  const file = new File(["img"], "report.png", { type: "image/png" });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await waitFor(() => {
    expect(screen.getByText(/could not extract/i)).toBeInTheDocument();
  });
});

test("calls onSaved after confirm", async () => {
  vi.mocked(api.upload).mockResolvedValueOnce(mockPreview);
  vi.mocked(api.confirm).mockResolvedValueOnce({ saved: true, date: "2024-01-15" });
  const onSaved = vi.fn();
  render(<UploadPanel onSaved={onSaved} />);
  const file = new File(["img"], "report.png", { type: "image/png" });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await waitFor(() => screen.getByText("Confirm & Save"));
  await userEvent.click(screen.getByText("Confirm & Save"));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
});
