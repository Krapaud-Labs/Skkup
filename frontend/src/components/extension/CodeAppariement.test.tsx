import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ErreurApi } from "@/lib/api";
import { CodeAppariement } from "./CodeAppariement";

// ─── Doubles de navigation et d'API ──────────────────────────────────────────

const pousser = vi.fn();
const routeur = { push: pousser };
const langueTest = vi.hoisted(() => ({ value: "fr" as "fr" | "en" }));
vi.mock("next/navigation", () => ({
  useRouter: () => routeur,
}));
vi.mock("@/components/i18n/LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("@/components/i18n/LanguageProvider")>("@/components/i18n/LanguageProvider");
  return { ...actual, useLanguage: () => ({ langue: langueTest.value, definirLangue: () => undefined }) };
});

const genererCodeAppariement = vi.hoisted(() => vi.fn());
const listerAppareilsApparies = vi.hoisted(() => vi.fn());
const revoquerAppareil = vi.hoisted(() => vi.fn());
const notifications = vi.hoisted(() => ({ publish: vi.fn() }));
vi.mock("@/lib/dashboard-notifications", () => ({ publierNotificationDashboard: notifications.publish }));
vi.mock("@/lib/extension", () => ({
  genererCodeAppariement,
  listerAppareilsApparies,
  revoquerAppareil,
}));
const socketOn = vi.hoisted(() => vi.fn());
const socketOff = vi.hoisted(() => vi.fn());
const socketDisconnect = vi.hoisted(() => vi.fn());
vi.mock("@/lib/temps-reel", () => ({
  connecterTempsReel: () => ({
    on: socketOn,
    off: socketOff,
    disconnect: socketDisconnect,
  }),
  EVENEMENT_APPARIEMENTS_MIS_A_JOUR: "extension:pairings-updated",
}));

beforeEach(() => {
  vi.clearAllMocks();
  langueTest.value = "fr";
  listerAppareilsApparies.mockResolvedValue({ appareils: [] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("CodeAppariement", () => {
  it("permet d’ouvrir et de fermer les navigateurs associés par un lien texte sans icône", async () => {
    const user = userEvent.setup();
    render(<CodeAppariement />);

    const manage = screen.getByRole("button", { name: "Gérer les navigateurs associés" });
    expect(manage.querySelector("img, svg")).toBeNull();
    expect(manage.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("extension-devices-panel").getAttribute("data-open")).toBe("false");
    expect(document.querySelector(".skuup-extension-devices-backdrop")).toBeNull();
    await user.click(manage);
    const dialog = await screen.findByRole("dialog", { name: "Appareils associés" });
    const close = within(dialog).getByRole("button", { name: "Fermer les appareils associés" });
    const refresh = within(dialog).getByRole("button", { name: "Actualiser l’état" });
    expect(manage.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(close);
    expect(document.body.style.overflow).toBe("hidden");
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(refresh);
    await user.tab();
    expect(document.activeElement).toBe(close);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(manage.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(manage);
    expect(document.body.style.overflow).toBe("");
  });

  // ─── Génération et expiration du code ──────────────────────────────────────

  it("réserve l’emplacement du code sans afficher de faux code avant la demande", () => {
    render(<CodeAppariement />);

    expect(genererCodeAppariement).not.toHaveBeenCalled();
    const codeSlot = screen.getByTestId("extension-pairing-code-slot");
    expect(codeSlot.textContent).toContain("Le code apparaîtra ici");
    expect(codeSlot.className).toContain("border");
    expect(screen.queryByText(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/)).toBeNull();
    const button = screen.getByRole("button", { name: "Générer un code" });
    expect(button).toBeDefined();
    expect(button.className).toContain("skuup-button-primary");
    expect(button.querySelector("img")?.getAttribute("src")).toContain("key.png");
  });

  it("affiche le code généré et son temps restant", async () => {
    genererCodeAppariement.mockResolvedValue({
      code: "H4T7-K9MP-2XQZ",
      expireAt: new Date(Date.now() + 5 * 60_000).toISOString(),
    });

    render(<CodeAppariement />);
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code" }),
    );

    expect(await screen.findByText("H4T7-K9MP-2XQZ")).toBeDefined();
    expect(screen.getByText(/Valable encore [45]:\d\d/)).toBeDefined();
    expect(screen.queryByText("Le code apparaîtra ici")).toBeNull();
  });

  it("affiche les appareils exposés par le contrat et permet leur révocation", async () => {
    listerAppareilsApparies.mockResolvedValue({
      appareils: [
        {
          id: "pair-1",
          pairedAt: "2026-10-01T10:00:00.000Z",
          expireAt: "2026-10-31T10:00:00.000Z",
          statut: "ACTIF",
        },
      ],
    });
    revoquerAppareil.mockResolvedValue(undefined);

    render(<CodeAppariement />);
    expect(await screen.findByText("Appareil associé")).toBeDefined();
    const row = screen.getByText("Appareil associé").closest("li");
    expect(row?.className).toContain("justify-items-center");
    expect(row?.firstElementChild?.className).toContain("justify-center");
    expect(row?.firstElementChild?.className).toContain("text-center");
    expect(row?.firstElementChild?.className).toContain("w-full");
    expect(row?.lastElementChild?.tagName).toBe("BUTTON");
    expect(row?.lastElementChild?.className).not.toContain("col-start-");
    const list = row?.parentElement;
    const refresh = screen.getByRole("button", { name: "Actualiser l’état" });
    expect(refresh.parentElement).toBe(list?.nextElementSibling);
    expect(refresh.parentElement?.className).toContain("justify-center");
    await userEvent.click(screen.getByRole("button", { name: "Révoquer" }));

    await waitFor(() =>
      expect(revoquerAppareil).toHaveBeenCalledWith("pair-1"),
    );
  });

  it("affiche l’échec 503 de révocation uniquement en popup et garde la reprise", async () => {
    const appareil = {
      id: "pair-retry",
      pairedAt: "2026-10-01T10:00:00.000Z",
      expireAt: "2026-10-31T10:00:00.000Z",
      statut: "ACTIF" as const,
    };
    listerAppareilsApparies.mockResolvedValue({ appareils: [appareil] });
    revoquerAppareil
      .mockRejectedValueOnce(new ErreurApi("Service indisponible.", 503))
      .mockResolvedValueOnce(undefined);

    render(<CodeAppariement devicesOpen />);
    const revoke = await screen.findByRole("button", { name: "Révoquer" });
    await userEvent.click(revoke);

    await waitFor(() => expect(notifications.publish).toHaveBeenCalledWith("Appareils associés", "Service indisponible.", "error"));
    expect(screen.queryByText("Service indisponible.", { selector: "p" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Appareils associés" })).toBeDefined();
    expect(screen.getByText("Appareil associé")).toBeDefined();
    expect(revoke.hasAttribute("disabled")).toBe(false);

    await userEvent.click(revoke);
    await waitFor(() => expect(revoquerAppareil).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("Appareil associé")).toBeNull();
  });

  it("permet de relire l'état après une association dans l'extension", async () => {
    listerAppareilsApparies
      .mockResolvedValueOnce({ appareils: [] })
      .mockResolvedValueOnce({
        appareils: [
          {
            id: "pair-2",
            pairedAt: "2026-10-01T10:00:00.000Z",
            expireAt: "2026-10-31T10:00:00.000Z",
            statut: "ACTIF",
          },
        ],
      });

    const { container } = render(<CodeAppariement />);
    await screen.findByText("Aucun appareil associé.");
    const boutonActualiser = screen.getByRole("button", { name: "Actualiser l’état" });
    expect(screen.getByText("Aucun appareil associé.").className).toContain("text-center");
    expect(boutonActualiser.parentElement?.className).toContain("justify-center");
    const list = container.querySelector("#extension-pairings-list");
    expect(boutonActualiser.parentElement).toBe(list?.nextElementSibling);
    await userEvent.click(
      boutonActualiser,
    );

    expect(await screen.findByText("Appareil associé")).toBeDefined();
    expect(boutonActualiser.parentElement?.className).toContain("justify-center");
    expect(listerAppareilsApparies).toHaveBeenCalledTimes(2);
  });

  it("n'affiche pas les appareils expirés ou révoqués comme historique", async () => {
    listerAppareilsApparies.mockResolvedValue({
      appareils: [
        {
          id: "pair-expired",
          pairedAt: "2026-10-01T10:00:00.000Z",
          expireAt: "2026-10-02T10:00:00.000Z",
          statut: "EXPIRE",
        },
        {
          id: "pair-revoked",
          pairedAt: "2026-10-03T10:00:00.000Z",
          expireAt: "2026-11-03T10:00:00.000Z",
          statut: "REVOQUE",
        },
      ],
    });

    const { container } = render(<CodeAppariement />);

    expect(await screen.findByText("Aucun appareil associé.")).toBeDefined();
    const list = container.querySelector("#extension-pairings-list");
    expect(list?.children).toHaveLength(0);
    expect(screen.queryByText("expiré")).toBeNull();
    expect(screen.queryByText("révoqué")).toBeNull();
    expect(screen.getByRole("button", { name: "Actualiser l’état" }).parentElement).toBe(list?.nextElementSibling);
  });

  it("relit automatiquement les appareils après la notification WebSocket", async () => {
    listerAppareilsApparies
      .mockResolvedValueOnce({ appareils: [] })
      .mockResolvedValueOnce({
        appareils: [
          {
            id: "pair-3",
            pairedAt: "2026-10-01T10:00:00.000Z",
            expireAt: "2026-10-31T10:00:00.000Z",
            statut: "ACTIF",
          },
        ],
      });

    render(<CodeAppariement />);
    await screen.findByText("Aucun appareil associé.");
    const notification = socketOn.mock.calls[0]?.[1] as
      (() => void) | undefined;
    expect(notification).toBeDefined();
    notification?.();

    expect(await screen.findByText("Appareil associé")).toBeDefined();
    expect(listerAppareilsApparies).toHaveBeenCalledTimes(2);
  });

  it("signale un code périmé sans le réafficher comme valable", async () => {
    genererCodeAppariement.mockResolvedValue({
      code: "H4T7-K9MP-2XQZ",
      expireAt: new Date(Date.now() - 1_000).toISOString(),
    });

    render(<CodeAppariement />);
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code" }),
    );

    expect(
      await screen.findByText("Code expiré, génère-en un nouveau."),
    ).toBeDefined();
  });

  // ─── Erreurs d'authentification et de débit ────────────────────────────────

  it("renvoie vers la connexion quand la session a expiré", async () => {
    genererCodeAppariement.mockRejectedValue(
      new ErreurApi("Non autorisé", 401),
    );

    render(<CodeAppariement />);
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code" }),
    );

    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/connexion"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("conserve la page publique et propose la connexion si la liste nécessite une session", async () => {
    listerAppareilsApparies.mockRejectedValue(new ErreurApi("Non autorisé", 401));

    render(<CodeAppariement />);

    await waitFor(() => expect(screen.getByText("Connecte-toi pour associer et gérer tes appareils.")).toBeDefined());
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion");
    const refresh = screen.getByRole("button", { name: "Actualiser l’état" });
    const list = screen.getByRole("list", { name: "Appareils associés" });
    expect(refresh.parentElement).toBe(list.nextElementSibling);
    expect(refresh.parentElement?.className).toContain("justify-center");
    expect(pousser).not.toHaveBeenCalled();
  });

  it("affiche le message du serveur en cas de refus", async () => {
    genererCodeAppariement.mockRejectedValue(
      new ErreurApi("Trop de demandes, réessaie plus tard.", 429),
    );

    render(<CodeAppariement />);
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code" }),
    );

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Trop de demandes, réessaie plus tard.",
    );
  });

  it("localise les libellés d'appariement en anglais", async () => {
    langueTest.value = "en";
    render(<CodeAppariement />);

    expect(screen.getByRole("heading", { name: "Pair the extension with your account" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Generate a code" })).toBeDefined();
    expect(await screen.findByText("No paired devices.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Refresh status" })).toBeDefined();
  });
});
