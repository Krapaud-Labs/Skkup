import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReglementPublicContent } from "@/components/legal/ReglementPublicContent";

const VERSION = "2026-12-26";

export const dynamicParams = false;
export const generateStaticParams = () => [{ version: VERSION }];
export const metadata: Metadata = {
  title: "Règlement des récompenses | Skkup",
  description: "Version conservée du règlement des récompenses de Skkup, publiée le 26 décembre 2026.",
  alternates: { canonical: "/reglement/2026-12-26" },
};

export default async function VersionedReglementPage({ params }: { params: Promise<{ version: string }> }) {
  const { version } = await params;
  if (version !== VERSION) notFound();
  return <ReglementPublicContent />;
}
