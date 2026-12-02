import { redirect } from "next/navigation";

type LotsPageProps = {
  searchParams: Promise<{ lot?: string | string[] }>;
};

export default async function Page({ searchParams }: LotsPageProps) {
  const { lot } = await searchParams;
  const itemId = Array.isArray(lot) ? lot[0] : lot;
  redirect(itemId ? `/admin/shop?lot=${encodeURIComponent(itemId)}` : "/admin/shop");
}
