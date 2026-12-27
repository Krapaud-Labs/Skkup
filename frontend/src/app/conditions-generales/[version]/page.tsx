import { notFound, redirect } from "next/navigation";

const VERSION = "2026-12-26";

export const dynamicParams = false;
export const generateStaticParams = () => [{ version: VERSION }];
export default async function VersionedConditionsGeneralesPage({ params }: { params: Promise<{ version: string }> }) {
  const { version } = await params;
  if (version !== VERSION) notFound();
  redirect("/?modal=conditions-generales");
}
