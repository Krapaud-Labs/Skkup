import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { ConfidentialiteContent } from "./ConfidentialiteContent";
import { imagesForSource } from "@/test-utils/next-image";

const { lireContenuPublic } = vi.hoisted(() => ({ lireContenuPublic: vi.fn() }));

vi.mock("@/lib/api", () => ({ lireContenuPublic }));
vi.mock("@/components/i18n/LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("@/components/i18n/LanguageProvider")>("@/components/i18n/LanguageProvider");
  return { ...actual, useLanguage: () => ({ langue: "fr" }) };
});
vi.mock("@/components/navigation/EnteteVitrine", () => ({ EnteteVitrine: () => <nav aria-label="Navigation publique" /> }));

beforeEach(() => {
  vi.clearAllMocks();
  lireContenuPublic.mockResolvedValue(null);
});

test("nomme la zone de confidentialité et conserve le fallback si les sections gérées sont vides", async () => {
  lireContenuPublic.mockResolvedValue({ title: "Brouillon vide", intro: "", sections: [] });
  render(<ConfidentialiteContent />);

  expect(await screen.findByRole("region", { name: "Politique de confidentialité" })).toBeDefined();
  expect(screen.getByRole("heading", { level: 1, name: "Politique de confidentialité" })).toBeDefined();
  expect(imagesForSource(document, "/assets/dashboard/icons/lock.png")).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 2, name: "1. Responsable du traitement" })).toBeDefined();
  expect(document.querySelector(".skuup-legal-heading-number")?.textContent).toBe("1");
  expect(document.querySelector(".skuup-legal-heading-number")?.getAttribute("aria-hidden")).toBe("true");
  expect(screen.getByRole("note")).toBeDefined();
  expect(screen.getByText(/24 mois sans action volontaire/)).toBeDefined();
  expect(screen.getByText(/journaux de sécurité sont conservés 12 mois glissants/)).toBeDefined();
  expect(screen.getByText(/jetons temporaires de vérification d'email, de changement d'email et de réinitialisation de mot de passe/)).toBeDefined();
  expect(screen.getByText(/états OAuth temporaires, sont supprimés 24 heures après expiration ou consommation/)).toBeDefined();
  expect(screen.getByText(/appairages d'appareils expirés ou révoqués sont supprimés après 7 jours/)).toBeDefined();
  expect(screen.getByText(/documents comptables effectivement soumis à l'obligation légale/)).toBeDefined();
  expect(screen.getByText(/détails des résultats et les listes de tickets sont consultables pendant 12 mois après publication/)).toBeDefined();
  expect(screen.getByText(/Les preuves nécessaires restent conservées en interne/)).toBeDefined();
  expect(screen.getByText(/Aucun pseudo n'est publié par défaut/)).toBeDefined();
  const retentionHeading = screen.getByRole("heading", { level: 2, name: "5. Destinataires et conservation" });
  expect(retentionHeading.parentElement?.querySelectorAll(".skuup-reglement-paragraph").length).toBeGreaterThan(2);
  expect(screen.queryByRole("link", { name: "Lire le règlement du jeu" })).toBeNull();
  expect(document.querySelector('a[href="/reglement"]')).toBeNull();
  expect(screen.getByRole("link", { name: "Retour à l'accueil" }).getAttribute("href")).toBe("/");
});

test("retombe sur le contenu local quand le chargement API rejette", async () => {
  lireContenuPublic.mockRejectedValue(new Error("network"));
  render(<ConfidentialiteContent />);

  expect(await screen.findByRole("heading", { level: 2, name: "1. Responsable du traitement" })).toBeDefined();
});

test("en modale, affiche le titre, retire les liens juridiques et conserve toutes les sections dans le panneau de scroll", async () => {
  render(<ConfidentialiteContent presentation="dialog" />);

  const content = document.querySelector(".skuup-privacy-dialog-content");
  expect(content).not.toBeNull();
  expect(content?.classList.contains("skuup-violet-scrollbar")).toBe(true);
  expect(content?.classList.contains("skuup-reglement-card")).toBe(false);
  expect(screen.getByRole("region", { name: "Politique de confidentialité" })).toBeDefined();
  expect(screen.getByRole("heading", { level: 2, name: "Politique de confidentialité" })).toBeDefined();
  expect(screen.getByText("Protection des données")).toBeDefined();
  expect(screen.queryByText(/Skkup protège les données nécessaires à votre compte/)).toBeNull();
  expect(screen.queryByRole("link", { name: "Lire le règlement du jeu" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Retour à l'accueil" })).toBeNull();
  expect(content?.querySelector('a[href="/reglement"]')).toBeNull();
  expect(content?.querySelector('a[href="/conditions-generales"]')).toBeNull();
  expect(screen.getByRole("heading", { level: 2, name: "1. Responsable du traitement" })).toBeDefined();
  expect(screen.getByRole("heading", { level: 2, name: "7. Sécurité et évolutions" })).toBeDefined();
  expect(screen.queryByRole("note")).toBeNull();
});

test("segmente le corps API en paragraphes sans perdre ni réordonner son texte", async () => {
  const body = [
    "Première phrase juridique sur la gestion du compte, les données concernées et la finalité du traitement dans le cadre du service.",
    "Deuxième phrase qui décrit les durées applicables et les conditions précises de conservation des informations liées au compte.",
    "Troisième phrase qui précise les exceptions et garanties offertes à la personne concernée lorsque sa demande reste ouverte.",
    "Quatrième phrase qui complète la règle de conservation en indiquant le moment où les données sont supprimées ou anonymisées.",
    "Cinquième phrase qui termine ce contenu de démonstration en rappelant les modalités de contact et les droits applicables.",
  ].join(" ");
  lireContenuPublic.mockResolvedValue({
    title: "Politique API QA",
    intro: "Résumé non rendu en mode dialogue.",
    sections: [{ heading: "1. Conservation", body }],
  });
  render(<ConfidentialiteContent presentation="dialog" />);

  const heading = await screen.findByRole("heading", { level: 2, name: "1. Conservation" });
  const paragraphs = [...heading.parentElement!.querySelectorAll(".skuup-reglement-paragraph")];
  expect(paragraphs.length).toBeGreaterThan(1);
  expect(paragraphs.map((paragraph) => paragraph.textContent).join("")).toBe(body);
});

test("keeps French and English retention wording aligned with recorded triggers", () => {
  const source = readFileSync(resolve(process.cwd(), "src/components/legal/ConfidentialiteContent.tsx"), "utf8");
  expect(source).toContain("date de tirage enregistrée ainsi que la création du ticket dépassent toutes deux 3 mois");
  expect(source).toContain("recorded draw date and ticket creation date are more than 3 months old");
  expect(source).toContain("Les données nécessaires à la remise d'un lot sont conservées jusqu'à sa clôture effective, confirmée par un administrateur après le tirage.");
  expect(source).toContain("Data needed to deliver a prize is kept until effective delivery, explicitly confirmed by an administrator after the draw.");
  expect(source).toContain("résultats et les listes de tickets sont consultables pendant 12 mois après publication; l'API les masque ensuite.");
  expect(source).toContain("Draw result details and ticket lists are publicly available for 12 months after publication; the API then hides them.");
  expect(source).toContain("Aucun pseudo n'est publié par défaut.");
  expect(source).toContain("No username is published by default.");
  expect(source).toContain("Les événements d’administration de contenu et les versions remplacées sont conservés 365 jours");
  expect(source).toContain("Content administration events and replaced content versions are kept for 365 days");
  expect(source).toContain("les annonces archivées sont conservées 365 jours après leur archivage");
  expect(source).toContain("archived announcements are kept for 365 days after archiving");
  expect(source).toContain("le lien entre un audit de tirage et l’administrateur est retiré");
  expect(source).toContain("the link between a draw audit and its administrator is removed");
  expect(source).toContain("Ces délais sont des choix standards de Skkup");
  expect(source).toContain("These are Skkup standard choices");
  expect(source).toContain("les viewers ne disposent pas de fonction de publication ou d'hébergement de contenu");
  expect(source).toContain("viewers cannot publish or host content through the service");
  expect(source).toContain("Cette analyse fonctionnelle n'est pas une validation juridique externe.");
  expect(source).toContain("This functional assessment is not an external legal validation.");
});
