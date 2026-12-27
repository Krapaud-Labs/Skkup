import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { DirectHomeModal } from "./DirectHomeModal";

const { replace, modal } = vi.hoisted(() => ({
  replace: vi.fn(),
  modal: { value: "conditions-generales" },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => ({ get: () => modal.value }),
}));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/components/navigation/PublicRouteModal", () => ({
  PublicRouteModal: ({ children, onClose }: { children: ReactNode; onClose: () => void }) => (
    <div>{children}<button onClick={onClose}>Fermer la CGU</button></div>
  ),
}));
vi.mock("@/components/i18n/FaqContent", () => ({ FaqContent: () => null }));
vi.mock("@/components/legal/ConfidentialiteContent", () => ({ ConfidentialiteContent: () => null }));
vi.mock("@/components/legal/LegalDocumentContent", () => ({ LegalDocumentContent: () => <p>Texte CGU</p> }));
vi.mock("@/components/legal/ReglementVitrineModal", () => ({ ReglementVitrineModal: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  modal.value = "conditions-generales";
});

test("restaure le vrai lien CGU après route.replace sans déplacer la page", () => {
  const trigger = document.createElement("a");
  trigger.href = "/conditions-generales";
  trigger.dataset.modalReturnFocus = "conditions-generales";
  trigger.textContent = "Conditions générales d’utilisation";
  document.body.append(trigger);
  const focusSpy = vi.spyOn(trigger, "focus");
  trigger.focus();

  const animationFrame = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    expect(replace).toHaveBeenCalledWith("/", { scroll: false });
    callback(0);
    return 1;
  });
  render(<DirectHomeModal />);

  fireEvent.click(screen.getByRole("button", { name: "Fermer la CGU" }));

  expect(replace).toHaveBeenCalledWith("/", { scroll: false });
  expect(focusSpy).toHaveBeenLastCalledWith({ preventScroll: true });
  expect(document.activeElement).toBe(trigger);
  animationFrame.mockRestore();
  trigger.remove();
});

test("ne déplace pas le focus vers le lien CGU quand une autre modale se ferme", () => {
  modal.value = "faq";
  const animationFrame = vi.spyOn(window, "requestAnimationFrame");
  render(<DirectHomeModal />);

  fireEvent.click(screen.getByRole("button", { name: "Fermer la CGU" }));

  expect(replace).toHaveBeenCalledWith("/", { scroll: false });
  expect(animationFrame).not.toHaveBeenCalled();
  animationFrame.mockRestore();
});
