import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CompteViewer } from "./CompteViewer";

const { recupererCodeParrainage, recupererProfil } = vi.hoisted(() => ({
  recupererCodeParrainage: vi.fn(),
  recupererProfil: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ recupererCodeParrainage }));
vi.mock("@/lib/dashboard", () => ({ recupererProfil }));
vi.mock("@/components/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ langue: "fr" }),
}));
vi.mock("@/components/ui/CarteGlow", () => ({
  CarteGlow: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <section className={className}>{children}</section>
  ),
}));
vi.mock("@/components/ui/SkkupIcon", () => ({
  SkkupIcon: () => <span aria-hidden="true" />,
}));
vi.mock("@/components/auth/ChangerMotDePasse", () => ({
  ChangerMotDePasse: () => <div>Sécurité du compte</div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  recupererProfil.mockResolvedValue({
    pseudo: "Lyra",
    email: "lyra@example.com",
    soldePoints: 25,
    streakActuel: 3,
    createdAt: "2026-01-01T00:00:00.000Z",
  });
  recupererCodeParrainage.mockResolvedValue({ codeParrainage: "ABCDEF123456" });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("charge et affiche le code personnel depuis le endpoint authentifié", async () => {
  render(<CompteViewer />);

  expect(await screen.findByText("ABCDEF123456")).toBeTruthy();
  expect(recupererCodeParrainage).toHaveBeenCalledOnce();
  expect(screen.getByText(/Aucun bonus ni point n’est attribué/)).toBeTruthy();
});

test("copie le code et confirme l'action par une popup accessible", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  render(<CompteViewer />);

  await screen.findByText("ABCDEF123456");
  fireEvent.click(screen.getByRole("button", { name: "Copier le code" }));

  await waitFor(() => expect(writeText).toHaveBeenCalledWith("ABCDEF123456"));
  const toast = await waitFor(() => {
    const element = document.querySelector<HTMLElement>(".skuup-viewer-notification-toast");
    expect(element).not.toBeNull();
    return element as HTMLElement;
  });
  expect(toast.getAttribute("role")).toBe("status");
  expect(toast.textContent).toContain("Code de parrainage copié.");
});

test("affiche une popup d'erreur si le presse-papiers refuse la copie", async () => {
  const writeText = vi.fn().mockRejectedValue(new Error("clipboard denied"));
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  render(<CompteViewer />);

  await screen.findByText("ABCDEF123456");
  fireEvent.click(screen.getByRole("button", { name: "Copier le code" }));

  expect((await screen.findByRole("alert")).textContent).toContain("Impossible de copier le code.");
});

test("propose de recharger le code et signale l'échec dans une popup", async () => {
  recupererCodeParrainage.mockRejectedValueOnce(new Error("network"));
  render(<CompteViewer />);

  expect((await screen.findByRole("alert")).textContent).toContain("Impossible de charger ton code de parrainage.");
  recupererCodeParrainage.mockResolvedValueOnce({ codeParrainage: "ABCDEF123456" });
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));

  expect(await screen.findByText("ABCDEF123456")).toBeTruthy();
});
