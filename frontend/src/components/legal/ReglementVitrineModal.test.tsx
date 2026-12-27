import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { ReglementVitrineModal } from "./ReglementVitrineModal";

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/lib/api", () => ({ lireContenuPublic: vi.fn().mockResolvedValue(null) }));

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.overflow = "";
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
  expect(screen.getByRole("heading", { name: "1. Qui peut participer ?" })).toBeTruthy();
  expect(screen.queryByRole("iframe")).toBeNull();
  expect(screen.getByRole("link", { name: "Ouvrir cette version conservée dans une page séparée" }).getAttribute("href")).toBe("/reglement/2026-12-26");

  unmount();
  expect(document.body.style.overflow).toBe("");
});
