import "./page.css";
import { ShopAdminV3 } from "@/components/admin/ShopAdminV3";

type AdminShopPageProps = {
  searchParams: Promise<{ lot?: string | string[] }>;
};

export default async function AdminShopPage({ searchParams }: AdminShopPageProps) {
  const { lot } = await searchParams;
  const itemId = Array.isArray(lot) ? lot[0] : lot;
  return <ShopAdminV3 initialItemId={itemId || undefined} />;
}
