import type { Metadata } from "next";
import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";

export const metadata: Metadata = {
  title: "Nouveau mot de passe | Skkup",
  robots: { index: false, follow: false },
};

export default function PageReinitialiserMotDePasse() {
  return <ParcoursEmailPublic mode="reinitialiser-mot-de-passe" />;
}
