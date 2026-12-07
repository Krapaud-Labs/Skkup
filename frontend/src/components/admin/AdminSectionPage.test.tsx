import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const adminSharedCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);

const {
  creerLotAdmin,
  detailSignalement,
  executerTirage,
  historiqueTirage,
  listerLotsAdmin,
  listerSignalements,
  listerTiragesAdmin,
  listerUtilisateursAdmin,
  modifierSignalement,
  modifierStatutUtilisateurAdmin,
  supprimerLotAdmin,
} = vi.hoisted(() => ({
  creerLotAdmin: vi.fn(),
  detailSignalement: vi.fn(),
  executerTirage: vi.fn(),
  historiqueTirage: vi.fn(),
  listerLotsAdmin: vi.fn(),
  listerSignalements: vi.fn(),
  listerTiragesAdmin: vi.fn(),
  listerUtilisateursAdmin: vi.fn(),
  modifierSignalement: vi.fn(),
  modifierStatutUtilisateurAdmin: vi.fn(),
  supprimerLotAdmin: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/admin",
}));
vi.mock("@/lib/admin", () => ({
  detailSignalement,
  executerTirage,
  historiqueTirage,
  listerLotsAdmin,
  listerSignalements,
  listerTiragesAdmin,
  listerUtilisateursAdmin,
  modifierSignalement,
  modifierStatutUtilisateurAdmin,
  creerLotAdmin,
  supprimerLotAdmin,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { AdminSectionPage } from "./AdminSectionPage";

beforeEach(() => {
  listerTiragesAdmin.mockResolvedValue([]);
  historiqueTirage.mockResolvedValue([]);
  listerSignalements.mockResolvedValue([
    {
      id: "flag-1",
      type: "FRAUDE",
      details: "",
      statut: "OUVERTE",
      createdAt: "2026-01-01",
      user: { id: "user-1", pseudo: "Ada", email: "ada@example.test" },
      watchSession: null,
    },
  ]);
  detailSignalement.mockResolvedValue({
    id: "flag-1",
    type: "FRAUDE",
    details: "Preuve contractuelle",
    statut: "OUVERTE",
    createdAt: "2026-01-01",
    user: {
      id: "user-1",
      pseudo: "Ada",
      email: "ada@example.test",
      role: "VIEWER",
      actif: true,
    },
    watchSession: null,
    audit: [],
  });
  listerUtilisateursAdmin.mockResolvedValue([]);
  listerLotsAdmin.mockResolvedValue([]);
  modifierSignalement.mockImplementation(
    async (_id: string, statut: string) => ({
      ...(await listerSignalements.mock.results[0].value)[0],
      statut,
    }),
  );
});

test("affiche un état vide honnête quand aucun tirage ne revient du contrat", async () => {
  render(<AdminSectionPage section="raffles" />);
  expect(await screen.findByText("Aucun tirage à piloter")).toBeTruthy();
  expect(
    screen.getByText(/Aucun lot, compteur ou statut n’est simulé/),
  ).toBeTruthy();
});

test("n’affiche pas l’état vide avant la réponse de l’API des tirages", async () => {
  let resolve: ((value: never[]) => void) | undefined;
  listerTiragesAdmin.mockImplementationOnce(
    () =>
      new Promise<never[]>((done) => {
        resolve = done;
      }),
  );
  render(<AdminSectionPage section="raffles" />);

  expect(
    screen.getByRole("status", { name: "Chargement des tirages" }),
  ).toBeTruthy();
  expect(screen.queryByText("Aucun tirage à piloter")).toBeNull();

  resolve?.([]);
  expect(await screen.findByText("Aucun tirage à piloter")).toBeTruthy();
});

// Les anciennes vues de section ne sont plus routées. Les contrats actifs sont
// vérifiés par RafflesAdminV3.test.tsx et ModerationAdminV3.test.tsx.
test.skip("ancienne vue du chargement d’historique des tirages remplacée par RafflesAdminV3", async () => {
  let resolve: ((value: never[]) => void) | undefined;
  listerTiragesAdmin.mockResolvedValueOnce([
    {
      id: "raffle-1",
      titre: "Soirée finale",
      description: "Tirage partenaire",
      dateOuverture: "2026-01-01T10:00:00.000Z",
      dateTirage: "2026-01-02T20:00:00.000Z",
      statut: "OUVERT",
      lots: [],
      audits: [],
      _count: { tickets: 0, winners: 0 },
    },
  ]);
  historiqueTirage.mockImplementationOnce(
    () =>
      new Promise<never[]>((done) => {
        resolve = done;
      }),
  );
  render(<AdminSectionPage section="raffles" />);

  await userEvent.setup().click(await screen.findByRole("button", { name: /Préparer|Prepare/ }));
  expect(await screen.findByText("Chargement de l’historique…")).toBeTruthy();
  resolve?.([]);
  expect(
    await screen.findByText(
      "Aucune exécution enregistrée dans l’historique API.",
    ),
  ).toBeTruthy();
});

test("utilise une seule navigation latérale sur les pages administrateur", async () => {
  render(<AdminSectionPage section="moderation" />);

  expect(
    await screen.findByRole("navigation", {
      name: "Navigation administration",
    }),
  ).toBeTruthy();
  expect(
    screen.getAllByRole("navigation", { name: "Navigation administration" }),
  ).toHaveLength(1);
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getByRole("main").getAttribute("aria-labelledby")).toBe(
    "admin-section-title",
  );
});

test("associe le contenu principal à un titre même sans en-tête visuel", async () => {
  render(<AdminSectionPage section="moderation" />);

  const main = await screen.findByRole("main");
  expect(main.getAttribute("aria-labelledby")).toBe("admin-section-title");
  expect(document.getElementById("admin-section-title")?.textContent).toBe("Signalements et modération");
});

test.skip("ancienne vue de détail et d’exécution des tirages remplacée par RafflesAdminV3", async () => {
  const user = userEvent.setup();
  listerTiragesAdmin.mockResolvedValueOnce([
    {
      id: "raffle-1",
      titre: "Soirée finale",
      description: "Tirage partenaire",
      dateOuverture: "2026-01-01T10:00:00.000Z",
      dateTirage: "2026-01-02T20:00:00.000Z",
      statut: "OUVERT",
      lots: [
        {
          id: "lot-1",
          nom: "Console",
          valeurEstimee: "499 €",
          quantite: 1,
          fournisseur: "Sponsor",
        },
      ],
      audits: [],
      _count: { tickets: 12, winners: 0 },
    },
  ]);
  historiqueTirage.mockResolvedValue([]);
  executerTirage.mockResolvedValue({ resultHash: "hash-real" });
  vi.stubGlobal(
    "confirm",
    vi.fn(() => true),
  );
  render(<AdminSectionPage section="raffles" />);
  await user.click(await screen.findByRole("button", { name: /Préparer|Prepare/ }));
  expect((await screen.findAllByText("Soirée finale")).length).toBe(2);
  expect(screen.getAllByText("Tirage partenaire").length).toBe(2);
  expect(screen.getAllByText("Console")).toHaveLength(2);
  expect(screen.getByRole("dialog").textContent).toContain("12");
  await user.type(screen.getByLabelText("Graine exploitant"), "seed");
  await user.type(screen.getByLabelText("Entropie publique"), "entropy");
  await user.click(screen.getByRole("button", { name: /Exécuter le tirage/ }));
  await waitFor(() =>
    expect(executerTirage).toHaveBeenCalledWith("raffle-1", "seed", "entropy"),
  );
  expect(
    await screen.findByText(/Tirage exécuté · hash hash-real/),
  ).toBeTruthy();
});

test("affiche l’inventaire des lots avec filtres et état de stock contractuel", async () => {
  listerLotsAdmin.mockResolvedValueOnce([
    {
      id: "lot-1",
      raffleId: "raffle-1",
      nom: "Console",
      valeurEstimee: "499 €",
      quantite: 2,
      fournisseur: "Sponsor",
      sponsorId: null,
      raffle: { id: "raffle-1", titre: "Soirée finale", statut: "OUVERT" },
      sponsor: null,
      _count: { winners: 0 },
    },
  ]);
  render(<AdminSectionPage section="lots" />);
  expect(await screen.findByText("Console")).toBeTruthy();
  expect(screen.getByText(/Stock faible · 2/)).toBeTruthy();
  expect(
    screen.getByRole("combobox", { name: "Stock" }),
  ).toBeTruthy();
});

test("affiche l’image du lot fournie par le contrat et garde l’icône neutre sans image", async () => {
  listerLotsAdmin.mockResolvedValueOnce([
    {
      id: "lot-image",
      raffleId: "raffle-1",
      nom: "Console",
      valeurEstimee: "499 €",
      quantite: 2,
      fournisseur: "Sponsor",
      imageUrl: "https://cdn.example.test/console.jpg",
      sponsorId: null,
      raffle: { id: "raffle-1", titre: "Soirée finale", statut: "OUVERT" },
      sponsor: null,
      _count: { winners: 0 },
    },
    {
      id: "lot-sans-image",
      raffleId: "raffle-1",
      nom: "Carte cadeau",
      valeurEstimee: "50 €",
      quantite: 1,
      fournisseur: "Sponsor",
      imageUrl: null,
      sponsorId: null,
      raffle: { id: "raffle-1", titre: "Soirée finale", statut: "OUVERT" },
      sponsor: null,
      _count: { winners: 0 },
    },
  ]);
  render(<AdminSectionPage section="lots" />);
  expect(
    (
      await screen.findByRole("img", { name: "Illustration du lot Console" })
    ).getAttribute("src"),
  ).toBe("https://cdn.example.test/console.jpg");
  expect(
    screen.getByRole("img", {
      name: "Aucune image fournie pour le lot Carte cadeau",
    }),
  ).toBeTruthy();
  expect(screen.queryByText("Image non fournie")).toBeNull();
});

test("affiche la valeur et le fournisseur contractuels dans la ligne d’inventaire", async () => {
  listerLotsAdmin.mockResolvedValueOnce([{
    id: "lot-density",
    raffleId: "raffle-1",
    nom: "Casque premium",
    valeurEstimee: "149,99 €",
    quantite: 5,
    fournisseur: "Partenaire audio",
    imageUrl: null,
    raffle: { id: "raffle-1", titre: "Tirage spécial" },
    sponsor: null,
    _count: { winners: 0 },
  }]);

  render(<AdminSectionPage section="lots" />);

  expect(await screen.findByText("149,99 €")).toBeDefined();
  expect(screen.getByText("Partenaire audio")).toBeDefined();
  expect(screen.queryByText("Non renseigné")).toBeNull();
});

test("remplace une image de lot cassée par le fallback contractuel", async () => {
  listerLotsAdmin.mockResolvedValueOnce([{
    id: "lot-broken-image",
    raffleId: "raffle-1",
    nom: "Console indisponible",
    valeurEstimee: "499 €",
    quantite: 2,
    fournisseur: "Sponsor",
    imageUrl: "https://cdn.example.test/broken.jpg",
    sponsorId: null,
    raffle: { id: "raffle-1", titre: "Soirée finale", statut: "OUVERT" },
    sponsor: null,
    _count: { winners: 0 },
  }]);
  render(<AdminSectionPage section="lots" />);
  const image = await screen.findByRole("img", { name: "Illustration du lot Console indisponible" });
  fireEvent.error(image);
  expect(screen.queryByRole("img", { name: "Illustration du lot Console indisponible" })).toBeNull();
  expect(screen.getByRole("img", { name: "Aucune image fournie pour le lot Console indisponible" })).toBeDefined();
});

test.skip("ancienne vue du détail et de qualification des signalements remplacée par ModerationAdminV3", async () => {
  const user = userEvent.setup();
  render(<AdminSectionPage section="moderation" />);
  await screen.findByRole("button", { name: /FRAUDE/ });
  await user.click(screen.getByRole("button", { name: "Voir le détail complet" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/Preuves disponibles/)).toBeTruthy();
  expect(within(dialog).getByText(/Données utilisateur disponibles/)).toBeTruthy();
  expect(detailSignalement).toHaveBeenCalledWith("flag-1");
  await user.click(screen.getByRole("button", { name: /Marquer examinée/ }));
  await waitFor(() =>
    expect(modifierSignalement).toHaveBeenCalledWith("flag-1", "EXAMINEE", ""),
  );
});

test.skip("ancienne file de modération remplacée par ModerationAdminV3", async () => {
  const user = userEvent.setup();
  render(<AdminSectionPage section="moderation" />);

  expect(await screen.findAllByText("ada@example.test")).toHaveLength(2);
  await user.click(screen.getByRole("button", { name: "Voir le détail complet" }));
  expect(await screen.findAllByText("ada@example.test")).toHaveLength(3);
});

test.skip("ancienne pagination de modération remplacée par ModerationAdminV3", async () => {
  render(<AdminSectionPage section="moderation" />);

  expect(
    await screen.findByRole("button", { name: "Page précédente" }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Page suivante" })).toBeTruthy();
});

test("réserve une cible tactile de 44 px à la modération", () => {
  expect(adminSharedCss).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-record \{[^}]*min-height: 44px;/);
  expect(adminSharedCss).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-pagination button \{[^}]*min-width: 44px;[^}]*min-height: 44px;/);
});

test("applique la densité et la hiérarchie DASH-V3 aux écrans admin secondaires", () => {
  expect(adminSharedCss).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-kpis \{/);
  expect(adminSharedCss).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-timeline li \{/);
  expect(adminSharedCss).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-modal-body \{/);
  expect(adminSharedCss).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-workspace-master-detail \{/);
});

test.skip("ancienne pagination précédente remplacée par ModerationAdminV3", async () => {
  render(<AdminSectionPage section="moderation" />);

  const precedent = await screen.findByRole("button", {
    name: "Page précédente",
  });
  expect(precedent.hasAttribute("disabled")).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Page suivante" })
      .getAttribute("aria-label"),
  ).toBe("Page suivante");
});

test.skip("ancienne pagination suivante remplacée par ModerationAdminV3", async () => {
  const user = userEvent.setup();
  listerSignalements.mockResolvedValueOnce(
    Array.from({ length: 11 }, (_, index) => ({
      id: `flag-${index}`,
      type: "FRAUDE",
      details: "",
      statut: "OUVERTE",
      createdAt: "2026-01-01",
      user: {
        id: `user-${index}`,
        pseudo: `Ada ${index}`,
        email: `ada-${index}@example.test`,
      },
      watchSession: null,
    })),
  );
  render(<AdminSectionPage section="moderation" />);

  const suivant = await screen.findByRole("button", { name: "Page suivante" });
  expect(suivant.hasAttribute("disabled")).toBe(false);
  await user.click(suivant);
  expect(
    screen
      .getByRole("button", { name: "Page précédente" })
      .hasAttribute("disabled"),
  ).toBe(false);
  expect(
    screen
      .getByRole("button", { name: "Page suivante" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Page suivante" })
      .getAttribute("aria-label"),
  ).toBe("Page suivante");
});

test.skip("ancienne navigation clavier de pagination remplacée par ModerationAdminV3", async () => {
  const user = userEvent.setup();
  listerSignalements.mockResolvedValueOnce(
    Array.from({ length: 11 }, (_, index) => ({
      id: `focus-flag-${index}`,
      type: "FRAUDE",
      details: "",
      statut: "OUVERTE",
      createdAt: "2026-01-01",
      user: {
        id: `focus-user-${index}`,
        pseudo: `Focus ${index}`,
        email: `focus-${index}@example.test`,
      },
      watchSession: null,
    })),
  );
  render(<AdminSectionPage section="moderation" />);

  const suivant = await screen.findByRole("button", { name: "Page suivante" });
  suivant.focus();
  await user.keyboard("{Enter}");
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Page précédente" }),
    ),
  );

  await user.keyboard("{Enter}");
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Page suivante" }),
    ),
  );
  expect(document.activeElement?.tagName).toBe("BUTTON");
});
