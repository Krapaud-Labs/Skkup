import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConditionsGeneralesPublicContent } from "@/components/legal/ConditionsGeneralesPublicContent";

const VERSION = "2026-12-26";

export const dynamicParams = false;
export const generateStaticParams = () => [{ version: VERSION }];
export const metadata: Metadata = {
  title: "Conditions générales d’utilisation | Skkup",
  description: "Version conservée des conditions générales d’utilisation de Skkup, publiée le 26 décembre 2026.",
  alternates: { canonical: "/conditions-generales/2026-12-26" },
};

export default async function VersionedConditionsGeneralesPage({ params }: { params: Promise<{ version: string }> }) {
  const { version } = await params;
  if (version !== VERSION) notFound();
  return <ConditionsGeneralesPublicContent />;
}
