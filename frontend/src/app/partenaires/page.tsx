import type { Metadata } from "next";
import { PartnersPublicContent } from "@/components/partners/PartnersPublicContent";

export const metadata: Metadata = {
  title: "Partenaires | Skkup",
  description: "Découvrez les partenaires publiés de Skkup.",
  alternates: { canonical: "/partenaires" },
  openGraph: { url: "/partenaires" },
};

export default function PartnersPage() {
  return <PartnersPublicContent />;
}
