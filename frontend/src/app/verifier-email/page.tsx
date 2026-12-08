import type { Metadata } from "next";
import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";

export const metadata: Metadata = {
  title: "Vérifier l’adresse e-mail | Skkup",
  robots: { index: false, follow: false },
};

export default function PageVerifierEmail() {
  return <ParcoursEmailPublic mode="verifier-email" />;
}
