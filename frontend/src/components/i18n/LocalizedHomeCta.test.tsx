import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { LocalizedHomeCta } from "./LocalizedHomeCta";

const { lireContenuPublic } = vi.hoisted(() => ({ lireContenuPublic: vi.fn() }));
vi.mock("@/lib/api", () => ({ lireContenuPublic }));

beforeEach(() => {
  vi.clearAllMocks();
  lireContenuPublic.mockResolvedValue(null);
});

test("le lien Contact ouvre le client mail vers l’alias Skkup", () => {
  render(<LocalizedHomeCta />);

  expect(screen.getByRole("link", { name: "Contact" }).getAttribute("href")).toBe("mailto:contact@skkup.fr");
  expect(screen.getByRole("link", { name: "Conditions générales d’utilisation" }).getAttribute("href")).toBe("/conditions-generales");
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
  expect(screen.getByRole("link", { name: "Ouvrir cette version conservée dans une page séparée" }).getAttribute("href")).toBe("/reglement/2026-12-26");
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
