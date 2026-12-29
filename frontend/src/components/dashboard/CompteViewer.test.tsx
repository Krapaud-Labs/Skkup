import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ErreurApi } from "@/lib/api";
import { CompteViewer } from "./CompteViewer";

const {
  recupererCodeParrainage,
  recupererProfil,
  recupererStatistiquesCompte,
  demanderChangementEmail,
  renvoyerConfirmationChangementEmail,
  annulerChangementEmail,
  supprimerCompte,
  remplacerRoute,
  rafraichirRoute,
} = vi.hoisted(() => ({
  recupererCodeParrainage: vi.fn(),
  recupererProfil: vi.fn(),
  recupererStatistiquesCompte: vi.fn(),
  demanderChangementEmail: vi.fn(),
  renvoyerConfirmationChangementEmail: vi.fn(),
  annulerChangementEmail: vi.fn(),
  supprimerCompte: vi.fn(),
  remplacerRoute: vi.fn(),
  rafraichirRoute: vi.fn(),
}));
const langueMock = vi.hoisted(() => ({ value: "fr" }));
let visibilityStateDescriptor: PropertyDescriptor | undefined;
let visibilityStateWasOwnProperty = false;

vi.mock("@/lib/auth", () => ({ recupererCodeParrainage, demanderChangementEmail, renvoyerConfirmationChangementEmail, annulerChangementEmail, supprimerCompte }));
vi.mock("@/lib/dashboard", () => ({ recupererProfil, recupererStatistiquesCompte }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: remplacerRoute, refresh: rafraichirRoute }) }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: langueMock.value }) }));
vi.mock("@/components/ui/CarteGlow", () => ({
  CarteGlow: ({ children, className }: { children: React.ReactNode; className?: string }) => <section className={className}>{children}</section>,
}));
vi.mock("@/components/ui/SkkupIcon", () => ({ SkkupIcon: () => <span aria-hidden="true" /> }));
vi.mock("@/components/auth/ChangerMotDePasse", () => ({ ChangerMotDePasse: () => <div>Formulaire mot de passe</div> }));
const profil = {
  id: "viewer-1",
  pseudo: "Lyra",
  email: "lyra@example.com",
  pendingEmail: null,
  soldePoints: 1250,
  streakActuel: 3,
  streakMax: 7,
  dernierCheckinAt: null,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const stats = {
  validatedWatchSeconds: 7_500,
  validatedWatchSessions: 12,
  bestStreak: 18,
  raffleTickets: 9,
  scratchCardsTotal: 4,
  scratchCardsScratched: 3,
  purchases: 2,
  referrals: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  langueMock.value = "fr";
  recupererProfil.mockResolvedValue(profil);
  recupererCodeParrainage.mockResolvedValue({ codeParrainage: "ABCDEF123456" });
  recupererStatistiquesCompte.mockResolvedValue(stats);
  demanderChangementEmail.mockResolvedValue(undefined);
  renvoyerConfirmationChangementEmail.mockResolvedValue(undefined);
  annulerChangementEmail.mockResolvedValue(undefined);
  supprimerCompte.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
  if (visibilityStateDescriptor) {
    Object.defineProperty(document, "visibilityState", visibilityStateDescriptor);
  } else if (!visibilityStateWasOwnProperty) {
    Reflect.deleteProperty(document, "visibilityState");
  }
  visibilityStateDescriptor = undefined;
  visibilityStateWasOwnProperty = false;
  vi.unstubAllGlobals();
});

async function ouvrirSuppressionCompte() {
  render(<CompteViewer />);
  const declencheur = await screen.findByRole("button", { name: "Voir les conséquences" });
  declencheur.focus();
  fireEvent.click(declencheur);
  const dialogue = await screen.findByRole("dialog", { name: "Supprimer ton compte Skkup" });
  return {
    declencheur,
    dialogue,
    boutonMaintien: within(dialogue).getByRole("button", { name: "Maintenir pour supprimer définitivement ton compte" }),
    progression: within(dialogue).getByRole("progressbar", { name: "Progression du maintien avant suppression" }),
  };
}

async function avancerTemps(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    await Promise.resolve();
  });
}

test("annule la suppression au relâchement, à la perte de focus et quand l'onglet est masqué", async () => {
  const { boutonMaintien, progression } = await ouvrirSuppressionCompte();
  vi.useFakeTimers();

  fireEvent.pointerDown(boutonMaintien, { button: 0 });
  await avancerTemps(2_900);
  fireEvent.pointerUp(boutonMaintien);
  expect(supprimerCompte).not.toHaveBeenCalled();
  expect(progression.getAttribute("aria-valuenow")).toBe("0");

  fireEvent.pointerDown(boutonMaintien, { button: 0 });
  await avancerTemps(1_000);
  fireEvent(window, new Event("blur"));
  await avancerTemps(3_100);
  expect(supprimerCompte).not.toHaveBeenCalled();
  expect(progression.getAttribute("aria-valuenow")).toBe("0");

  fireEvent.pointerDown(boutonMaintien, { button: 0 });
  await avancerTemps(1_000);
  visibilityStateWasOwnProperty = Object.prototype.hasOwnProperty.call(document, "visibilityState");
  visibilityStateDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState");
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
  fireEvent(document, new Event("visibilitychange"));
  await avancerTemps(3_100);
  expect(supprimerCompte).not.toHaveBeenCalled();
});

test("attend trois secondes avant la suppression puis redirige et restaure le focus", async () => {
  const { declencheur, boutonMaintien } = await ouvrirSuppressionCompte();
  vi.useFakeTimers();

  fireEvent.pointerDown(boutonMaintien, { button: 0 });
  await avancerTemps(2_999);
  expect(supprimerCompte).not.toHaveBeenCalled();
  await avancerTemps(1);

  expect(supprimerCompte).toHaveBeenCalledOnce();
  expect(remplacerRoute).toHaveBeenCalledWith("/connexion?accountDeleted=1");
  expect(rafraichirRoute).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog", { name: "Supprimer ton compte Skkup" })).toBeNull();
  expect(document.activeElement).toBe(declencheur);
});

test("annule un maintien clavier interrompu et garde la modale ouverte si l'API refuse la suppression", async () => {
  const { dialogue, boutonMaintien, declencheur } = await ouvrirSuppressionCompte();
  vi.useFakeTimers();
  fireEvent.keyDown(boutonMaintien, { key: " " });
  await avancerTemps(2_900);
  fireEvent.keyUp(boutonMaintien, { key: " " });
  expect(supprimerCompte).not.toHaveBeenCalled();

  supprimerCompte.mockRejectedValueOnce(new ErreurApi("Une demande est encore en cours.", 409));
  fireEvent.keyDown(boutonMaintien, { key: "Enter" });
  await avancerTemps(3_000);
  expect(supprimerCompte).toHaveBeenCalledOnce();
  expect(within(dialogue).getByRole("alert").textContent).toContain("Une demande est encore en cours.");
  expect(remplacerRoute).not.toHaveBeenCalled();

  fireEvent.click(within(dialogue).getByRole("button", { name: "Annuler" }));
  expect(screen.getByRole("button", { name: "Voir les conséquences" })).toBe(declencheur);
});

test("affiche le compte à gauche et les statistiques cumulées à droite", async () => {
  render(<CompteViewer />);

  expect(await screen.findByText("Depuis la création du compte")).toBeTruthy();
  expect(screen.getByText("Lyra")).toBeTruthy();
  expect(screen.getByText("Solde actuel de points").parentElement?.textContent).toContain("1 250 pts");
  expect(screen.getByText("2 h 5 min")).toBeTruthy();
  expect(screen.getByText("18 jours")).toBeTruthy();
  expect(screen.getByText("Filleuls inscrits")).toBeTruthy();
  expect(await screen.findByText("ABCDEF123456")).toBeTruthy();
  expect(recupererStatistiquesCompte).toHaveBeenCalledOnce();
});

test("ouvre la modale, demande l’adresse avec le mot de passe et affiche le statut en attente", async () => {
  recupererProfil.mockResolvedValueOnce(profil).mockResolvedValue({ ...profil, pendingEmail: "nouveau@example.com" });
  render(<CompteViewer />);

  fireEvent.click(await screen.findByRole("button", { name: "Modifier mes informations" }));
  expect(screen.getByRole("dialog", { name: "Modifier mes informations" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Nouvelle adresse e-mail"), { target: { value: "nouveau@example.com" } });
  fireEvent.change(screen.getByLabelText("Mot de passe actuel"), { target: { value: "MotDePasseActuel1" } });
  fireEvent.submit(screen.getByRole("button", { name: "Envoyer le lien de confirmation" }).closest("form")!);

  await waitFor(() => expect(demanderChangementEmail).toHaveBeenCalledWith({
    newEmail: "nouveau@example.com",
    currentPassword: "MotDePasseActuel1",
  }));
  expect(await screen.findByText("Changement d’e-mail en attente")).toBeTruthy();
  expect(screen.getByText("nouveau@example.com")).toBeTruthy();
});

test("permet de choisir le changement de mot de passe dans la même modale", async () => {
  render(<CompteViewer />);

  fireEvent.click(await screen.findByRole("button", { name: "Modifier mes informations" }));
  fireEvent.click(screen.getByRole("button", { name: "Mot de passe" }));

  expect(screen.getByText("Changer ton mot de passe déconnecte les autres sessions et les appareils associés. Tu devras te reconnecter.")).toBeTruthy();
  expect(screen.getByText("Formulaire mot de passe")).toBeTruthy();
});

test("efface les secrets quand on passe de l'e-mail au mot de passe puis revient à l'e-mail", async () => {
  render(<CompteViewer />);

  fireEvent.click(await screen.findByRole("button", { name: "Modifier mes informations" }));
  const dialog = screen.getByRole("dialog", { name: "Modifier mes informations" });
  fireEvent.change(within(dialog).getByLabelText("Nouvelle adresse e-mail"), { target: { value: "temporaire@example.com" } });
  fireEvent.change(within(dialog).getByLabelText("Mot de passe actuel"), { target: { value: "SecretTemporaire1" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Mot de passe" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Adresse e-mail" }));

  expect(within(dialog).getByLabelText("Nouvelle adresse e-mail")).toHaveProperty("value", "");
  expect(within(dialog).getByLabelText("Mot de passe actuel")).toHaveProperty("value", "");
});

test("efface les champs secrets à la fermeture par croix, Échap, extérieur et Annuler", async () => {
  const { getByRole } = render(<CompteViewer />);
  const declencheur = await screen.findByRole("button", { name: "Modifier mes informations" });
  const fermetures = [
    (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole("button", { name: "Fermer" })),
    () => fireEvent.keyDown(document, { key: "Escape" }),
    () => fireEvent.click(document.querySelector(".skuup-viewer-dialog-backdrop")!),
    (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" })),
  ];

  for (const fermer of fermetures) {
    fireEvent.click(declencheur);
    const dialog = await screen.findByRole("dialog", { name: "Modifier mes informations" });
    fireEvent.change(within(dialog).getByLabelText("Nouvelle adresse e-mail"), { target: { value: "temporaire@example.com" } });
    fireEvent.change(within(dialog).getByLabelText("Mot de passe actuel"), { target: { value: "SecretTemporaire1" } });
    fermer(dialog);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Modifier mes informations" })).toBeNull());

    fireEvent.click(declencheur);
    const rouvert = await screen.findByRole("dialog", { name: "Modifier mes informations" });
    expect(within(rouvert).getByLabelText("Nouvelle adresse e-mail")).toHaveProperty("value", "");
    expect(within(rouvert).getByLabelText("Mot de passe actuel")).toHaveProperty("value", "");
    fireEvent.click(within(rouvert).getByRole("button", { name: "Fermer" }));
  }
  expect(getByRole("button", { name: "Modifier mes informations" })).toBeTruthy();
});

test("renvoie ou annule la demande d’adresse en attente", async () => {
  recupererProfil.mockResolvedValue({ ...profil, pendingEmail: "attente@example.com" });
  render(<CompteViewer />);

  fireEvent.click(await screen.findByRole("button", { name: "Renvoyer le lien" }));
  await waitFor(() => expect(renvoyerConfirmationChangementEmail).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole("button", { name: "Annuler la demande" }));
  await waitFor(() => expect(annulerChangementEmail).toHaveBeenCalledOnce());
});

test("copie le code de parrainage et confirme l'action par une notification accessible", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  render(<CompteViewer />);

  await screen.findByText("ABCDEF123456");
  fireEvent.click(screen.getByRole("button", { name: "Copier le code" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("ABCDEF123456"));
  expect((await screen.findByText("Code de parrainage copié.")).getAttribute("role")).toBe("status");
});

test("explique les 15 points de parrainage pour le parrain et le filleul en français", async () => {
  render(<CompteViewer />);

  expect(await screen.findByText(
    "Quand une personne s’inscrit sur Skkup avec le lien de parrainage reçu par e-mail, tu reçois 15 points et elle reçoit aussi 15 points.",
  )).toBeTruthy();
});

test("explains the 15 point referral reward for both people in English", async () => {
  langueMock.value = "en";
  render(<CompteViewer />);

  expect(await screen.findByText(
    "When someone signs up for Skkup using the referral link they received by email, both you and that person receive 15 points.",
  )).toBeTruthy();
});

test("garde la carte de statistiques et propose une reprise en cas d'échec", async () => {
  recupererStatistiquesCompte.mockRejectedValueOnce(new Error("network"));
  render(<CompteViewer />);

  expect(await screen.findByRole("alert")).toBeTruthy();
  recupererStatistiquesCompte.mockResolvedValueOnce(stats);
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText("Sessions validées")).toBeTruthy();
});
