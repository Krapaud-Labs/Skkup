import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ErreurApi } from "@/lib/api";
import { HistoriquePointsViewer } from "./HistoriquePointsViewer";
import { DashboardToastHost } from "./DashboardToastHost";
import { imagesForSource } from "@/test-utils/next-image";

const langue = vi.hoisted(() => ({ value: "fr" as "fr" | "en" }));
vi.mock("@/components/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ langue: langue.value }),
}));

vi.mock("@/lib/dashboard", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/dashboard")>();
  return {
    ...original,
    recupererHistoriquePoints: vi.fn(),
    recupererResumeDashboard: vi.fn(),
    sessionsDepuisResume: vi.fn(),
  };
});

const {
  recupererHistoriquePoints,
  recupererResumeDashboard,
  sessionsDepuisResume,
} = await import("@/lib/dashboard");

const historique = {
  transactions: [
    {
      id: "tx-1",
      userId: "user-1",
      type: "VISITE_QUOTIDIENNE" as const,
      montant: 5,
      createdAt: "2026-10-10T10:00:00.000Z",
    },
    {
      id: "tx-2",
      userId: "user-1",
      type: "CARTE_A_GRATTER" as const,
      montant: 20,
      createdAt: "2026-10-11T10:00:00.000Z",
    },
  ],
  page: 1,
  limit: 10,
  total: 12,
  totalPages: 2,
};

const resume = {
  profil: {
    id: "user-1",
    pseudo: "Viewer",
    soldePoints: 25,
    streakActuel: 2,
    streakMax: 4,
    dernierCheckinAt: null,
    derniereVisiteAt: "2026-10-11T10:00:00.000Z",
  },
  visionnage: { secondesValidees: 0, sessions: 0 },
  activite: { ticketsTirage: 0, cartesAGratterDisponibles: 0 },
  transactionsRecentes: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  langue.value = "fr";
  vi.mocked(recupererHistoriquePoints).mockResolvedValue(historique);
  vi.mocked(recupererResumeDashboard).mockResolvedValue(resume);
  vi.mocked(sessionsDepuisResume).mockReturnValue([]);
});

describe("HistoriquePointsViewer", () => {
  test("affiche le glyphe points à côté du titre de page", async () => {
    render(<><DashboardToastHost langue="fr" /><HistoriquePointsViewer /></>);
    const title = await screen.findByRole("heading", { level: 1, name: "Historique des points" });
    expect(imagesForSource(title, "/assets/icons/ui/points-128.webp")).toHaveLength(1);
  });

  test("affiche les mouvements, le détail sélectionné et les sessions vides", async () => {
    render(<><DashboardToastHost langue={langue.value} /><HistoriquePointsViewer /></>);

    expect(await screen.findByRole("heading", { name: "Historique des points" })).toBeDefined();
    expect(screen.getByRole("row", { name: /Visite quotidienne/ }).textContent).toContain("+5 pts");
    expect(screen.getByRole("row", { name: /Carte à gratter/ }).textContent).toContain("+20 pts");
    expect(screen.getByRole("heading", { name: "Visite quotidienne" })).toBeDefined();
    expect(screen.getByText(/Aucune session de visionnage/)).toBeDefined();
    expect(screen.getByRole("button", { name: "Précédente" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Suivante" })).toHaveProperty("disabled", false);
  });

  test("filtre les mouvements par type et met à jour le total affiché", async () => {
    const user = userEvent.setup();
    render(<><DashboardToastHost langue={langue.value} /><HistoriquePointsViewer /></>);
    await screen.findByRole("row", { name: /Visite quotidienne/ });

    await user.selectOptions(screen.getByLabelText("Type"), "CARTE_A_GRATTER");

    expect(screen.queryByRole("row", { name: /Visite quotidienne/ })).toBeNull();
    expect(screen.getByRole("row", { name: /Carte à gratter/ }).textContent).toContain("+20 pts");
    expect(screen.getByText("+20 pts", { selector: "strong" })).toBeDefined();
  });

  test("affiche et filtre un achat boutique dans l’historique en français", async () => {
    const user = userEvent.setup();
    vi.mocked(recupererHistoriquePoints).mockResolvedValue({
      ...historique,
      transactions: [{ id: "tx-shop", userId: "user-1", type: "SHOP_PURCHASE", montant: -100, createdAt: "2026-10-12T10:00:00.000Z" }],
    });
    render(<><DashboardToastHost langue={langue.value} /><HistoriquePointsViewer /></>);

    expect(await screen.findByRole("row", { name: /Achat boutique/ })).toBeDefined();
    await user.selectOptions(screen.getByLabelText("Type"), "SHOP_PURCHASE");
    expect(screen.getByRole("row", { name: /Achat boutique/ }).textContent).toContain("-100 pts");
    expect(screen.getByRole("heading", { name: "Achat boutique" })).toBeDefined();
  });

  test("affiche et filtre un achat boutique dans l’historique en anglais", async () => {
    const user = userEvent.setup();
    langue.value = "en";
    vi.mocked(recupererHistoriquePoints).mockResolvedValue({
      ...historique,
      transactions: [{ id: "tx-shop", userId: "user-1", type: "SHOP_PURCHASE", montant: -100, createdAt: "2026-10-12T10:00:00.000Z" }],
    });
    render(<><DashboardToastHost langue={langue.value} /><HistoriquePointsViewer /></>);

    expect(await screen.findByRole("row", { name: /Shop purchase/ })).toBeDefined();
    await user.selectOptions(screen.getByLabelText("Type"), "SHOP_PURCHASE");
    expect(screen.getByRole("row", { name: /Shop purchase/ }).textContent).toContain("-100 pts");
    expect(screen.getByRole("heading", { name: "Shop purchase" })).toBeDefined();
  });

  test("charge la page suivante avec la pagination", async () => {
    const user = userEvent.setup();
    vi.mocked(recupererHistoriquePoints)
      .mockResolvedValueOnce(historique)
      .mockResolvedValueOnce({ ...historique, page: 2, transactions: [] });

    render(<><DashboardToastHost langue={langue.value} /><HistoriquePointsViewer /></>);
    await screen.findByRole("row", { name: /Visite quotidienne/ });
    await user.click(screen.getByRole("button", { name: "Suivante" }));

    await waitFor(() => expect(recupererHistoriquePoints).toHaveBeenCalledWith(2));
    expect(screen.getByText("Aucun mouvement ne correspond à ces filtres.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Précédente" })).toHaveProperty("disabled", false);
  });

  test("affiche l'erreur API et relance le chargement avec Réessayer", async () => {
    const user = userEvent.setup();
    vi.mocked(recupererHistoriquePoints)
      .mockRejectedValueOnce(new ErreurApi("Service indisponible", 503))
      .mockResolvedValueOnce(historique);

    render(<><DashboardToastHost langue={langue.value} /><HistoriquePointsViewer /></>);
    expect((await screen.findByRole("alert")).textContent).toContain("Service indisponible");

    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.getByRole("row", { name: /Visite quotidienne/ })).toBeDefined());
    expect(recupererHistoriquePoints).toHaveBeenCalledTimes(2);
  });
});
