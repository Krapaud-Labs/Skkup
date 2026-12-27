import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { PublicRouteModal } from "./PublicRouteModal";

const globalStyles = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

const { back } = vi.hoisted(() => ({ back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));

beforeEach(() => {
  vi.clearAllMocks();
  document.body.style.overflow = "";
  document.body.style.position = "";
  document.documentElement.style.overscrollBehaviorY = "";
});

test("ouvre un dialogue accessible, bloque le scroll, puis ferme sur Escape et clic extérieur", () => {
  const { container, unmount } = render(<PublicRouteModal title="FAQ"><input aria-label="Recherche" /><button>Dernière action</button></PublicRouteModal>);
  const dialog = screen.getByRole("dialog", { name: "FAQ" });
  expect(dialog.getAttribute("aria-modal")).toBe("true");
  expect(document.activeElement).toBe(screen.getByLabelText("Recherche"));
  expect(document.body.style.overflow).toBe("hidden");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(back).toHaveBeenCalledTimes(1);
  fireEvent.mouseDown(container.firstChild as HTMLElement, { target: container.firstChild });
  expect(back).toHaveBeenCalledTimes(2);
  unmount();
  expect(document.body.style.overflow).toBe("");
});

test("garde la tabulation dans le dialogue", () => {
  render(<PublicRouteModal title="FAQ"><button>Action 1</button><button>Action 2</button></PublicRouteModal>);
  const first = screen.getByRole("button", { name: "Fermer" });
  const last = screen.getByRole("button", { name: "Action 2" });
  last.focus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(last);
});

test("la variante compacte épouse son contenu et conserve le focus visible du bouton Fermer", () => {
  render(<PublicRouteModal title="Mot de passe oublié" size="compact"><input aria-label="Adresse e-mail" /></PublicRouteModal>);
  const dialog = screen.getByRole("dialog", { name: "Mot de passe oublié" });
  expect(dialog.className).toContain("skuup-public-route-modal--compact");
  expect(dialog.className).toContain("skuup-public-modal");
  expect(dialog.parentElement?.className).toContain("skuup-public-modal-backdrop");
  expect(screen.getByRole("button", { name: "Fermer" }).className).toContain("skuup-public-modal-close");
  expect(globalStyles).toContain(".skuup-public-modal-backdrop");
  expect(globalStyles).toContain("background: var(--dashboard-modal-overlay-surface)");
  expect(globalStyles).toContain(".skuup-public-modal-close:focus-visible");
});

test("utilise le callback de fermeture local quand il est fourni", () => {
  const onClose = vi.fn();
  render(<PublicRouteModal title="Mot de passe oublié" size="compact" onClose={onClose}><input aria-label="Adresse e-mail" /></PublicRouteModal>);

  fireEvent.keyDown(document, { key: "Escape" });

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(back).not.toHaveBeenCalled();
});

test("ajoute une classe de présentation dédiée sans remplacer la frame partagée", () => {
  render(<PublicRouteModal title="FAQ" className="skuup-faq-dialog"><button>Question</button></PublicRouteModal>);
  const dialog = screen.getByRole("dialog", { name: "FAQ" });
  expect(dialog.className).toContain("skuup-public-modal");
  expect(dialog.className).toContain("skuup-faq-dialog");
});

test("verrouille le viewport mobile et restaure les styles du document", () => {
  const { unmount } = render(<PublicRouteModal title="CGU" lockBackgroundPosition><div>Texte légal</div></PublicRouteModal>);

  expect(document.body.style.position).toBe("fixed");
  expect(document.documentElement.style.overscrollBehaviorY).toBe("none");

  unmount();

  expect(document.body.style.position).toBe("");
  expect(document.documentElement.style.overscrollBehaviorY).toBe("");
  expect(document.body.style.overflow).toBe("");
});

test("le bouton Fermer revient en arrière et la fermeture restaure le focus déclencheur", () => {
  const trigger = document.createElement("button");
  trigger.textContent = "Ouvrir";
  document.body.appendChild(trigger);
  trigger.focus();

  const { unmount } = render(<PublicRouteModal title="Mot de passe oublié"><input aria-label="Adresse e-mail" /></PublicRouteModal>);
  fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
  expect(back).toHaveBeenCalledTimes(1);
  unmount();
  expect(document.activeElement).toBe(trigger);
  trigger.remove();
});
