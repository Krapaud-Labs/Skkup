import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { LocalizedHomeCta } from "./LocalizedHomeCta";

const { lireContenuPublic, langueCourante } = vi.hoisted(() => ({
  lireContenuPublic: vi.fn(),
  langueCourante: { value: "fr" as "fr" | "en" },
}));
vi.mock("@/lib/api", () => ({ lireContenuPublic }));
vi.mock("./LanguageProvider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./LanguageProvider")>();
  return {
    ...actual,
    useLanguage: () => ({ langue: langueCourante.value, definirLangue: vi.fn() }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  langueCourante.value = "fr";
  lireContenuPublic.mockResolvedValue(null);
});

test("le lien Contact ouvre le client mail vers l’alias Skkup", () => {
  render(<LocalizedHomeCta />);

  expect(screen.getByRole("link", { name: "Contact" }).getAttribute("href")).toBe("mailto:contact@skkup.fr");
  expect(screen.getByRole("link", { name: "Conditions générales d’utilisation" }).getAttribute("href")).toBe("/conditions-generales");
});

test("le CTA final conserve son libellé et son lien sans icône", () => {
  render(<LocalizedHomeCta />);

  const cta = screen.getByRole("link", { name: "Créer mon compte" });
  expect(cta.getAttribute("href")).toBe("/connexion");
  expect(cta.querySelector("svg")).toBeNull();
});

test("le CTA final anglais reste localisé sans icône", async () => {
  langueCourante.value = "en";
  render(<LocalizedHomeCta />);

  const cta = screen.getByRole("link", { name: "Create my account" });
  expect(cta.getAttribute("href")).toBe("/connexion");
  expect(cta.querySelector("svg")).toBeNull();
});

test("ouvre le règlement HTML dans la modale et garde le lien CGU sur la vitrine", async () => {
  const previousOverflow = document.body.style.overflow;
  render(<LocalizedHomeCta />);

  fireEvent.click(screen.getByRole("button", { name: "Règlement" }));

  const dialog = await screen.findByRole("dialog", { name: "Règlement des récompenses" });
  expect(within(dialog).getByRole("heading", { name: "1. Qui peut participer ?" })).toBeDefined();
  expect(dialog.querySelector("iframe")).toBeNull();
  expect(dialog.classList.contains("skuup-public-document-modal")).toBe(true);
  expect(dialog.querySelector(".skuup-reglement-article-list")).toBeNull();
  expect(document.body.style.overflow).toBe("hidden");
  expect(dialog.querySelector(".skuup-reglement-pagination")).toBeNull();
  expect(screen.queryByRole("link", { name: /version conservée dans une page séparée/i })).toBeNull();
  expect(lireContenuPublic).not.toHaveBeenCalled();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.body.style.overflow).toBe(previousOverflow);
});

test("ignore un ancien contenu CMS et ferme la modale avec Échap", async () => {
  lireContenuPublic.mockResolvedValue({
    title: "Règlement",
    intro: "",
    sections: [
      { heading: "Article 1. Organisateur", body: "Identité ancienne." },
      { heading: "Article 2. Objet", body: "Objet affiché." },
      { heading: "Article 3. Conditions", body: "Conditions affichées." },
      { heading: "Article 4. Tirages", body: "Détails dynamiques." },
    ],
  });
  render(<LocalizedHomeCta />);

  fireEvent.click(screen.getByRole("button", { name: "Règlement" }));
  const dialog = await screen.findByRole("dialog", { name: "Règlement des récompenses" });
  expect(within(dialog).getByRole("heading", { name: "1. Qui peut participer ?" })).toBeDefined();
  expect(screen.queryByText("Détails dynamiques.")).toBeNull();
  expect(screen.queryByText("Identité ancienne.")).toBeNull();
  expect(lireContenuPublic).not.toHaveBeenCalled();
  expect(dialog.querySelector(".skuup-reglement-pagination")).toBeNull();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
