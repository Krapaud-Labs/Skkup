import type { Metadata } from "next";
import { RedirectionConnexion } from "./redirection-connexion";

export const metadata: Metadata = {
  title: "Nouveau mot de passe | Skkup",
  robots: { index: false, follow: false },
};

export default function PageReinitialiserMotDePasse() {
  return <RedirectionConnexion />;
}
