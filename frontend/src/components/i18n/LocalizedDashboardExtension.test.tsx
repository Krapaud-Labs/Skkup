import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { CHROME_WEB_STORE_URL } from "@/lib/extension";
import { imagesForSource } from "@/test-utils/next-image";
import { LocalizedDashboardExtensionPage } from "./LocalizedDashboardExtensionPage";

vi.mock("./LanguageProvider", () => ({
  traductions: { fr: { extension: { kicker: "Extension", dashboardHeading: "Associe Chrome", dashboardDescription: "Description", installExtension: "Installer l’extension", installExtensionAria: "Installer l’extension Skkup depuis le Chrome Web Store" }, home: { lots: [["", "", "Voir les streams"]] } } },
  useLanguage: () => ({ langue: "fr" }),
}));
vi.mock("@/components/extension/CodeAppariement", () => ({ CodeAppariement: () => <div>Code panel</div> }));

describe("LocalizedDashboardExtension", () => {
  test("expose le lien publié du Chrome Web Store dans le panneau d'installation", () => {
    render(<LocalizedDashboardExtensionPage />);
    const lien = screen.getByRole("link", { name: "Installer l’extension Skkup depuis le Chrome Web Store" });
    expect(lien.getAttribute("href")).toBe(CHROME_WEB_STORE_URL);
    expect(lien.getAttribute("target")).toBe("_blank");
    expect(screen.getByRole("heading", { name: "Association du navigateur" })).toBeDefined();
    expect(imagesForSource(lien, "/assets/dashboard/icons/external-link.png")).toHaveLength(1);
    expect(screen.queryByText(/Firefox|Edge/)).toBeNull();
  });
});
