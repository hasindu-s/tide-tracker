import { render, screen } from "@testing-library/react";
import { Table, TableBody } from "@/components/ui/table";
import { TransactionRow } from "../TransactionRow";

const transaction = {
  code: "JKH",
  company: "John Keells Holdings",
  closing_price: 184.75,
  value_lkr: 5_234_000,
};

test("renders stock code as a tag", () => {
  render(
    <Table>
      <TableBody>
        <TransactionRow transaction={transaction} />
      </TableBody>
    </Table>
  );
  expect(screen.getByText("JKH")).toBeInTheDocument();
  expect(screen.getByText("John Keells Holdings")).toBeInTheDocument();
  expect(screen.getByText("184.75")).toBeInTheDocument();
});