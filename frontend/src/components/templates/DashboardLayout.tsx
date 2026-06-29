import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { BarChart2, TrendingUp, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { UploadPanel } from "@/components/organisms/UploadPanel";

type Props = { children: React.ReactNode };

const NAV_ITEMS = [
  { to: "/", label: "Daily View", Icon: BarChart2 },
  { to: "/stock", label: "Stock Trends", Icon: TrendingUp },
];

export function DashboardLayout({ children }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="flex w-56 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="p-4 pb-2">
          <h1 className="text-lg font-bold text-slate-800 dark:text-slate-100">Tide Tracker</h1>
          <p className="text-xs text-slate-500">CSE Foreign Flow</p>
        </div>
        <nav className="flex-1 space-y-1 px-2 py-2">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/50"
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button className="w-full gap-2" size="sm">
                <Upload className="h-4 w-4" />
                Upload Image
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full max-w-2xl overflow-y-auto sm:max-w-2xl">
              <SheetHeader>
                <SheetTitle>Upload Daily Report</SheetTitle>
              </SheetHeader>
              <div className="mt-4">
                <UploadPanel onSaved={() => {
                  setSheetOpen(false);
                  navigate(0);
                }} />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-6">{children}</main>
    </div>
  );
}
