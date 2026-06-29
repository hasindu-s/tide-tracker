import { cn } from "@/lib/utils";

type Props = { code: string; className?: string };

export function StockCodeTag({ code, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-mono font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
        className
      )}
    >
      {code}
    </span>
  );
}
