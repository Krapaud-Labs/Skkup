import "../../../app/confidentialite/privacy.css";
import { PublicRouteModal } from "@/components/navigation/PublicRouteModal";
import { ConfidentialiteContent } from "@/components/legal/ConfidentialiteContent";

export default function ConfidentialiteModal() {
  return <PublicRouteModal title="Politique de confidentialité" className="skuup-privacy-dialog"><ConfidentialiteContent presentation="dialog" /></PublicRouteModal>;
}
