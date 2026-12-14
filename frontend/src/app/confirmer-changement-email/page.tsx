import type { Metadata } from "next";
import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";

export const metadata: Metadata = {
  title: "Confirmer le changement d’e-mail | Skkup",
  robots: { index: false, follow: false },
};

export default function PageConfirmerChangementEmail() {
  return <ParcoursEmailPublic mode="confirmer-changement-email" />;
}
