import type { Metadata } from "next";
import { ReglementPublicContent } from "@/components/legal/ReglementPublicContent";

export const metadata: Metadata = { title: "Règlement des récompenses | Skkup", description: "Règlement des récompenses Skkup, texte source français du 26 décembre 2026.", alternates: { canonical: "/reglement" } };

export default function ReglementPage() { return <ReglementPublicContent />; }
