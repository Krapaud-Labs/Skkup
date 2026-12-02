import type { Metadata } from "next";
import "./page.css";
import { LocalizedRulesCard } from "@/components/i18n/LocalizedRulesCard";
import { LocalizedReglementDocument } from "@/components/legal/LocalizedReglementDocument";

export const metadata: Metadata = {
  title: "Règlement | Dashboard | Skkup",
  description: "Consulte le projet de règlement des tirages Skkup.",
};

export default function ReglementPage() {
  return (
    <div className="skuup-dashboard-page skuup-secondary-dashboard-page skuup-secondary-rules">
      <LocalizedRulesCard dashboard>
        <LocalizedReglementDocument />
      </LocalizedRulesCard>
    </div>
  );
}
