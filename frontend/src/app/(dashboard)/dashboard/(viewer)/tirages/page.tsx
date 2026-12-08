import type { Metadata } from "next";
import "./page.css";
import { ListeTirages } from "@/components/raffles/ListeTirages";

export const metadata: Metadata = { title: "Tirages | Dashboard | Skkup" };

export default function DashboardTiragesPage() {
  return (
    <div className="skuup-dashboard-page skuup-secondary-dashboard-page skuup-dashboard-raffles-page">
      <ListeTirages viewer />
    </div>
  );
}
