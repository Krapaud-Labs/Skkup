import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));
import { NavigationDashboard } from "./NavigationDashboard";

const profil = {
  id: "user-1",
  email: "viewer@example.com",
  pseudo: "Viewer",
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  dernierCheckinAt: null,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

test("regroupe les parcours internes dans le tableau de bord", () => {
  render(<NavigationDashboard profil={profil} />);

  expect(screen.queryByRole("link", { name: /Streams/ })).toBeNull();
  expect(screen.getByRole("link", { name: /Tirages/ }).getAttribute("href")).toBe("/dashboard/tirages");
  expect(screen.getByRole("link", { name: /Boutique/ }).getAttribute("href")).toBe("/dashboard/boutique");
  const rulesLink = screen.getByRole("link", { name: "Règlement & CGU" });
  expect(rulesLink.getAttribute("href")).toBe("/dashboard/reglement");
  expect(screen.queryByRole("link", { name: "Lire le règlement" })).toBeNull();
  const rulesIcon = rulesLink.querySelector<HTMLImageElement>("img");
  expect(new URL(rulesIcon?.getAttribute("src") ?? "", "http://localhost").searchParams.get("url")).toContain("document.png");
  expect(rulesIcon?.getAttribute("width")).toBe("25");
  expect(rulesIcon?.getAttribute("sizes")).toBe("1.55rem");
  expect(screen.queryByRole("link", { name: /Gérer l’extension/ })).toBeNull();
  expect(screen.getByRole("link", { name: /Tableau de bord/ }).getAttribute("href")).toBe("/dashboard");
  expect(screen.queryByRole("link", { name: /Administration/ })).toBeNull();
});

test("garde l’administration dans son espace séparé", () => {
  render(<NavigationDashboard profil={{ ...profil, role: "ADMIN" }} />);

  expect(screen.queryByRole("link", { name: /Administration/ })).toBeNull();
});
