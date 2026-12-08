import type { Metadata } from "next";
import "./page.css";
import { LocalizedDashboardExtensionPage } from "@/components/i18n/LocalizedDashboardExtensionPage";

export const metadata: Metadata = { title: "Extension | Dashboard | Skkup" };

export default function DashboardExtensionPage() {
  return <LocalizedDashboardExtensionPage />;
}
