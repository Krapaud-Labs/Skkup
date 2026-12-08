import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ChangerMotDePasse } from "./ChangerMotDePasse";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";
import { ecouterNotificationsDashboard } from "@/lib/dashboard-notifications";
import { ErreurApi } from "@/lib/api";

const { push, changer } = vi.hoisted(() => ({ push: vi.fn(), changer: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth", () => ({ changerMotDePasse: changer }));

describe("ChangerMotDePasse", () => {
  beforeEach(() => {
    const unsubscribe = ecouterNotificationsDashboard(() => undefined);
    unsubscribe();
    vi.clearAllMocks();
    changer.mockResolvedValue(undefined);
  });

  test("le formulaire intégré conserve seulement l’action Enregistrer", () => {
    render(<><DashboardToastHost langue="fr" /><ChangerMotDePasse embedded /></>);

    const save = screen.getByRole("button", { name: "Enregistrer" });
    expect(save.getAttribute("type")).toBe("submit");
    expect(screen.queryByRole("button", { name: "Annuler" })).toBeNull();
    expect(save.closest(".skuup-account-password-actions")).not.toBeNull();
  });

  test("envoie les secrets et redirige après succès", async () => {
    render(<><DashboardToastHost langue="fr" /><ChangerMotDePasse /></>);
    const champs = screen.getAllByLabelText(/mot de passe/i);
    fireEvent.change(champs[0], { target: { value: "AncienMotDePasse1" } });
    fireEvent.change(champs[1], { target: { value: "NouveauMotDePasse2" } });
    fireEvent.change(champs[2], { target: { value: "NouveauMotDePasse2" } });
    fireEvent.submit(screen.getByRole("button", { name: /changer/i }));

    await waitFor(() => expect(changer).toHaveBeenCalledWith({
      ancienMotDePasse: "AncienMotDePasse1",
      nouveauMotDePasse: "NouveauMotDePasse2",
    }));
    expect(push).toHaveBeenCalledWith("/connexion?motDePasseChange=1");
    expect(screen.getByRole("status").textContent).toContain("Ton mot de passe a été modifié.");
  });

  test("refuse une confirmation différente sans appel réseau", async () => {
    render(<><DashboardToastHost langue="fr" /><ChangerMotDePasse /></>);
    const champs = screen.getAllByLabelText(/mot de passe/i);
    fireEvent.change(champs[1], { target: { value: "NouveauMotDePasse2" } });
    fireEvent.change(champs[2], { target: { value: "AutreMotDePasse3" } });
    fireEvent.submit(screen.getByRole("button", { name: /changer/i }));

    expect((await screen.findByRole("alert")).textContent).toContain("Les deux nouveaux mots de passe sont différents.");
    expect(screen.queryByText("Les deux nouveaux mots de passe sont différents.", { selector: "p" })).toBeNull();
    expect(champs[1]).toHaveProperty("value", "NouveauMotDePasse2");
    expect(champs[2]).toHaveProperty("value", "AutreMotDePasse3");
    expect(changer).not.toHaveBeenCalled();
  });

  test("affiche le refus PATCH uniquement en popup et conserve les champs", async () => {
    changer.mockRejectedValueOnce(new ErreurApi("Service indisponible.", 503));
    render(<><DashboardToastHost langue="fr" /><ChangerMotDePasse embedded /></>);
    const champs = screen.getAllByLabelText(/mot de passe/i);
    fireEvent.change(champs[0], { target: { value: "AncienMotDePasse1" } });
    fireEvent.change(champs[1], { target: { value: "NouveauMotDePasse2" } });
    fireEvent.change(champs[2], { target: { value: "NouveauMotDePasse2" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Service indisponible.");
    expect(screen.queryByText("Service indisponible.", { selector: "p" })).toBeNull();
    expect(champs[0]).toHaveProperty("value", "AncienMotDePasse1");
    expect(champs[1]).toHaveProperty("value", "NouveauMotDePasse2");
    expect(champs[2]).toHaveProperty("value", "NouveauMotDePasse2");
    expect(screen.getByRole("button", { name: "Enregistrer" }).hasAttribute("disabled")).toBe(false);
  });
});
