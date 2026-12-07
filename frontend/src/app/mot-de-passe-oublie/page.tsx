import type { Metadata } from "next";
import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";

export const metadata: Metadata = {
  title: "Mot de passe oublié | Skkup",
  robots: { index: false, follow: false },
};

export default function PageMotDePasseOublie() {
  return <ParcoursEmailPublic mode="demande-reinitialisation" />;
}
