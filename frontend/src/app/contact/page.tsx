import type { Metadata } from "next";
import { ParcoursEmailPublic } from "@/components/auth/ParcoursEmailPublic";

export const metadata: Metadata = {
  title: "Contact | Skkup",
  description: "Contacte l’équipe Skkup via le formulaire officiel.",
};

export default function PageContact() {
  return <ParcoursEmailPublic mode="contact" />;
}
