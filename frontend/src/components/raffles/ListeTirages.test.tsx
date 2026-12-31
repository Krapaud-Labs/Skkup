import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ErreurApi } from "@/lib/api";
import { ListeTirages } from "./ListeTirages";

vi.mock("@/lib/raffles", () => ({
  listerTirages: vi.fn(),
  recupererResultat: vi.fn(),
}));
vi.mock("@/lib/dashboard", () => ({ inscrireTirage: vi.fn() }));

const { listerTirages, recupererResultat } = await import("@/lib/raffles");
const { inscrireTirage } = await import("@/lib/dashboard");
const push = vi.hoisted(() => vi.fn());
const langueActive = vi.hoisted(() => ({ value: "fr" as "fr" | "en" }));
const cheminActif = vi.hoisted(() => ({ value: "/" }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => cheminActif.value }));
vi.mock("@/components/i18n/LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("@/components/i18n/LanguageProvider")>("@/components/i18n/LanguageProvider");
  return { ...actual, useLanguage: () => ({ langue: langueActive.value, definirLangue: () => undefined }) };
});

beforeEach(() => {
  langueActive.value = "fr";
  cheminActif.value = "/";
  vi.clearAllMocks();
});

describe("ListeTirages", () => {
  test("ne recharge pas les tirages publics au changement de langue", async () => {
    vi.mocked(listerTirages).mockResolvedValue([]);
    const rendu = render(<ListeTirages />);
    await screen.findByText("Aucun tirage n’est encore programmé.");
    expect(screen.getByRole("group", { name: "Statut des tirages" }).querySelectorAll("button")).toHaveLength(6);
    expect(listerTirages).toHaveBeenCalledOnce();

    langueActive.value = "en";
    rendu.rerender(<ListeTirages />);

    expect(await screen.findByText("No draw is scheduled yet.")).toBeDefined();
    expect(listerTirages).toHaveBeenCalledOnce();
  });

  test("montre le beacon en attente, les participations figées et aucun gagnant public", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-beacon-pending",
      titre: "Tirage en attente",
      description: "Résultat pas encore vérifié.",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2026-08-20T18:00:00.000Z",
      statut: "EN_ATTENTE_BEACON",
      resultatPublieAt: null,
      randomnessProtocolVersion: "drand-quicknet-v1",
      drandChainHash: "quicknet-chain",
      drandRound: "7654321",
      drandScheduledAt: "2026-08-20T18:00:03.000Z",
      participantsFrozenAt: "2026-08-20T18:00:00.000Z",
      empreinteParticipants: "participants-sha256",
      nombreParticipants: 12,
      ticketsDistribues: 12,
      lots: [{ id: "lot-1", nom: "Carte cadeau", valeurEstimee: 50, quantite: 1, fournisseur: null }],
    }]);

    render(<ListeTirages />);

    expect(await screen.findAllByText("En attente du beacon")).toHaveLength(3);
    expect(screen.getByText("Les participations sont figées. Le résultat est en attente de vérification du beacon drand prévu.")).toBeDefined();
    expect(screen.getByText(/Ronde prévue : 7654321/u)).toBeDefined();
    expect(screen.getByText(/Aucun gagnant n’est publié avant la vérification/u)).toBeDefined();
    expect(document.querySelector(".skuup-raffle-status-beacon-pending")).not.toBeNull();
    expect(screen.queryByRole("heading", { name: "Gagnants" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Participer/u })).toBeNull();
    expect(recupererResultat).not.toHaveBeenCalled();
  });

  test("marque une ronde manquée sans publier de gagnant ni proposer d’action", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-beacon-missed",
      titre: "Tirage sans ronde",
      description: "La ronde prévue est passée.",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2026-08-20T18:00:00.000Z",
      statut: "RONDE_MANQUEE",
      resultatPublieAt: null,
      randomnessProtocolVersion: "drand-quicknet-v1",
      drandRound: "7654321",
      ticketsDistribues: 0,
      lots: [],
    }]);

    render(<ListeTirages />);

    expect(await screen.findAllByText("Ronde prévue manquée")).toHaveLength(4);
    expect(document.querySelector(".skuup-raffle-status-beacon-missed")).not.toBeNull();
    expect(screen.getByText("Aucun gagnant n’a été publié pour ce tirage.")).toBeDefined();
    expect(screen.queryByRole("heading", { name: "Gagnants" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Participer/u })).toBeNull();
    expect(recupererResultat).not.toHaveBeenCalled();
  });

  test("affiche les tirages et les gagnants publiés", async () => {
    vi.mocked(listerTirages).mockResolvedValue([
      {
        id: "tirage-1",
        titre: "Tirage hebdomadaire",
        description: "Une chance de gagner.",
        dateOuverture: "2026-08-15T18:00:00.000Z",
        dateTirage: "2026-08-20T18:00:00.000Z",
        statut: "TIRE",
        resultatPublieAt: "2026-08-20T18:01:00.000Z",
        ticketsDistribues: 12,
        lots: [{ id: "lot-1", nom: "Carte cadeau", valeurEstimee: 50, quantite: 1, fournisseur: null }],
      },
    ]);
    vi.mocked(recupererResultat).mockResolvedValue({
      id: "tirage-1",
      gagnants: [{ lotId: "lot-1", lotNom: "Carte cadeau", ticketId: "ticket-1", pseudo: "Ada" }],
    });

    render(<ListeTirages />);

    expect((await screen.findAllByText("Tirage hebdomadaire")).length).toBe(2);
    expect(await screen.findByText(/Ada/)).toBeDefined();
    expect(screen.getAllByText(/Carte cadeau/)).toHaveLength(3);
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("group", { name: "Statut des tirages" })).toBeDefined();
    const selection = screen.getByRole("button", { name: /Tirage hebdomadaire/ });
    expect(selection.querySelector(".skuup-raffle-card-status-line")).toBeNull();
    expect(selection.querySelector(".skuup-raffle-card-media .skuup-raffle-status")).not.toBeNull();
    expect(selection.querySelector(".skuup-raffle-card-media img")?.getAttribute("src")).toContain("ticket.png");
    expect(selection.getAttribute("aria-pressed")).toBe("true");
    expect(selection.getAttribute("aria-controls")).toBe("raffle-detail-tirage-1");
    expect(screen.getByText("1 résultat")).toBeDefined();
    const detail = document.getElementById("raffle-detail-tirage-1");
    expect(detail?.querySelector(".skuup-raffle-art img")?.getAttribute("src")).toContain("ticket.png");
    expect(detail?.getAttribute("aria-labelledby")).toBe("raffle-detail-title-tirage-1");
    expect(detail?.getAttribute("aria-live")).toBe("polite");
    expect(screen.getByRole("heading", { name: "Tirage hebdomadaire" }).id).toBe("raffle-detail-title-tirage-1");
  });

  test("remplace une image distante de lot en erreur par les pictogrammes de tirage et de cadeau", async () => {
    cheminActif.value = "/tirages";
    const imageUrl = "https://cdn.example.test/prize.png";
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-image-erreur",
      titre: "Tirage illustré",
      description: "",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2030-08-20T18:00:00.000Z",
      statut: "OUVERT",
      resultatPublieAt: null,
      ticketsDistribues: 4,
      lots: [{ id: "lot-image-erreur", nom: "Bon cadeau", valeurEstimee: null, quantite: 1, fournisseur: null, imageUrl }],
    }]);

    render(<ListeTirages />);

    const selection = await screen.findByRole("button", { name: /Tirage illustré/ });
    const imageCarte = selection.querySelector(".skuup-raffle-card-media img");
    expect(imageCarte?.getAttribute("src")).toBe(imageUrl);
    fireEvent.error(imageCarte!);

    await waitFor(() => {
      expect(selection.querySelector(".skuup-raffle-card-media img")?.getAttribute("src")).toContain("raffle-ticket.png");
      expect(document.querySelector(".skuup-raffle-art img")?.getAttribute("src")).toContain("raffle-ticket.png");
      expect(document.querySelector(".skuup-raffle-prizes li img")?.getAttribute("src")).toContain("gift-box.png");
    });
  });

  test("uses the compact Viewer card composition on the dashboard route", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-dashboard",
      titre: "Tirage dashboard",
      description: "Une description utile pour lire le tirage sans encombrer la carte.",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2030-08-20T18:00:00.000Z",
      statut: "OUVERT",
      resultatPublieAt: null,
      ticketsDistribues: 4,
      lots: [{ id: "lot-dashboard", nom: "Lot synthétique", valeurEstimee: null, quantite: 1, fournisseur: null, imageUrl: "https://example.test/lot.png" }],
    }]);

    render(<ListeTirages />);

    const selection = await screen.findByRole("button", { name: /Tirage dashboard/ });
    expect(selection.querySelector(".skuup-raffle-card-status-line")).not.toBeNull();
    expect(selection.querySelector(".skuup-raffle-card-media .skuup-raffle-status")).toBeNull();
    expect(selection.querySelector(".skuup-raffle-viewer-ticket")?.getAttribute("aria-hidden")).toBe("true");
    expect(selection.querySelector(".skuup-raffle-card-description")?.textContent).toContain("description utile");
    expect(Array.from(selection.querySelector(".skuup-raffle-card-body")!.children).map((element) => {
      if (element.classList.contains("skuup-raffle-card-status-line")) return "status";
      if (element.classList.contains("skuup-raffle-card-title")) return "title";
      if (element.classList.contains("skuup-raffle-card-prize")) return "prize";
      if (element.classList.contains("skuup-raffle-card-description")) return "description";
      if (element.classList.contains("skuup-raffle-card-meta")) return "metadata";
      return "unexpected";
    })).toEqual(["title", "status", "prize", "description", "metadata"]);
    const detail = document.getElementById("raffle-detail-tirage-dashboard");
    expect(detail?.querySelector(".skuup-raffle-art")).not.toBeNull();
    expect(detail?.querySelector(".skuup-raffle-art img")?.getAttribute("src")).toBe("https://example.test/lot.png");
  });

  test("shows the ticket pictogram in the Viewer list and uses it as the detail fallback", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-dashboard-sans-image",
      titre: "Tirage sans image",
      description: "",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2030-08-20T18:00:00.000Z",
      statut: "OUVERT",
      resultatPublieAt: null,
      ticketsDistribues: 0,
      lots: [],
    }]);

    render(<ListeTirages />);

    const selection = await screen.findByRole("button", { name: /Tirage sans image/ });
    expect(selection.querySelector(".skuup-raffle-viewer-ticket")?.getAttribute("aria-hidden")).toBe("true");
    const detail = document.getElementById("raffle-detail-tirage-dashboard-sans-image");
    expect(detail?.querySelector(".skuup-raffle-art-ticket img")?.getAttribute("src")).toContain("raffle-ticket.png");
  });

  test("affiche un état vide", async () => {
    vi.mocked(listerTirages).mockResolvedValue([]);
    render(<ListeTirages />);
    expect(await screen.findByText(/Aucun tirage/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Lire le règlement" }).getAttribute("href")).toBe("/reglement");
  });

  test("conserve la structure liste/détail du dashboard quand aucun tirage n’existe", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([]);

    const { container } = render(<ListeTirages viewer />);

    expect(await screen.findByRole("heading", { name: "Liste de tirages" })).toBeDefined();
    expect(screen.getByRole("textbox", { name: "Rechercher un tirage" })).toBeDefined();
    const filtres = screen.getByRole("group", { name: "Statut des tirages" });
    expect(filtres.querySelectorAll("button")).toHaveLength(4);
    expect(screen.getAllByText("Aucun tirage n’est encore programmé.")).toHaveLength(2);
    expect(container.querySelector(".skuup-raffles-master-detail .skuup-raffles-list-column")).not.toBeNull();
    const emptyDetail = container.querySelector(".skuup-raffles-master-detail .skuup-raffle-detail-empty");
    expect(emptyDetail).not.toBeNull();
    expect(emptyDetail?.children).toHaveLength(1);
    expect(emptyDetail?.firstElementChild?.tagName).toBe("DIV");
    expect(emptyDetail?.querySelector("div")?.textContent).toContain("Aucun tirage n’est encore programmé.");
    expect(container.querySelector(".skuup-raffles-empty-workspace")).toBeNull();
  });

  test("affiche quatre filtres Viewer en français et anglais sans retirer les statuts beacon du détail", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([
      {
        id: "tirage-ouvert",
        titre: "Tirage ouvert",
        description: "",
        dateOuverture: "2026-08-15T18:00:00.000Z",
        dateTirage: "2030-08-20T18:00:00.000Z",
        statut: "OUVERT",
        resultatPublieAt: null,
        ticketsDistribues: 4,
        lots: [],
      },
      {
        id: "tirage-cloture",
        titre: "Tirage clôturé",
        description: "",
        dateOuverture: "2026-08-15T18:00:00.000Z",
        dateTirage: "2026-08-20T18:00:00.000Z",
        statut: "CLOTURE",
        resultatPublieAt: null,
        ticketsDistribues: 8,
        lots: [],
      },
      {
        id: "tirage-beacon",
        titre: "Tirage en vérification",
        description: "Le tirage attend la vérification publique.",
        dateOuverture: "2026-08-15T18:00:00.000Z",
        dateTirage: "2026-08-20T18:00:00.000Z",
        statut: "EN_ATTENTE_BEACON",
        resultatPublieAt: null,
        randomnessProtocolVersion: "drand-quicknet-v1",
        drandChainHash: "quicknet-chain",
        drandRound: "7654321",
        drandScheduledAt: "2026-08-20T18:00:03.000Z",
        participantsFrozenAt: "2026-08-20T18:00:00.000Z",
        empreinteParticipants: "participants-sha256",
        nombreParticipants: 12,
        ticketsDistribues: 12,
        lots: [],
      },
      {
        id: "tirage-ronde-manquee",
        titre: "Tirage sans ronde",
        description: "La ronde prévue est passée.",
        dateOuverture: "2026-08-15T18:00:00.000Z",
        dateTirage: "2026-08-20T18:00:00.000Z",
        statut: "RONDE_MANQUEE",
        resultatPublieAt: null,
        randomnessProtocolVersion: "drand-quicknet-v1",
        drandRound: "7654321",
        ticketsDistribues: 0,
        lots: [],
      },
    ]);

    const rendu = render(<ListeTirages viewer />);
    const { container } = rendu;

    expect(await screen.findByRole("heading", { name: "Liste de tirages" })).toBeDefined();
    expect(screen.getByRole("textbox", { name: "Rechercher un tirage" })).toBeDefined();
    const filtres = screen.getByRole("group", { name: "Statut des tirages" });
    expect(filtres.querySelectorAll("button")).toHaveLength(4);
    expect(filtres.querySelector("button[aria-pressed='true']")?.textContent).toBe("Tous4");
    expect(Array.from(filtres.querySelectorAll("button"), (button) => button.textContent)).toEqual([
      "Tous4",
      "Ouvert1",
      "Clôturé1",
      "Résultat publié0",
    ]);
    expect(filtres.querySelector("button[aria-pressed='false']")?.textContent).toBe("Ouvert1");
    expect(Array.from(filtres.querySelectorAll("button"), (button) => button.textContent).join(" ")).not.toMatch(/En attente du beacon|Ronde prévue manquée/u);
    expect(container.querySelector(".skuup-raffle-status-beacon-pending")?.textContent).toBe("En attente du beacon");
    expect(container.querySelector(".skuup-raffle-status-beacon-missed")?.textContent).toBe("Ronde prévue manquée");
    expect(container.querySelector(".skuup-raffles-master-detail .skuup-raffles-list-column")).not.toBeNull();
    expect(container.querySelector(".skuup-raffles-master-detail .skuup-raffle-detail#raffle-detail-tirage-ouvert")).not.toBeNull();
    expect(container.querySelector(".skuup-raffles-empty-workspace")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Tirage en vérification/u }));
    expect(await screen.findByText(/Le résultat est en attente de vérification/u)).toBeDefined();

    langueActive.value = "en";
    rendu.rerender(<ListeTirages viewer />);

    const filtresAnglais = screen.getByRole("group", { name: "Draw status" });
    expect(Array.from(filtresAnglais.querySelectorAll("button"), (button) => button.textContent)).toEqual([
      "All4",
      "Open1",
      "Closed1",
      "Result published0",
    ]);
    expect(Array.from(filtresAnglais.querySelectorAll("button"), (button) => button.textContent).join(" ")).not.toMatch(/Waiting for beacon|Scheduled round missed/u);
    expect(container.querySelector(".skuup-raffle-status-beacon-pending")?.textContent).toBe("Waiting for beacon");
    expect(container.querySelector(".skuup-raffle-status-beacon-missed")?.textContent).toBe("Scheduled round missed");
  });

  test("garde le panneau détail si recherche et filtres ne trouvent aucun tirage", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-unique",
      titre: "Tirage disponible",
      description: "",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2030-08-20T18:00:00.000Z",
      statut: "OUVERT",
      resultatPublieAt: null,
      ticketsDistribues: 4,
      lots: [],
    }]);

    render(<ListeTirages />);

    const recherche = await screen.findByRole("textbox", { name: "Rechercher un tirage" });
    await userEvent.setup().type(recherche, "aucune correspondance");

    expect(await screen.findAllByText("Aucun tirage ne correspond à ce filtre.")).toHaveLength(2);
    expect(document.querySelector(".skuup-raffles-master-detail .skuup-raffle-detail-empty")).not.toBeNull();
    expect(screen.queryByRole("link", { name: "Lire le règlement" })).toBeNull();
  });

  test("normalise les lots absents sans masquer le tirage", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-lots-invalides", titre: "Tirage robuste", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "CLOTURE", resultatPublieAt: null, ticketsDistribues: 1, lots: null as never,
    }]);

    render(<ListeTirages />);

    expect((await screen.findAllByText("Tirage robuste")).length).toBeGreaterThan(0);
    expect(document.querySelector(".skuup-raffle-summary")?.textContent).toContain("0lot à gagner");
    expect(screen.getByText("Aucun lot n’est publié pour ce tirage.")).toBeDefined();
  });

  test("signale une réponse racine invalide comme erreur globale", async () => {
    vi.mocked(listerTirages).mockResolvedValue(null as never);
    render(<ListeTirages />);

    expect((await screen.findByRole("alert")).textContent).toBe("Impossible de charger les tirages pour le moment.");
  });

  test("affiche un libellé traduit pour les dates invalides", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-date-invalide", titre: "Tirage date invalide", description: "", dateOuverture: "date-invalide", dateTirage: "date-invalide", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 1, lots: [],
    }]);

    render(<ListeTirages />);

    expect(await screen.findAllByText("Date indisponible")).toHaveLength(5);
  });

  test("shows the official play icon on the dashboard participation button", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-dashboard-ouvert",
      titre: "Tirage dashboard ouvert",
      description: "",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2026-08-20T18:00:00.000Z",
      statut: "OUVERT",
      resultatPublieAt: null,
      ticketsDistribues: 4,
      lots: [],
    }]);

    render(<ListeTirages />);

    const participate = await screen.findByRole("button", { name: "Participer" });
    const icon = participate.querySelector("img");
    expect(icon?.getAttribute("src")).toContain("play-button.png");
    expect(icon?.getAttribute("width")).toBe("31");
    expect(icon?.getAttribute("height")).toBe("31");
  });

  test("affiche l'erreur de l'API", async () => {
    vi.mocked(listerTirages).mockRejectedValue(new ErreurApi("Service indisponible.", 503));
    render(<ListeTirages />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Service indisponible."));
  });

  test("permet de participer à un tirage ouvert et confirme le ticket", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-ouvert", titre: "Tirage ouvert", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);
    vi.mocked(inscrireTirage).mockResolvedValue({ ticketId: "abc", raffleId: "tirage-ouvert" });

    render(<ListeTirages />);

    await userEvent.click(await screen.findByRole("button", { name: "Participer au tirage" }));
    expect(await screen.findByText("Participation enregistrée. Ton ticket est prêt.")).toBeDefined();
    expect(inscrireTirage).toHaveBeenCalledWith("tirage-ouvert");
  });

  test("utilise la langue courante quand une participation se termine après un changement de langue", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-langue", titre: "Tirage langue", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);
    let rejeter!: (raison: unknown) => void;
    vi.mocked(inscrireTirage).mockReturnValue(new Promise((_, reject) => { rejeter = reject; }));

    const rendu = render(<ListeTirages />);
    await userEvent.click(await screen.findByRole("button", { name: "Participer au tirage" }));
    langueActive.value = "en";
    rendu.rerender(<ListeTirages />);
    rejeter(new Error("network"));

    expect(await screen.findByText("Entry is temporarily unavailable.")).toBeDefined();
  });

  test("redirige vers la connexion uniquement quand la participation renvoie 401", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-auth", titre: "Tirage authentifié", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);
    vi.mocked(inscrireTirage).mockRejectedValue(new ErreurApi("Connexion requise.", 401));

    render(<ListeTirages />);

    await userEvent.click(await screen.findByRole("button", { name: "Participer au tirage" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/connexion"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("conserve une erreur métier sans redirection", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-metier", titre: "Tirage métier", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);
    vi.mocked(inscrireTirage).mockRejectedValue(new ErreurApi("Solde insuffisant.", 403));

    render(<ListeTirages />);

    await userEvent.click(await screen.findByRole("button", { name: "Participer au tirage" }));
    expect(await screen.findByText("Solde insuffisant.")).toBeDefined();
    expect(push).not.toHaveBeenCalled();
  });

  test("affiche une erreur de conflit 409 sans redirection lors de la participation", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-conflit", titre: "Tirage déjà joué", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);
    vi.mocked(inscrireTirage).mockRejectedValue(new ErreurApi("Participation déjà enregistrée.", 409));

    render(<ListeTirages />);

    await userEvent.click(await screen.findByRole("button", { name: "Participer au tirage" }));
    expect(await screen.findByText("Participation déjà enregistrée.")).toBeDefined();
    expect(push).not.toHaveBeenCalled();
  });

  test("affiche le message de repli quand la participation échoue sur le réseau", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-reseau", titre: "Tirage réseau", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);
    vi.mocked(inscrireTirage).mockRejectedValue(new Error("network failure"));

    render(<ListeTirages />);

    await userEvent.click(await screen.findByRole("button", { name: "Participer au tirage" }));
    expect(await screen.findByText("Participation indisponible pour le moment.")).toBeDefined();
    expect(push).not.toHaveBeenCalled();
  });

  test("charge et affiche les gagnants du tirage sélectionné sur le dashboard avec son résumé segmenté", async () => {
    cheminActif.value = "/dashboard/tirages";
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-publie-dashboard",
      titre: "Finale publiée",
      description: "Résultat disponible.",
      dateOuverture: "2026-08-15T18:00:00.000Z",
      dateTirage: "2026-08-20T18:00:00.000Z",
      statut: "TIRE",
      resultatPublieAt: "2026-08-20T18:01:00.000Z",
      ticketsDistribues: 24,
      lots: [{ id: "lot-dashboard", nom: "Console", valeurEstimee: 450, quantite: 1, fournisseur: null }],
    }]);
    vi.mocked(recupererResultat).mockResolvedValue({
      id: "tirage-publie-dashboard",
      gagnants: [{ lotId: "lot-dashboard", lotNom: "Console", ticketId: "ticket-dashboard", pseudo: "Mina" }],
    });

    render(<ListeTirages viewer />);

    expect(await screen.findByText("Mina")).toBeDefined();
    expect(screen.getByText("Console", { selector: ".skuup-raffle-result li span" })).toBeDefined();
    expect(recupererResultat).toHaveBeenCalledWith("tirage-publie-dashboard");
    const summary = screen.getByRole("group", { name: "Résumé du tirage" });
    expect(summary.classList.contains("skuup-raffle-summary-dashboard")).toBe(true);
    const segments = summary.querySelectorAll(":scope > div");
    expect(segments).toHaveLength(2);
    expect(segments[0]?.querySelector(".skuup-raffle-summary-copy > span")?.textContent).toBe("lot à gagner");
    expect(segments[0]?.querySelector(".skuup-raffle-summary-copy > strong")?.textContent).toBe("1");
    expect(segments[1]?.querySelector(".skuup-raffle-summary-copy > span")?.textContent).toBe("tickets distribués");
    expect(segments[1]?.querySelector(".skuup-raffle-summary-copy > strong")?.textContent).toBe("24");
  });

  test("calcule le temps restant depuis la date contractuelle du tirage ouvert", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-futur", titre: "Tirage futur", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2030-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 4, lots: [],
    }]);

    render(<ListeTirages />);

    expect(await screen.findByText("avant le tirage")).toBeDefined();
    expect(screen.getAllByText(/j .* h|h .* min/)).toHaveLength(2);
    const annonces = screen.getAllByRole("status", { name: "Temps restant avant le tirage" });
    expect(annonces).toHaveLength(2);
    expect(annonces.every((annonce) => annonce.getAttribute("aria-live") === "polite")).toBe(true);
    expect(annonces.find((annonce) => annonce.getAttribute("aria-atomic") === "true")).toBeDefined();
  });

  test("isole une erreur de résultat et permet de relancer ce résultat", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-1", titre: "Tirage publié", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "TIRE", resultatPublieAt: "2026-08-20T18:01:00.000Z", ticketsDistribues: 1, lots: [],
    }]);
    vi.mocked(recupererResultat)
      .mockRejectedValueOnce(new ErreurApi("Résultat indisponible.", 503))
      .mockResolvedValueOnce({ id: "tirage-1", gagnants: [] });

    render(<ListeTirages />);

    expect(await screen.findByText("Résultat indisponible.")).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText(/Aucun gagnant/)).toBeDefined();
    expect(recupererResultat).toHaveBeenCalledTimes(2);
  });

  test.each([
    [404, "Résultat introuvable."],
    [500, "Erreur temporaire du résultat."],
  ])("permet de relancer un résultat en erreur %s", async (statut, message) => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: `tirage-${statut}`, titre: `Tirage erreur ${statut}`, description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "TIRE", resultatPublieAt: "2026-08-20T18:01:00.000Z", ticketsDistribues: 1, lots: [],
    }]);
    vi.mocked(recupererResultat)
      .mockRejectedValueOnce(new ErreurApi(message, statut))
      .mockResolvedValueOnce({ id: `tirage-${statut}`, gagnants: [] });

    render(<ListeTirages />);

    expect(await screen.findByText(message)).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Aucun gagnant pour ce tirage.")).toBeDefined();
    expect(recupererResultat).toHaveBeenCalledTimes(2);
  });

  test("isole les résultats de plusieurs tirages publiés", async () => {
    vi.mocked(listerTirages).mockResolvedValue([
      {
        id: "tirage-publie-a", titre: "Tirage publié A", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "TIRE", resultatPublieAt: "2026-08-20T18:01:00.000Z", ticketsDistribues: 1, lots: [{ id: "lot-a", nom: "Lot A", valeurEstimee: null, quantite: 1, fournisseur: null }],
      },
      {
        id: "tirage-publie-b", titre: "Tirage publié B", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-21T18:00:00.000Z", statut: "TIRE", resultatPublieAt: "2026-08-21T18:01:00.000Z", ticketsDistribues: 2, lots: [{ id: "lot-b", nom: "Lot B", valeurEstimee: 25, quantite: 1, fournisseur: null }],
      },
    ]);
    vi.mocked(recupererResultat).mockImplementation(async (id) => id === "tirage-publie-a"
      ? { id, gagnants: [{ lotId: "lot-a", lotNom: "Lot A", ticketId: "ticket-a", pseudo: "Ada" }] }
      : { id, gagnants: [{ lotId: "lot-b", lotNom: "Lot B", ticketId: "ticket-b", pseudo: "Grace" }] });

    render(<ListeTirages />);

    expect(await screen.findByText("Ada")).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: /Tirage publié B/ }));
    expect(await screen.findByText("Grace")).toBeDefined();
    expect(screen.getAllByText("Lot B").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Lot B").length).toBeGreaterThan(0);
    expect(screen.queryByText("25 €")).toBeDefined();
  });

  test("affiche un lot sans image et sans valeur estimée", async () => {
    vi.mocked(listerTirages).mockResolvedValue([{
      id: "tirage-lot-sans-image", titre: "Tirage lot sans image", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "TIRE", resultatPublieAt: "2026-08-20T18:01:00.000Z", ticketsDistribues: 1, lots: [{ id: "lot-sans-image", nom: "Lot sans valeur", valeurEstimee: null, quantite: 1, fournisseur: null, imageUrl: null }],
    }]);
    vi.mocked(recupererResultat).mockResolvedValue({ id: "tirage-lot-sans-image", gagnants: [] });

    render(<ListeTirages />);

    expect(await screen.findByText("Lot sans valeur")).toBeDefined();
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Lots" })).toBeDefined();
  });

  test("filtre correctement un ensemble mixte ouvert, clôturé et publié", async () => {
    vi.mocked(listerTirages).mockResolvedValue([
      { id: "tirage-ouvert-mixte", titre: "Tirage ouvert mixte", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2030-08-20T18:00:00.000Z", statut: "OUVERT", resultatPublieAt: null, ticketsDistribues: 1, lots: [] },
      { id: "tirage-ferme-mixte", titre: "Tirage fermé mixte", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "CLOTURE", resultatPublieAt: null, ticketsDistribues: 2, lots: [] },
      { id: "tirage-tire-mixte", titre: "Tirage tiré mixte", description: "", dateOuverture: "2026-08-15T18:00:00.000Z", dateTirage: "2026-08-20T18:00:00.000Z", statut: "TIRE", resultatPublieAt: "2026-08-20T18:01:00.000Z", ticketsDistribues: 3, lots: [] },
    ]);
    vi.mocked(recupererResultat).mockResolvedValue({ id: "tirage-tire-mixte", gagnants: [] });

    render(<ListeTirages />);

    expect(await screen.findByText("3 résultats")).toBeDefined();
    const filtreCloture = screen.getAllByRole("button").find((button) => button.textContent?.startsWith("Clôturé"));
    expect(filtreCloture).toBeDefined();
    await userEvent.click(filtreCloture!);
    expect(await screen.findByText("1 résultat")).toBeDefined();
    expect(screen.getAllByText("Tirage fermé mixte").length).toBeGreaterThan(0);
    expect(screen.queryByText("Tirage ouvert mixte")).toBeNull();
    const filtreTire = screen.getAllByRole("button").find((button) => button.textContent?.startsWith("Résultat publié"));
    expect(filtreTire).toBeDefined();
    await userEvent.click(filtreTire!);
    expect((await screen.findAllByText("Tirage tiré mixte")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Tirage fermé mixte")).toBeNull();
  });
});
