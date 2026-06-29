import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

type Props = { value: number; className?: string };

export function TrendIndicator({ value, className }: Props) {
  if (value > 0) return <TrendingUp className={cn("h-4 w-4 text-green-500", className)} />;
  if (value < 0) return <TrendingDown className={cn("h-4 w-4 text-red-500", className)} />;
  return <Minus className={cn("h-4 w-4 text-slate-400", className)} />;
}