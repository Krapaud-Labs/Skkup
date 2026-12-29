import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { EvenementAnnonceAdmin } from "@/lib/admin";
import { ecouterNotificationsDashboard } from "@/lib/dashboard-notifications";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";
import { exerciseDialogKeyboard } from "@/test-utils/dialog-accessibility";

const sharedAdminStyles = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);

const {
  archiverAnnonce,
  creerAnnonce,
  historiqueAnnonce,
  listerAnnonces,
  modifierAnnonce,
  publierAnnonce,
  restaurerAnnonce,
} = vi.hoisted(() => ({
  archiverAnnonce: vi.fn(),
  creerAnnonce: vi.fn(),
  historiqueAnnonce: vi.fn(),
  listerAnnonces: vi.fn(),
  modifierAnnonce: vi.fn(),
  publierAnnonce: vi.fn(),
  restaurerAnnonce: vi.fn(),
}));
const language = vi.hoisted(() => ({ value: "fr" as "fr" | "en" }));
const apiError = vi.hoisted(
  () =>
    class extends Error {
      statut: number;
      constructor(message: string, statut: number) {
        super(message);
        this.statut = statut;
      }
    },
);

vi.mock("@/lib/admin", () => ({
  archiverAnnonce,
  creerAnnonce,
  historiqueAnnonce,
  listerAnnonces,
  modifierAnnonce,
  publierAnnonce,
  restaurerAnnonce,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/announcements",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/i18n/LanguageProvider", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/components/i18n/LanguageProvider")
  >()),
  useLanguage: () => ({ langue: language.value, definirLangue: vi.fn() }),
}));
vi.mock("@/lib/api", () => ({ ErreurApi: apiError }));

import { AnnouncementsAdminV3 } from "./AnnouncementsAdminV3";

const announcement = {
  id: "announcement-1",
  titre: "Maintenance planifiée",
  texte: "Le service sera indisponible quelques minutes.",
  status: "PUBLISHED" as const,
  actif: true,
  debutAt: "2026-10-01T08:00:00.000Z",
  finAt: "2026-10-01T10:00:00.000Z",
  createdAt: "2026-09-30T12:00:00.000Z",
};

beforeEach(() => {
  const unsubscribe = ecouterNotificationsDashboard(() => undefined);
  unsubscribe();
  vi.resetAllMocks();
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  language.value = "fr";
  listerAnnonces.mockResolvedValue([announcement]);
  historiqueAnnonce.mockResolvedValue([]);
  modifierAnnonce.mockResolvedValue(announcement);
  publierAnnonce.mockResolvedValue({ ...announcement, status: "PUBLISHED", actif: true });
  archiverAnnonce.mockResolvedValue({ ...announcement, status: "ARCHIVED", actif: false });
  restaurerAnnonce.mockResolvedValue({ ...announcement, status: "DRAFT", actif: false });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("affiche les seules métadonnées contractuelles de l’annonce sans colonnes fictives", async () => {
  render(<AnnouncementsAdminV3 />);

  expect(
    (await screen.findAllByText("Maintenance planifiée")).length,
  ).toBeGreaterThanOrEqual(1);
  expect(screen.getByText(/1 oct\. 2026/)).toBeTruthy();
  expect(screen.queryByText("Version")).toBeNull();
  expect(screen.queryByText("Auteur")).toBeNull();
  expect(
    screen.getByRole("button", {
      name: "Ouvrir l’annonce Maintenance planifiée",
    }),
  ).toBeTruthy();
  const record = screen.getByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" });
  expect(record.querySelector("time")?.getAttribute("datetime")).toBe(announcement.debutAt);
  expect(screen.getByRole("button", { name: "Modifier: Maintenance planifiée" })).toBeTruthy();
  await userEvent.setup().click(screen.getByRole("button", { name: "Voir: Maintenance planifiée" }));
  const dialog = within(screen.getByRole("dialog", { name: "Maintenance planifiée" }));
  expect(dialog.getByText(/1 oct\. 2026.*1 oct\. 2026/)).toBeTruthy();
  expect(dialog.getByText(/30 sept\. 2026/)).toBeTruthy();
});

test.each([
  {
    language: "fr" as const,
    expected: [
      "Annonce créée",
      "Annonce modifiée",
      "Annonce publiée",
      "Annonce archivée",
      "Annonce restaurée",
      "Événement personnalisé",
      "Événement : future action",
      "Événement : manual review",
    ],
  },
  {
    language: "en" as const,
    expected: [
      "Announcement created",
      "Announcement updated",
      "Announcement published",
      "Announcement archived",
      "Announcement restored",
      "Custom event",
      "Future action",
      "Manual review",
    ],
  },
])("localise les événements d’annonce en $language avec un fallback", async ({ language: locale, expected }) => {
  language.value = locale;
  const actions = [
    "ANNOUNCEMENT_CREATED",
    "ANNOUNCEMENT_UPDATED",
    "ANNOUNCEMENT_PUBLISHED",
    "ANNOUNCEMENT_ARCHIVED",
    "ANNOUNCEMENT_RESTORED",
    "ANNOUNCEMENT_CUSTOM_EVENT",
    "ANNOUNCEMENT_FUTURE_ACTION",
    "ANNOUNCEMENT_MANUAL_REVIEW",
  ];
  historiqueAnnonce.mockResolvedValueOnce(
    actions.map((action, index) => ({
      id: `localized-event-${index}`,
      action,
      metadata: {},
      actorId: "admin",
      createdAt: `2026-10-01T10:0${index}:00.000Z`,
    })),
  );
  render(<AnnouncementsAdminV3 />);

  await userEvent.setup().click(
    await screen.findByRole("button", {
      name: locale === "fr"
        ? "Ouvrir l’annonce Maintenance planifiée"
        : "Open announcement Maintenance planifiée",
    }),
  );
  await userEvent.setup().click(screen.getByRole("tab", { name: locale === "fr" ? "Historique" : "History" }));

  for (const label of expected) expect(await screen.findByText(label)).toBeTruthy();
});

test.each([
  {
    language: "fr" as const,
    labels: { tab: "Historique", event: "Annonce modifiée", admin: "Administrateur", title: "Titre", before: "Brouillon", after: "Publiée", message: "Afficher le texte avant et après" },
    dates: ["1 oct. 2026", "2 oct. 2026"],
  },
  {
    language: "en" as const,
    labels: { tab: "History", event: "Announcement updated", admin: "Administrator", title: "Title", before: "Draft", after: "Published", message: "Show text before and after" },
    dates: ["Oct 1, 2026", "Oct 2, 2026"],
  },
])("présente les changements confirmés du journal en $language", async ({ language: locale, labels, dates }) => {
  language.value = locale;
  historiqueAnnonce.mockResolvedValueOnce([{
    id: "updated-event-1",
    action: "ANNOUNCEMENT_UPDATED",
    metadata: {
      previous: { titre: "Ancien titre", texte: "Message avant, conservé dans l’historique.", debutAt: "2026-10-01T08:00:00.000Z", finAt: null, status: "DRAFT" },
      current: { titre: "Nouveau titre", texte: "Message après, conservé dans l’historique.", debutAt: "2026-10-02T08:00:00.000Z", finAt: null, status: "PUBLISHED" },
    },
    actorId: "internal-actor-id",
    createdAt: "2026-10-02T08:01:00.000Z",
  }]);
  render(<AnnouncementsAdminV3 />);

  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", {
    name: locale === "fr" ? "Ouvrir l’annonce Maintenance planifiée" : "Open announcement Maintenance planifiée",
  }));
  await user.click(screen.getByRole("tab", { name: labels.tab }));

  expect(await screen.findByText(labels.event)).toBeTruthy();
  expect(screen.getByText(locale === "fr" ? "Activité de l’annonce" : "Announcement activity")).toBeTruthy();
  expect(screen.getByText(labels.admin)).toBeTruthy();
  expect(screen.queryByText("internal-actor-id")).toBeNull();
  expect(screen.getByText("Ancien titre")).toBeTruthy();
  expect(screen.getByText("Nouveau titre")).toBeTruthy();
  expect(screen.getByText(labels.before)).toBeTruthy();
  expect(screen.getAllByText(labels.after).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Fin de publication|Publication ends/)).toBeNull();
  expect(screen.getAllByText(new RegExp(dates[0])).length).toBeGreaterThan(0);
  expect(screen.getAllByText(new RegExp(dates[1])).length).toBeGreaterThan(0);

  const messageDetails = screen.getByText(labels.message).closest("details");
  expect(messageDetails?.hasAttribute("open")).toBe(false);
  await user.click(screen.getByText(labels.message));
  expect(screen.getByText("Message avant, conservé dans l’historique.")).toBeTruthy();
  expect(screen.getByText("Message après, conservé dans l’historique.")).toBeTruthy();
});

test("présente les faits disponibles d’un ancien événement sans inventer de valeurs", async () => {
  historiqueAnnonce.mockResolvedValueOnce([{
    id: "legacy-create-1",
    action: "ANNOUNCEMENT_CREATED",
    metadata: { titre: "Annonce historique", status: "DRAFT", actif: false },
    actorId: "internal-actor-id",
    createdAt: "2026-10-01T08:00:00.000Z",
  }]);
  render(<AnnouncementsAdminV3 />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" }));
  await user.click(screen.getByRole("tab", { name: "Historique" }));

  expect(await screen.findByText("Annonce créée")).toBeTruthy();
  expect(screen.getByText("Informations enregistrées")).toBeTruthy();
  expect(screen.getByText("Annonce historique")).toBeTruthy();
  expect(screen.getByText("Brouillon")).toBeTruthy();
  expect(screen.getByText("Non")).toBeTruthy();
  expect(screen.getByText("Administrateur")).toBeTruthy();
  expect(screen.queryByText("internal-actor-id")).toBeNull();
  expect(screen.queryByText("Message")).toBeNull();
});

test.each([
  { language: "fr" as const, tab: "Historique", startEmpty: "Non planifiée", endEmpty: "Aucune date de fin", unknownStatus: "Autre statut", published: "Publiée" },
  { language: "en" as const, tab: "History", startEmpty: "Not scheduled", endEmpty: "No end date", unknownStatus: "Other status", published: "Published" },
])("localise les dates nulles et masque un code de statut inconnu en $language", async ({ language: locale, tab, startEmpty, endEmpty, unknownStatus, published }) => {
  language.value = locale;
  historiqueAnnonce.mockResolvedValueOnce([{
    id: `unknown-status-${locale}`,
    action: "ANNOUNCEMENT_UPDATED",
    metadata: {
      previous: { titre: "Maintenance planifiée", texte: "Le service sera indisponible quelques minutes.", debutAt: "2026-10-01T08:00:00.000Z", finAt: "2026-10-10T08:00:00.000Z", status: "LEGACY_INTERNAL_STATUS" },
      current: { titre: "Maintenance planifiée", texte: "Le service sera indisponible quelques minutes.", debutAt: null, finAt: null, status: "PUBLISHED" },
    },
    actorId: "internal-actor-id",
    createdAt: "2026-10-02T08:00:00.000Z",
  }]);
  render(<AnnouncementsAdminV3 />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", {
    name: locale === "fr" ? "Ouvrir l’annonce Maintenance planifiée" : "Open announcement Maintenance planifiée",
  }));
  await user.click(screen.getByRole("tab", { name: tab }));

  expect(await screen.findByText(startEmpty)).toBeTruthy();
  expect(screen.getByText(endEmpty)).toBeTruthy();
  expect(screen.getByText(unknownStatus)).toBeTruthy();
  expect(screen.getAllByText(published).length).toBeGreaterThan(0);
  expect(screen.queryByText("LEGACY_INTERNAL_STATUS")).toBeNull();
});

test("conserve la sélection et les actions réelles depuis une carte responsive", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(
    await screen.findByRole("button", {
      name: "Ouvrir l’annonce Maintenance planifiée",
    }),
  );

  await waitFor(() =>
    expect(historiqueAnnonce).toHaveBeenCalledWith("announcement-1"),
  );
  expect(
    screen.getByRole("heading", { name: "Modifier l’annonce" }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Archiver" })).toBeTruthy();
  expect(screen.getByDisplayValue("Maintenance planifiée")).toBeTruthy();
});

test("ignore un historique retardé après le changement d’annonce sélectionnée", async () => {
  const user = userEvent.setup();
  const secondAnnouncement = {
    ...announcement,
    id: "announcement-2",
    titre: "Nouvelle annonce",
  };
  listerAnnonces.mockResolvedValueOnce([announcement, secondAnnouncement]);

  let resolveFirst!: (events: EvenementAnnonceAdmin[]) => void;
  let resolveSecond!: (events: EvenementAnnonceAdmin[]) => void;
  historiqueAnnonce.mockImplementation((id: string) => {
    return new Promise((resolve) => {
      if (id === announcement.id) resolveFirst = resolve;
      else resolveSecond = resolve;
    });
  });

  render(<AnnouncementsAdminV3 />);
  await user.click(
    await screen.findByRole("button", {
      name: "Ouvrir l’annonce Maintenance planifiée",
    }),
  );
  await waitFor(() => expect(resolveFirst).toBeTypeOf("function"));

  await user.click(
    screen.getByRole("button", { name: "Ouvrir l’annonce Nouvelle annonce" }),
  );
  await waitFor(() => expect(resolveSecond).toBeTypeOf("function"));

  const secondEvent: EvenementAnnonceAdmin = {
    id: "event-second",
    action: "ANNOUNCEMENT_PUBLISHED",
    metadata: {},
    actorId: "admin",
    createdAt: "2026-10-02T10:00:00.000Z",
  };
  resolveSecond([secondEvent]);
  await user.click(screen.getByRole("tab", { name: "Historique" }));
  expect(await screen.findByText("Annonce publiée")).toBeTruthy();

  resolveFirst([
    {
      ...secondEvent,
      id: "event-first",
      action: "ANNOUNCEMENT_CREATED",
    },
  ]);
  await waitFor(() =>
    expect(screen.queryByText("Annonce créée")).toBeNull(),
  );
  expect(
    screen.getByRole("button", { name: "Ouvrir l’annonce Nouvelle annonce" }).getAttribute("aria-pressed"),
  ).toBe("true");
});

test("filtre les annonces expirées avec le statut contractuel dérivé", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await screen.findByRole("tab", { name: /Expirées/ });
  const expiredTab = document.getElementById("announcements-tab-expired") as HTMLButtonElement;
  await user.click(expiredTab);

  expect(expiredTab.getAttribute("aria-selected")).toBe("true");
  expect(
    screen.getByRole("button", {
      name: "Ouvrir l’annonce Maintenance planifiée",
    }),
  ).toBeTruthy();
  expect(within(screen.getByRole("tabpanel")).getByText("Expirée")).toBeTruthy();
});

test("localise le cockpit en anglais et conserve les dates contractuelles", async () => {
  language.value = "en";
  render(<AnnouncementsAdminV3 />);

  expect(
    await screen.findByRole("heading", { name: "Published announcements" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("textbox", { name: "Search announcements" }),
  ).toBeTruthy();
  expect(screen.getByText(/Oct 1, 2026/)).toBeTruthy();
  const expiredTab = await screen.findByRole("tab", { name: /Expired/ });
  await userEvent.setup().click(expiredTab);
  expect(within(screen.getByRole("tabpanel")).getByText("Expired")).toBeTruthy();
});

test("ouvre la consultation de l’annonce dans une modal distincte de l’édition", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);
  const trigger = await screen.findByRole("button", { name: "Voir: Maintenance planifiée" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Maintenance planifiée" });
  expect(dialog.classList.contains("skuup-admin-modal")).toBe(true);
  expect(within(dialog).getByRole("heading", { name: "Maintenance planifiée" }).classList.contains("skuup-admin-modal-title")).toBe(true);
  expect(within(dialog).getAllByRole("definition")).toHaveLength(3);
  expect(within(dialog).getAllByRole("definition").every((entry) => entry.parentElement?.tagName === "DIV")).toBe(true);
  expect(within(dialog).getByRole("button", { name: "Édition" }).classList.contains("skuup-announcement-view-edit")).toBe(true);
  expect(dialog.parentElement?.classList.contains("skuup-admin-modal-backdrop")).toBe(true);
  expect(dialog).toBeTruthy();
  expect(within(dialog).getByText("Le service sera indisponible quelques minutes.")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Édition" }).length).toBeGreaterThan(0);
  exerciseDialogKeyboard(dialog, trigger, screen.getByRole("button", { name: "Fermer l’annonce" }));
});

test("stylise la consultation annonce en lignes de métadonnées et CTA compact", () => {
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-announcement-view-facts > div\s*\{[^}]*grid-template-columns:[^}]*border-bottom:\s*1px solid var\(--dashboard-line\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-announcement-view-edit\s*\{[^}]*justify-self:\s*end;[^}]*inline-size:\s*fit-content;/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-announcement-history-diff\s*\{[^}]*grid-template-columns:[^}]*overflow-wrap:\s*anywhere;/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-announcement-history-message p\s*\{[^}]*white-space:\s*pre-wrap;[^}]*overflow-wrap:\s*anywhere;/);
});

test("le système modal Admin partagé centre le dialogue et borne son défilement", () => {
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-modal-backdrop\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*background:\s*var\(--dashboard-modal-overlay-surface\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-modal\s*\{[^}]*max-block-size:\s*var\(--dashboard-modal-max-block-size\);[^}]*overflow-y:\s*auto;/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-modal\s*\{[^}]*background:\s*var\(--dashboard-modal-surface\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-announcement-editor\s*\{[^}]*inline-size:\s*min\(40rem, 100%\);[^}]*background:\s*linear-gradient\(145deg, #1f1734, #10091f\);/);
  expect(sharedAdminStyles).toMatch(/@media\s*\(max-width:\s*700px\)[\s\S]*?\.skuup-premium-admin-shell \.skuup-admin-modal\s*\{[^}]*max-block-size:\s*var\(--dashboard-modal-max-block-size-compact\);/);
});

test("relie les onglets aux panneaux par des identifiants ARIA stables", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" }));

  const allTab = await screen.findByRole("tab", { name: /Toutes/ });
  const listPanel = screen.getByRole("tabpanel", { name: /Toutes/ });
  expect(allTab.id).toBe("announcements-tab-all");
  expect(allTab.getAttribute("aria-controls")).toBe("announcements-list-panel");
  expect(listPanel.getAttribute("aria-labelledby")).toBe(allTab.id);

  const editorTab = screen.getByRole("tab", { name: "Édition" });
  const editorPanel = screen.getByRole("tabpanel", { name: "Édition" });
  expect(editorTab.id).toBe("announcement-tab-edition");
  expect(editorPanel.getAttribute("aria-labelledby")).toBe(editorTab.id);

  await user.click(screen.getByRole("tab", { name: /Expirées/ }));
  expect(screen.getByRole("tabpanel", { name: /Expirées/ }).getAttribute("aria-labelledby")).toBe("announcements-tab-expired");
  const editorTabList = within(screen.getByRole("tablist", { name: "Détail de l’annonce" }));
  expect(editorTabList.getAllByRole("tab")).toHaveLength(2);
  expect(editorTabList.queryByRole("tab", { name: /Révisions/ })).toBeNull();
  const historyTab = editorTabList.getByRole("tab", { name: "Historique" });
  await user.click(historyTab);
  expect(screen.getByRole("tabpanel", { name: "Historique" }).getAttribute("aria-labelledby")).toBe("announcement-tab-history");
  expect(screen.getByRole("heading", { name: "Historique de publication" })).toBeTruthy();
});

test("expose une erreur d’autorisation explicite lors de l’enregistrement", async () => {
  const user = userEvent.setup();
  modifierAnnonce.mockRejectedValueOnce(new apiError("forbidden", 403));
  render(<><DashboardToastHost langue="fr" /><AnnouncementsAdminV3 /></>);

  await user.click(
    await screen.findByRole("button", {
      name: "Ouvrir l’annonce Maintenance planifiée",
    }),
  );
  await user.click(
    screen.getByRole("button", { name: "Enregistrer les modifications" }),
  );

  const dialog = screen.getByRole("dialog", { name: "Modifier l’annonce" });
  expect(within(dialog).getByRole("alert").textContent).toContain(
    "réservée aux comptes administrateurs",
  );
});

test("enregistre une modification d’annonce et affiche le succès distinct", async () => {
  const user = userEvent.setup();
  const updated = { ...announcement, titre: "Maintenance mise à jour", texte: "Nouveau message de maintenance." };
  modifierAnnonce.mockResolvedValueOnce(updated);
  render(<><DashboardToastHost langue="fr" /><AnnouncementsAdminV3 /></>);

  await user.click(await screen.findByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" }));
  const title = screen.getByLabelText("Titre");
  await user.clear(title);
  await user.type(title, updated.titre);
  await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));

  await waitFor(() => expect(modifierAnnonce).toHaveBeenCalledWith("announcement-1", expect.objectContaining({ titre: updated.titre })));
  expect(await screen.findByText("Annonce mise à jour depuis le contrat administrateur.")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(await screen.findByRole("button", { name: `Ouvrir l’annonce ${updated.titre}` })).toBeTruthy();
});

test("refuse un titre composé d’espaces et annonce l’erreur près du champ", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  const title = screen.getByLabelText("Titre");
  await user.type(title, "   ");
  await user.type(screen.getByLabelText("Message"), "Un message valide.");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  expect(creerAnnonce).not.toHaveBeenCalled();
  expect(title.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText("Saisis un titre avant d’enregistrer.")).toBeTruthy();
});

test("soumet les validations localisées pour les deux champs vides", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  const title = screen.getByLabelText("Titre");
  const message = screen.getByLabelText("Message");
  expect(title.hasAttribute("required")).toBe(true);
  expect(message.hasAttribute("required")).toBe(true);
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  expect(creerAnnonce).not.toHaveBeenCalled();
  expect(title.getAttribute("aria-invalid")).toBe("true");
  expect(message.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText("Saisis un titre avant d’enregistrer.")).toBeTruthy();
  expect(screen.getByText("Saisis un message avant d’enregistrer.")).toBeTruthy();
  expect(document.activeElement).toBe(title);
});

test("place le focus et le message localisé sur le titre vide uniquement", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  const title = screen.getByLabelText("Titre");
  const message = screen.getByLabelText("Message");
  await user.type(message, "Message renseigné.");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  expect(creerAnnonce).not.toHaveBeenCalled();
  expect(title.getAttribute("aria-invalid")).toBe("true");
  expect(message.getAttribute("aria-invalid")).toBeNull();
  expect(screen.getByText("Saisis un titre avant d’enregistrer.")).toBeTruthy();
  expect(screen.queryByText("Saisis un message avant d’enregistrer.")).toBeNull();
  expect(document.activeElement).toBe(title);
});

test("place le focus et le message localisé sur le message vide uniquement", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  const title = screen.getByLabelText("Titre");
  const message = screen.getByLabelText("Message");
  await user.type(title, "Titre renseigné");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  expect(creerAnnonce).not.toHaveBeenCalled();
  expect(title.getAttribute("aria-invalid")).toBeNull();
  expect(message.getAttribute("aria-invalid")).toBe("true");
  expect(screen.queryByText("Saisis un titre avant d’enregistrer.")).toBeNull();
  expect(screen.getByText("Saisis un message avant d’enregistrer.")).toBeTruthy();
  expect(document.activeElement).toBe(message);
});

test("refuse une fin de publication antérieure au début", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  await user.type(screen.getByLabelText("Titre"), "Annonce planifiée");
  await user.type(screen.getByLabelText("Message"), "Message planifié.");
  await user.type(screen.getByLabelText("Publication"), "2026-10-10T12:00");
  await user.type(screen.getByLabelText("Fin de publication"), "2026-10-10T11:00");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  expect(creerAnnonce).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Fin de publication").getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText("La fin de publication ne peut pas précéder le début.")).toBeTruthy();
  await user.clear(screen.getByLabelText("Fin de publication"));
  expect(screen.queryByText("La fin de publication ne peut pas précéder le début.")).toBeNull();
});

test("accepte une fenêtre dont la fin est égale au début", async () => {
  const user = userEvent.setup();
  const draft = { ...announcement, titre: "Instantané", texte: "Publication immédiate.", status: "DRAFT" as const, actif: false };
  listerAnnonces.mockResolvedValueOnce([]);
  creerAnnonce.mockResolvedValueOnce(draft);
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  await user.type(screen.getByLabelText("Titre"), draft.titre);
  await user.type(screen.getByLabelText("Message"), draft.texte);
  await user.type(screen.getByLabelText("Publication"), "2026-10-10T12:00");
  await user.type(screen.getByLabelText("Fin de publication"), "2026-10-10T12:00");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  await waitFor(() => expect(creerAnnonce).toHaveBeenCalledWith(
    draft.titre,
    draft.texte,
    {
      debutAt: new Date("2026-10-10T12:00").toISOString(),
      finAt: new Date("2026-10-10T12:00").toISOString(),
    },
  ));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("normalise les espaces de titre et de message avant la création", async () => {
  const user = userEvent.setup();
  const draft = { ...announcement, titre: "Annonce nette", texte: "Message nettoyé.", status: "DRAFT" as const, actif: false };
  listerAnnonces.mockResolvedValueOnce([]);
  creerAnnonce.mockResolvedValueOnce(draft);
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  await user.type(screen.getByLabelText("Titre"), "  Annonce nette  ");
  await user.type(screen.getByLabelText("Message"), "  Message nettoyé.  ");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  await waitFor(() => expect(creerAnnonce).toHaveBeenCalledWith("Annonce nette", "Message nettoyé.", {}));
});

test("empêche une seconde soumission pendant l’enregistrement", async () => {
  const user = userEvent.setup();
  const draft = { ...announcement, titre: "Annonce en cours", texte: "Sauvegarde en cours.", status: "DRAFT" as const, actif: false };
  listerAnnonces.mockResolvedValueOnce([]);
  let resolveCreate!: (value: typeof draft) => void;
  creerAnnonce.mockImplementationOnce(() => new Promise((resolve) => { resolveCreate = resolve; }));
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  await user.type(screen.getByLabelText("Titre"), "Annonce en cours");
  await user.type(screen.getByLabelText("Message"), "Sauvegarde en cours.");
  const submit = screen.getByRole("button", { name: "Créer l’annonce" });
  await user.click(submit);
  expect((submit as HTMLButtonElement).disabled).toBe(true);
  await user.click(submit);
  expect(creerAnnonce).toHaveBeenCalledTimes(1);

  resolveCreate(draft);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("expose les limites de saisie et le compteur de caractères", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  expect(screen.getByLabelText("Titre").getAttribute("maxLength")).toBe("160");
  expect(screen.getByLabelText("Message").getAttribute("maxLength")).toBe("2000");
  expect(screen.getByText(/0 \/ 160/)).toBeTruthy();
  expect(screen.getByText(/0 \/ 2 000/)).toBeTruthy();
});

test("affiche l’état vide du filtre des annonces expirées", async () => {
  const user = userEvent.setup();
  listerAnnonces.mockResolvedValueOnce([]);

  render(<AnnouncementsAdminV3 />);

  const expiredTab = await screen.findByRole("tab", { name: /Expirées/ });
  await user.click(expiredTab);

  expect(expiredTab.getAttribute("aria-selected")).toBe("true");
  const emptyMessage = await screen.findByText("Aucune annonce renvoyée par le contrat.");
  expect(emptyMessage.classList.contains("skuup-announcements-empty-state")).toBe(true);
  expect(emptyMessage.closest('[role="list"]')).toBeNull();
  expect(screen.queryByRole("list", { name: /announcements list/i })).toBeNull();
});

test("réinitialise l’éditeur pour créer une annonce sans débordement de formulaire", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);

  await user.click(screen.getByRole("button", { name: "Nouvelle annonce" }));

  expect(
    screen.getByRole("heading", { name: "Créer une annonce" }),
  ).toBeTruthy();
  expect((screen.getByLabelText("Titre") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe(
    "",
  );
  expect(screen.getByRole("button", { name: "Créer l’annonce" })).toBeTruthy();
  const dialog = screen.getByRole("dialog", { name: "Créer une annonce" });
  expect(dialog.classList.contains("skuup-admin-modal")).toBe(true);
  expect(dialog.parentElement?.classList.contains("skuup-admin-modal-backdrop")).toBe(true);
  const fields = dialog.querySelector(".skuup-announcement-editor-fields");
  expect(fields).toBeTruthy();
  expect(fields?.contains(dialog.querySelector(".skuup-announcement-editor-actions"))).toBe(false);
});

test("conserve le brouillon sans répéter l’échec dans la modale", async () => {
  const user = userEvent.setup();
  listerAnnonces.mockResolvedValueOnce([]);
  creerAnnonce.mockRejectedValueOnce(new apiError("service indisponible", 503));
  render(<AnnouncementsAdminV3 />);

  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  const title = screen.getByLabelText("Titre") as HTMLInputElement;
  const message = screen.getByLabelText("Message") as HTMLTextAreaElement;
  await user.type(title, "Brouillon conservé");
  await user.type(message, "Le contenu reste présent après le refus.");
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));

  const dialog = screen.getByRole("dialog", { name: "Créer une annonce" });
  expect(within(dialog).getByRole("alert").textContent).toBe("Enregistrement impossible.");
  expect(dialog.getAttribute("aria-describedby")).toBe("announcement-editor-error");
  expect(dialog.parentElement?.classList.contains("skuup-admin-modal-backdrop")).toBe(true);
  expect(title.value).toBe("Brouillon conservé");
  expect(message.value).toBe("Le contenu reste présent après le refus.");
  expect(creerAnnonce).toHaveBeenCalledWith(
    "Brouillon conservé",
    "Le contenu reste présent après le refus.",
    {},
  );
});

test("permet de reprendre après une erreur de chargement", async () => {
  const user = userEvent.setup();
  listerAnnonces
    .mockRejectedValueOnce(new Error("service indisponible"))
    .mockResolvedValueOnce([announcement]);

  render(<><DashboardToastHost langue="fr" /><AnnouncementsAdminV3 /></>);

  expect((await screen.findByRole("alert")).textContent).toContain(
    "Impossible de charger les annonces.",
  );
  expect(
    screen.queryByText("Aucune annonce renvoyée par le contrat."),
  ).toBeNull();
  await user.click(screen.getByRole("button", { name: "Réessayer" }));

  expect(
    await screen.findByRole("button", {
      name: "Ouvrir l’annonce Maintenance planifiée",
    }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
  expect(listerAnnonces).toHaveBeenCalledTimes(2);
});
test("crée une annonce en brouillon puis la publie par action explicite", async () => {
  const user = userEvent.setup();
  const draft = { ...announcement, titre: "Nouvelle règle", texte: "Le texte de la règle.", status: "DRAFT" as const, actif: false };
  const createdEvent: EvenementAnnonceAdmin = {
    id: "created-event-1",
    action: "ANNOUNCEMENT_CREATED",
    metadata: {},
    actorId: "admin",
    createdAt: "2026-10-01T10:00:00.000Z",
  };
  const publishedEvent: EvenementAnnonceAdmin = {
    id: "published-event-1",
    action: "ANNOUNCEMENT_PUBLISHED",
    metadata: {},
    actorId: "admin",
    createdAt: "2026-10-01T10:01:00.000Z",
  };
  listerAnnonces.mockResolvedValueOnce([]);
  historiqueAnnonce
    .mockResolvedValueOnce([createdEvent])
    .mockResolvedValueOnce([publishedEvent, createdEvent]);
  render(<AnnouncementsAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Nouvelle annonce" }));
  await user.type(screen.getByLabelText("Titre"), "Nouvelle règle");
  await user.type(screen.getByLabelText("Message"), "Le texte de la règle.");
  creerAnnonce.mockResolvedValueOnce(draft);
  await user.click(screen.getByRole("button", { name: "Créer l’annonce" }));
  expect((await screen.findAllByText("Brouillon")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(creerAnnonce).toHaveBeenCalledWith("Nouvelle règle", "Le texte de la règle.", {});
  await user.click(screen.getByRole("button", { name: "Ouvrir l’annonce Nouvelle règle" }));
  expect(screen.getByRole("button", { name: "Publier" })).toBeTruthy();
  await waitFor(() => expect(historiqueAnnonce).toHaveBeenNthCalledWith(1, draft.id));
  await user.click(screen.getByRole("tab", { name: "Historique" }));
  expect(await screen.findByText("Annonce créée")).toBeTruthy();
  await user.click(screen.getByRole("tab", { name: "Édition" }));
  publierAnnonce.mockResolvedValueOnce({ ...draft, status: "PUBLISHED", actif: true });
  await user.click(screen.getByRole("button", { name: "Publier" }));
  await waitFor(() => expect(publierAnnonce).toHaveBeenCalledWith(draft.id));
  await waitFor(() => expect(historiqueAnnonce).toHaveBeenNthCalledWith(2, draft.id));
  await user.click(screen.getByRole("tab", { name: "Historique" }));
  expect(await screen.findByText("Annonce publiée")).toBeTruthy();
  await user.click(screen.getByRole("tab", { name: "Édition" }));
  expect(await screen.findByRole("button", { name: "Archiver" })).toBeTruthy();
  expect((await screen.findAllByText("Publiée")).length).toBeGreaterThan(0);
});

test("restaure une annonce archivée avec son événement d’archive", async () => {
  const user = userEvent.setup();
  const archived = { ...announcement, status: "ARCHIVED" as const, actif: false };
  listerAnnonces.mockResolvedValueOnce([archived]);
  historiqueAnnonce.mockResolvedValue([{ id: "archive-event-1", action: "ANNOUNCEMENT_ARCHIVED", metadata: {}, actorId: "admin", createdAt: "2026-10-01T10:00:00.000Z" }]);
  render(<AnnouncementsAdminV3 />);
  await user.click(await screen.findByRole("tab", { name: /Archivées/ }));
  await user.click(await screen.findByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" }));
  await user.click(await screen.findByRole("button", { name: "Restaurer" }));
  await waitFor(() => expect(restaurerAnnonce).toHaveBeenCalledWith(archived.id, "archive-event-1"));
});

test("archive une annonce publiée par l’action dédiée", async () => {
  const user = userEvent.setup();
  render(<AnnouncementsAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" }));
  await user.click(screen.getByRole("button", { name: "Archiver" }));
  await waitFor(() => expect(archiverAnnonce).toHaveBeenCalledWith(announcement.id));
  expect(await screen.findByRole("button", { name: "Restaurer" })).toBeTruthy();
  expect((await screen.findAllByText("Archivée")).length).toBeGreaterThan(0);
});

test("rafraîchit les événements entre archive, restauration puis nouvel archivage", async () => {
  const user = userEvent.setup();
  const archiveEvents: EvenementAnnonceAdmin[] = [];
  let archiveNumber = 0;
  historiqueAnnonce.mockImplementation(async () => archiveEvents);
  archiverAnnonce.mockImplementation(async () => {
    archiveNumber += 1;
    const event: EvenementAnnonceAdmin = {
      id: `archive-event-${archiveNumber}`,
      action: "ANNOUNCEMENT_ARCHIVED",
      metadata: { previous: { status: "PUBLISHED" } },
      actorId: "admin",
      createdAt: `2026-10-01T10:0${archiveNumber}:00.000Z`,
    };
    archiveEvents.unshift(event);
    return { ...announcement, status: "ARCHIVED", actif: false };
  });
  restaurerAnnonce.mockImplementation(async (_announcementId, eventId) => {
    archiveEvents.unshift({
      id: `restore-event-${eventId}`,
      action: "ANNOUNCEMENT_RESTORED",
      metadata: { sourceEventId: eventId },
      actorId: "admin",
      createdAt: "2026-10-01T11:00:00.000Z",
    });
    return { ...announcement, status: "PUBLISHED", actif: true };
  });
  render(<AnnouncementsAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Ouvrir l’annonce Maintenance planifiée" }));

  await user.click(screen.getByRole("button", { name: "Archiver" }));
  await user.click(await screen.findByRole("button", { name: "Restaurer" }));
  await waitFor(() => expect(restaurerAnnonce).toHaveBeenNthCalledWith(1, announcement.id, "archive-event-1"));

  await user.click(await screen.findByRole("button", { name: "Archiver" }));
  await user.click(await screen.findByRole("button", { name: "Restaurer" }));
  await waitFor(() => expect(restaurerAnnonce).toHaveBeenNthCalledWith(2, announcement.id, "archive-event-2"));
});
