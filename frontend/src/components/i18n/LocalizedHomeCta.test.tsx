import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
});

test("ouvre le règlement vitrine comme un document complet à défilement continu", async () => {
  const previousOverflow = document.body.style.overflow;
  render(<LocalizedHomeCta />);

  fireEvent.click(screen.getByRole("button", { name: "Règlement" }));

  const dialog = await screen.findByRole("dialog", { name: "Règlement du jeu" });
  expect(dialog.querySelector(".skuup-vitrine-rules-content")?.classList.contains("skuup-violet-scrollbar")).toBe(true);
  expect(dialog.querySelector(".skuup-vitrine-rules-content")?.classList.contains("text-left")).toBe(true);
  expect(dialog.querySelector(".skuup-reglement-article-list")).toBeNull();
  expect(document.body.style.overflow).toBe("hidden");
  expect(dialog.querySelector(".skuup-reglement-pagination")).toBeNull();
  expect(await screen.findByRole("heading", { name: "Article 1. Objet et durée" })).toBeDefined();
  expect(screen.getByRole("heading", { name: /Article 3\./ })).toBeDefined();
  expect(screen.queryByRole("button", { name: /article précédent|article suivant/i })).toBeNull();
  expect(lireContenuPublic).toHaveBeenCalledWith("LEGAL", "reglement", "fr");
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.body.style.overflow).toBe(previousOverflow);
});

test("affiche le contenu dynamique complet dans la même modal et la ferme avec Échap", async () => {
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
  const dialog = await screen.findByRole("dialog", { name: "Règlement du jeu" });
  expect(await screen.findByText("Détails dynamiques.")).toBeDefined();
  expect(screen.queryByText("Identité ancienne.")).toBeNull();
  expect(dialog.querySelector(".skuup-reglement-pagination")).toBeNull();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
