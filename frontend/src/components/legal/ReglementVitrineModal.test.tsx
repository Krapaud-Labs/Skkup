import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { ReglementVitrineModal } from "./ReglementVitrineModal";

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/lib/api", () => ({ lireContenuPublic: vi.fn().mockResolvedValue(null) }));

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.overflow = "";
  document.body.style.position = "";
  document.documentElement.style.overscrollBehaviorY = "";
});

test("rend le règlement dans un portal directement sous le document", () => {
  const { container, unmount } = render(<ReglementVitrineModal open onClose={vi.fn()} />);

  const backdrop = document.body.querySelector(".skuup-public-rules-backdrop");
  expect(backdrop).toBeTruthy();
  expect(backdrop?.parentElement).toBe(document.body);
  expect(screen.getByRole("dialog", { name: "Règlement des récompenses" })).toBeTruthy();
  expect(container.querySelector(".skuup-public-rules-backdrop")).toBeNull();
  expect(screen.getByRole("dialog", { name: "Règlement des récompenses" }).querySelector(".skuup-vitrine-rules-content.skuup-violet-scrollbar")).toBeTruthy();
  expect(document.body.style.overflow).toBe("hidden");
  expect(document.body.style.position).toBe("fixed");
  expect(document.documentElement.style.overscrollBehaviorY).toBe("none");
  const firstArticle = screen.getByRole("heading", { level: 3, name: "1. Qui peut participer ?" });
  expect(firstArticle.getAttribute("aria-label")).toBe("1. Qui peut participer ?");
  expect(firstArticle.querySelector(".skuup-legal-article-number")?.textContent).toBe("1");
  expect(firstArticle.querySelector(".skuup-legal-article-number")?.getAttribute("aria-hidden")).toBe("true");
  expect(firstArticle.querySelector(".skuup-legal-article-label")?.textContent).toBe("Qui peut participer ?");
  expect(screen.getByRole("heading", { level: 2, name: "Cartes, tickets et boutique" }).classList.contains("skuup-legal-section-heading")).toBe(true);
  expect(screen.queryByText(/Langue source : français|Version du 26 décembre 2026/u)).toBeNull();
  expect(screen.getByText(/SKKUP, dont l’exploitant est identifié/u).classList.contains("skuup-legal-paragraph")).toBe(true);
  expect(screen.getAllByRole("region", { name: "Tableau du règlement" }).every((table) => table.classList.contains("skuup-legal-table-scroll"))).toBe(true);
  expect(screen.queryByRole("iframe")).toBeNull();
  expect(screen.queryByRole("link", { name: /version conservée dans une page séparée/i })).toBeNull();

  unmount();
  expect(document.body.style.overflow).toBe("");
  expect(document.body.style.position).toBe("");
  expect(document.documentElement.style.overscrollBehaviorY).toBe("");
});

test("piège Tab et Shift+Tab dans la modale puis restaure le focus à la fermeture", () => {
  const trigger = document.createElement("button");
  trigger.textContent = "Ouvrir le règlement";
  document.body.append(trigger);
  trigger.focus();
  const { unmount } = render(<ReglementVitrineModal open onClose={vi.fn()} />);

  const closeButton = screen.getByRole("button", { name: "Fermer le règlement" });
  const footerButton = screen.getByRole("button", { name: "Fermer" });
  expect(document.activeElement).toBe(closeButton);

  footerButton.focus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(document.activeElement).toBe(closeButton);

  closeButton.focus();
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(footerButton);

  unmount();
  expect(document.activeElement).toBe(trigger);
  trigger.remove();
});
