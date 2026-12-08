import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { nextImageSource } from "@/test-utils/next-image";
import { LocalizedDashboardExtensionPage } from "./LocalizedDashboardExtensionPage";

const langue = vi.hoisted(() => ({ value: "en" as "fr" | "en" }));

vi.mock("./LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("./LanguageProvider")>("./LanguageProvider");
  return { ...actual, useLanguage: () => ({ langue: langue.value, definirLangue: () => undefined }) };
});
vi.mock("@/components/extension/CodeAppariement", () => ({
  CodeAppariement: () => <div>Pairing panel</div>,
}));

describe("LocalizedDashboardExtensionPage", () => {
  test("rend le dashboard extension en anglais sans libellé français résiduel", () => {
    const { container } = render(<LocalizedDashboardExtensionPage />);

    expect(screen.getByText("Supported platforms")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Pair your browser" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Install the Skkup extension from the Chrome Web Store" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Connection steps" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Pair your browser" })).toBeDefined();
    expect(screen.queryByText("No access to your browsing history")).toBeNull();
    expect(screen.queryByText("Supported browsers")).toBeNull();
    expect(nextImageSource(container.querySelector(".skuup-extension-install-art img"))).toBe(
      "/assets/dashboard/illustrations/extension-install-tile.png",
    );
    expect(nextImageSource(container.querySelector(".skuup-extension-browser-art img"))).toBe(
      "/assets/dashboard/illustrations/extension-laptop-premium.png",
    );
  });

  test("utilise les deux illustrations Extension fournies avec leurs versions", () => {
    const { container } = render(<LocalizedDashboardExtensionPage />);
    const installUrl = new URL(container.querySelector(".skuup-extension-install-art img")?.getAttribute("src") ?? "", "http://localhost");
    const browserUrl = new URL(container.querySelector(".skuup-extension-browser-art img")?.getAttribute("src") ?? "", "http://localhost");

    expect(nextImageSource(container.querySelector(".skuup-extension-install-art img"))).toBe("/assets/dashboard/illustrations/extension-install-tile.png");
    expect(nextImageSource(container.querySelector(".skuup-extension-browser-art img"))).toBe("/assets/dashboard/illustrations/extension-laptop-premium.png");
    expect(installUrl.searchParams.get("url")).toContain("v=70cac049");
    expect(browserUrl.searchParams.get("url")).toContain("v=42e36c83");
  });
});
