import { BrowserRouter, Routes, Route } from "react-router-dom";
import { DashboardLayout } from "@/components/templates/DashboardLayout";
import { Dashboard } from "@/pages/Dashboard";
import { Stock } from "@/pages/Stock";

export default function App() {
  return (
    <BrowserRouter>
      <DashboardLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/stock" element={<Stock />} />
        </Routes>
      </DashboardLayout>
    </BrowserRouter>
  );
}
