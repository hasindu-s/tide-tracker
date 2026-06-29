import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { StockListItem } from "@/api/client";

type Props = {
  stocks: StockListItem[];
  value: string;
  onChange: (code: string) => void;
};

export function StockSearchCombo({ stocks, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const selected = stocks.find((s) => s.code === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className="w-80 justify-between">
          {selected ? `${selected.code} — ${selected.company}` : "Select stock..."}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Search code or company..." />
          <CommandList>
            <CommandEmpty>No stock found.</CommandEmpty>
            <CommandGroup>
              {stocks.map((s) => (
                <CommandItem
                  key={s.code}
                  value={`${s.code} ${s.company}`}
                  onSelect={() => {
                    onChange(s.code);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn("mr-2 h-4 w-4", value === s.code ? "opacity-100" : "opacity-0")}
                  />
                  <span className="font-mono mr-2">{s.code}</span>
                  <span className="text-slate-500 text-sm truncate">{s.company}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}