import "../../../app/faq/faq.css";
import { PublicRouteModal } from "@/components/navigation/PublicRouteModal";
import { FaqContent } from "@/components/i18n/FaqContent";
import { lireContenuPublic, type ContenuPublic } from "@/lib/api";

export default async function FaqModal() {
  let managed: ContenuPublic | null = null;
  try {
    managed = await lireContenuPublic("FAQ", "faq", "fr");
  } catch {
    managed = null;
  }
  return <PublicRouteModal title="FAQ" className="skuup-public-document-modal skuup-faq-dialog"><FaqContent initialContent={managed} presentation="dialog" /></PublicRouteModal>;
}
