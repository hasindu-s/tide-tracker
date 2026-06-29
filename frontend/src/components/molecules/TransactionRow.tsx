import { TableCell, TableRow } from "@/components/ui/table";
import { StockCodeTag } from "@/components/atoms/StockCodeTag";
import type { TransactionItem } from "@/api/client";

type Props = { transaction: TransactionItem };

export function TransactionRow({ transaction }: Props) {
  const { code, company, closing_price, value_lkr } = transaction;
  return (
    <TableRow>
      <TableCell>
        <StockCodeTag code={code} />
      </TableCell>
      <TableCell className="text-sm text-slate-600 dark:text-slate-400">{company}</TableCell>
      <TableCell className="tabular-nums text-right">{closing_price.toFixed(2)}</TableCell>
      <TableCell className="tabular-nums text-right font-medium">
        {(value_lkr / 1_000_000).toFixed(2)}M
      </TableCell>
    </TableRow>
  );
}