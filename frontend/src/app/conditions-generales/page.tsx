import type { Metadata } from "next";
import { ConditionsGeneralesPublicContent } from "@/components/legal/ConditionsGeneralesPublicContent";

export const metadata: Metadata = {
  title: "Conditions générales d’utilisation | Skkup",
  description: "Conditions générales d’utilisation officielles de Skkup, version du 26 décembre 2026.",
  alternates: { canonical: "/conditions-generales" },
};

export default function ConditionsGeneralesPage() {
  return <ConditionsGeneralesPublicContent />;
}
