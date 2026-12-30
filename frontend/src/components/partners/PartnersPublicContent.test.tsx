import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { PartnersPublicContent } from "./PartnersPublicContent";

const api = vi.hoisted(() => ({ listerPartenairesPublics: vi.fn() }));

vi.mock("@/components/navigation/EnteteVitrine", () => ({ EnteteVitrine: () => <div /> }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/lib/api", () => api);

beforeEach(() => {
  vi.clearAllMocks();
});

test("lie le logo au site partenaire avec un nom accessible et une ouverture sûre", async () => {
  api.listerPartenairesPublics.mockResolvedValueOnce([
    { id: "p1", nom: "Partenaire exemple", logoUrl: "https://example.com/logo.png", siteUrl: "https://example.com/" },
  ]);
  render(<PartnersPublicContent />);

  const link = await screen.findByRole("link", { name: "Visiter le site de Partenaire exemple (nouvel onglet)" });
  expect(link.getAttribute("href")).toBe("https://example.com/");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(link.querySelector("img")?.getAttribute("src")).toContain("logo.png");
});

test("utilise l’icône Skkup comme visuel cliquable lorsque le logo est absent", async () => {
  api.listerPartenairesPublics.mockResolvedValueOnce([
    { id: "p1", nom: "Partenaire sans logo", logoUrl: null, siteUrl: "https://example.com" },
  ]);
  render(<PartnersPublicContent />);

  const link = await screen.findByRole("link", { name: "Visiter le site de Partenaire sans logo (nouvel onglet)" });
  expect(link.querySelector("img")?.getAttribute("src")).toContain("user-group.png");
});

test("ne crée pas de lien pour une URL partenaire absente ou non HTTPS", async () => {
  api.listerPartenairesPublics.mockResolvedValueOnce([
    { id: "p1", nom: "Partenaire sans site", logoUrl: null, siteUrl: null },
    { id: "p2", nom: "URL HTTP refusée", logoUrl: null, siteUrl: "http://example.com" },
    { id: "p3", nom: "URL script refusée", logoUrl: null, siteUrl: "javascript:alert(1)" },
  ]);
  render(<PartnersPublicContent />);

  await waitFor(() => expect(screen.getByRole("heading", { name: "URL script refusée" })).toBeTruthy());
  expect(screen.queryByRole("link", { name: /Visiter le site/ })).toBeNull();
  expect(document.querySelectorAll(".skuup-partners-public-visual")).toHaveLength(3);
});
