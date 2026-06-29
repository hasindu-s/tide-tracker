import { cn } from "@/lib/utils";

type Props = {
  value: number;
  format?: (v: number) => string;
  className?: string;
};

const defaultFormat = (v: number) =>
  `${v >= 0 ? "+" : ""}${(v / 1_000_000).toFixed(2)}M`;

export function StatBadge({ value, format = defaultFormat, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold tabular-nums",
        value >= 0
          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
        className
      )}
    >
      {format(value)}
    </span>
  );
}