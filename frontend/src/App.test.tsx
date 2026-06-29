import { render } from "@testing-library/react";
import { vi } from "vitest";
import App from "./App";

vi.mock("@/api/client", () => ({
  api: {
    days: vi.fn().mockResolvedValue([]),
    stocks: vi.fn().mockResolvedValue([]),
  },
}));

test("app renders without crashing", () => {
  render(<App />);
  expect(document.body).toBeTruthy();
});
