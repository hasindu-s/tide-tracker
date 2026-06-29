import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TransactionRow } from "@/components/molecules/TransactionRow";
import type { TransactionItem } from "@/api/client";

type Props = {
  type: "BUY" | "SELL";
  rows: TransactionItem[];
};

export function TransactionsTable({ type, rows }: Props) {
  const label = type === "BUY" ? "Foreign Buys" : "Foreign Sells";

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Company</TableHead>
            <TableHead className="text-right">Price (LKR)</TableHead>
            <TableHead className="text-right">Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <td colSpan={4} className="py-4 text-center text-sm text-slate-400">
                No {type.toLowerCase()}s recorded
              </td>
            </TableRow>
          ) : (
            rows.map((t, i) => <TransactionRow key={i} transaction={t} />)
          )}
        </TableBody>
      </Table>
    </div>
  );
}