import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import sharp from "sharp";
import { resolve } from "node:path";
import { ScratchCardModal } from "./ScratchCardModal";
import { DashboardToastHost } from "./DashboardToastHost";
import { ecouterNotificationsDashboard } from "@/lib/dashboard-notifications";
import { dispositionIllustrationCarteParPalier, illustrationCarteParPalier, masqueGrattageCarteParPalier } from "@/lib/scratch-card-reward";
import type { CarteAGratter } from "@/lib/dashboard";

const carte = (streakPalier: number): CarteAGratter => ({
  id: `fixture-${streakPalier}`,
  userId: "fixture-user",
  streakPalier,
  grattee: false,
  gainType: null,
  gainMontant: null,
  createdAt: "2026-10-27T00:00:00.000Z",
  gratteeAt: null,
});

function ScratchCardModalHarness({ onClose = vi.fn(), onPrepare = vi.fn().mockResolvedValue("gain masqué"), onReveal = vi.fn().mockResolvedValue("+25 points") }: { onClose?: () => void; onPrepare?: () => Promise<string>; onReveal?: () => Promise<string> }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)}>Ouvrir la carte</button>{open && <ScratchCardModal card={carte(7)} english={false} artwork="/fixture.png" onClose={() => { onClose(); setOpen(false); }} onPrepare={onPrepare} onReveal={onReveal} />}</>;
}

test("la modale de grattage partage les tokens de cadre, overlay et fermeture", () => {
  const styles = readFileSync(resolve(process.cwd(), "src/components/dashboard/ScratchCardModal.css"), "utf8");
  expect(styles).toContain("background: var(--dashboard-modal-overlay-surface)");
  expect(styles).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
  expect(styles).toContain("border: 1px solid var(--dashboard-border-selected)");
  expect(styles).toContain("font-size: var(--dashboard-modal-title-size)");
  expect(styles).toContain(".skuup-scratch-modal-close:focus-visible");
});

test.each([7, 14])("centre et ajuste entièrement le libellé canvas dans le masque au viewport mobile, palier %i", async (tier) => {
  const bounds = { width: 356, height: 202 };
  const mask = await chargerMasqueRedimensionne(tier, bounds.width, bounds.height);
  const overlay = mockCanvas(0, mask, bounds);
  renderAvecMasque(<ScratchCardModal card={carte(tier)} english={false} artwork="/fixture.png" onClose={vi.fn()} onPrepare={vi.fn().mockResolvedValue("gain masqué")} onReveal={vi.fn().mockResolvedValue("+25 points")} />);

  await waitFor(() => expect(screen.getByRole("button", { name: "Gratter automatiquement" }).hasAttribute("disabled")).toBe(false));
  const call = overlay.fillText.mock.calls[0];
  expect(call?.[0]).toBe("GRATTE POUR RÉVÉLER");
  expect(call?.[1]).toBeCloseTo(bounds.width * .60306, 2);
  expect(call?.[2]).toBeCloseTo(bounds.height * .50952, 2);
  expect(overlay.textAlign).toBe("center");
  expect(overlay.textBaseline).toBe("middle");

  const row = Math.round(bounds.height * .50952);
  const centerX = Math.round(bounds.width * .60306);
  const alphaAt = (x: number) => mask.data[(row * bounds.width + x) * 4 + 3] ?? 0;
  let left = centerX;
  let right = centerX;
  while (left > 0 && alphaAt(left - 1) > 16) left -= 1;
  while (right < bounds.width - 1 && alphaAt(right + 1) > 16) right += 1;
  const expectedMaxWidth = right - left + 1 - Math.max(8, bounds.width * .025) * 2;
  expect(call?.[3]).toBeCloseTo(expectedMaxWidth, 2);
  expect(call?.[3]).toBeLessThan(bounds.width * .42);
});

async function chargerMasqueRedimensionne(tier: number, width = 100, height = 50) {
  const maskUrl = masqueGrattageCarteParPalier(tier);
  const { data, info } = await sharp(resolve(process.cwd(), `public${maskUrl}`)).resize(width, height).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alphaIndexes: number[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alphaIndex = (y * width + x) * 4 + 3;
      if (data[alphaIndex] > 16) alphaIndexes.push(alphaIndex);
    }
  }
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height, alphaIndexes };
}

function mockCanvas(progressRatio: number | "outside-only", mask: Awaited<ReturnType<typeof chargerMasqueRedimensionne>>, bounds = { width: 100, height: 50 }) {
  const gradient = { addColorStop: vi.fn() };
  const maskContext = {
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    getImageData: vi.fn(() => ({ data: mask.data } as ImageData)),
  };
  const overlayContext = {
    setTransform: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    fillText: vi.fn(),
    getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let alphaIndex = 3; alphaIndex < data.length; alphaIndex += 4) data[alphaIndex] = 255;
      const foil = new Set(mask.alphaIndexes);
      if (progressRatio === "outside-only") {
        for (let alphaIndex = 3; alphaIndex < data.length; alphaIndex += 4) {
          if (!foil.has(alphaIndex)) data[alphaIndex] = 0;
        }
      } else {
        const clearCount = Math.ceil(mask.alphaIndexes.length * progressRatio);
        mask.alphaIndexes.slice(0, clearCount).forEach((alphaIndex) => { data[alphaIndex] = 0; });
      }
      return { data } as ImageData;
    }),
    globalCompositeOperation: "source-over",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    textAlign: "center",
    textBaseline: "middle",
    font: "",
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return (this.closest(".skuup-scratch-canvas-wrap") ? overlayContext : maskContext) as unknown as CanvasRenderingContext2D;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: bounds.width, bottom: bounds.height, width: bounds.width, height: bounds.height, toJSON: () => ({}) });
  Object.defineProperties(HTMLCanvasElement.prototype, {
    setPointerCapture: { configurable: true, value: vi.fn() },
    hasPointerCapture: { configurable: true, value: vi.fn(() => false) },
    releasePointerCapture: { configurable: true, value: vi.fn() },
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { x: 0, y: 0, left: 0, top: 0, right: bounds.width, bottom: bounds.height, width: bounds.width, height: bounds.height, toJSON: () => ({}) };
  });
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => { callback(0); return 1; });
  return overlayContext;
}

function renderAvecMasque(ui: Parameters<typeof render>[0]) {
  const result = render(ui);
  const source = document.querySelector<HTMLImageElement>(".skuup-scratch-modal-mask-source");
  if (!source) throw new Error("Le PNG du masque doit être rendu dans la carte.");
  Object.defineProperties(source, {
    complete: { configurable: true, value: true },
    naturalWidth: { configurable: true, value: 1448 },
  });
  fireEvent.load(source);
  return result;
}

afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).setPointerCapture;
  delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).hasPointerCapture;
  delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).releasePointerCapture;
});

beforeEach(() => {
  const unsubscribe = ecouterNotificationsDashboard(() => undefined);
  unsubscribe();
});

describe("ScratchCardModal, fixture sans API", () => {
  test("initialise et confine le focus dans les deux sens, y compris depuis l’extérieur, puis le rend au déclencheur", async () => {
    const mask = await chargerMasqueRedimensionne(7);
    mockCanvas(0, mask);
    const onClose = vi.fn();
    render(<ScratchCardModalHarness onClose={onClose} />);

    const opener = screen.getByRole("button", { name: "Ouvrir la carte" });
    opener.focus();
    fireEvent.click(opener);
    await screen.findByRole("button", { name: "Fermer" });
    const source = document.querySelector<HTMLImageElement>(".skuup-scratch-modal-mask-source");
    if (!source) throw new Error("Le PNG du masque doit être rendu dans la carte.");
    Object.defineProperties(source, {
      complete: { configurable: true, value: true },
      naturalWidth: { configurable: true, value: 1448 },
    });
    fireEvent.load(source);
    const close = await screen.findByRole("button", { name: "Fermer" });
    const auto = screen.getByRole("button", { name: "Gratter automatiquement" });
    await waitFor(() => expect(auto.hasAttribute("disabled")).toBe(false));
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(auto);
    fireEvent.keyDown(auto, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    opener.focus();
    fireEvent.keyDown(opener, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    opener.focus();
    fireEvent.keyDown(opener, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(auto);

    fireEvent.keyDown(auto, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(opener);
  });

  test("ignore Échap pendant la validation et garde le dialogue monté", async () => {
    const mask = await chargerMasqueRedimensionne(7);
    mockCanvas(.9, mask);
    let resolveReveal!: (value: string) => void;
    const onReveal = vi.fn(() => new Promise<string>((resolve) => { resolveReveal = resolve; }));
    const onClose = vi.fn();
    renderAvecMasque(<ScratchCardModal card={carte(7)} english={false} artwork="/fixture.png" onClose={onClose} onPrepare={vi.fn().mockResolvedValue("gain masqué")} onReveal={onReveal} />);

    const auto = await screen.findByRole("button", { name: "Gratter automatiquement" });
    await waitFor(() => expect(auto.hasAttribute("disabled")).toBe(false));
    await act(async () => { fireEvent.click(auto); });
    await waitFor(() => expect(onReveal).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeDefined();
    await act(async () => { resolveReveal("+25 points"); });
  });

  test("gratte la plaque vide des nouveaux tickets Classic/Premium sans réutiliser l’ancien masque", async () => {
    const maskPixels = await chargerMasqueRedimensionne(3);
    mockCanvas(0, maskPixels);
    renderAvecMasque(<ScratchCardModal
      card={carte(3)}
      english={false}
      artwork="/assets/dashboard/rewards/scratch-ticket-classic.png"
      onClose={vi.fn()}
      onPrepare={vi.fn().mockResolvedValue("+5 points")}
      onReveal={vi.fn().mockResolvedValue("+5 points")}
    />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Gratter automatiquement" }).hasAttribute("disabled")).toBe(false));
    expect(document.querySelector(".skuup-scratch-modal-card")?.getAttribute("style")).toContain("1664 / 945");
    const maskUrl = masqueGrattageCarteParPalier(3);
    expect(document.querySelector<HTMLImageElement>(".skuup-scratch-modal-mask-source")?.getAttribute("src")).toContain(maskUrl);
    expect(document.querySelector<HTMLElement>(".skuup-scratch-zone")?.style.maskImage).toContain(maskUrl);
  });

  test("choisit le masque Classic ou Premium selon le palier et l’utilise comme surface alpha commune", async () => {
    for (const tier of [3, 7, 14, 30, 51]) {
      const maskPixels = await chargerMasqueRedimensionne(tier);
      mockCanvas(0, maskPixels);
      const props = { card: carte(tier), english: false, artwork: "/fixture.png", onClose: vi.fn(), onPrepare: vi.fn().mockResolvedValue("+25 points"), onReveal: vi.fn().mockResolvedValue("+25 points") };
      const view = renderAvecMasque(<ScratchCardModal {...props} />);
      const disposition = dispositionIllustrationCarteParPalier(tier);
      const zone = document.querySelector<HTMLElement>(".skuup-scratch-zone");
      expect(illustrationCarteParPalier(tier)).toBe(`/assets/dashboard/rewards/scratch-ticket-${tier >= 14 ? "premium" : "classic"}.png`);
      expect(masqueGrattageCarteParPalier(tier)).toBe(`/assets/dashboard/rewards/scratch-ticket-${tier >= 14 ? "premium" : "classic"}-foil-mask.png`);
      expect(zone?.style.maskImage).toContain(masqueGrattageCarteParPalier(tier));
      expect(zone?.style.webkitMaskImage).toContain(masqueGrattageCarteParPalier(tier));
      expect(zone?.style.left).toBe("0px");
      expect(zone?.style.top).toBe("0px");
      const gain = zone?.querySelector<HTMLElement>(".skuup-scratch-modal-reveal span");
      expect(Number.parseFloat(gain?.style.left ?? "NaN")).toBeCloseTo(disposition.reveal.left, 3);
      expect(Number.parseFloat(gain?.style.top ?? "NaN")).toBeCloseTo(disposition.reveal.top, 3);
      expect(zone?.querySelector("canvas")).not.toBeNull();
      view.unmount();
    }
  });

  test("le gain préparé reste masqué tant que moins de 90% du foil est gratté", async () => {
    const mask = await chargerMasqueRedimensionne(7);
    mockCanvas(0.89, mask);
    const onReveal = vi.fn().mockResolvedValue("+40 points");
    renderAvecMasque(<ScratchCardModal card={carte(7)} english={false} artwork="/fixture.png" onClose={vi.fn()} onPrepare={vi.fn().mockResolvedValue("+40 points")} onReveal={onReveal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gratter automatiquement" }).hasAttribute("disabled")).toBe(false));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gratter automatiquement" })); });
    expect(onReveal).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("89");
    expect(screen.getByText("+40 points").closest(".skuup-scratch-modal-reveal")?.getAttribute("aria-hidden")).toBe("true");
  });

  test("valide à 90% du masque et révèle le montant dans la zone grise", async () => {
    const mask = await chargerMasqueRedimensionne(14);
    mockCanvas(0.9, mask);
    let resolveReveal!: (value: string) => void;
    const onReveal = vi.fn(() => new Promise<string>((resolve) => { resolveReveal = resolve; }));
    renderAvecMasque(<ScratchCardModal card={carte(14)} english={false} artwork="/fixture.png" onClose={vi.fn()} onPrepare={vi.fn().mockResolvedValue("aperçu masqué")} onReveal={onReveal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gratter automatiquement" }).hasAttribute("disabled")).toBe(false));
    expect(document.getElementById("scratch-modal-hint")?.textContent).toBe("Gratte au moins 90 % pour découvrir la récompense");
    expect(screen.getByRole("dialog").textContent).not.toMatch(/ton gain|votre gain|your gain/i);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gratter automatiquement" })); });
    expect(document.getElementById("scratch-modal-hint")?.textContent).toBe("Validation…");
    await waitFor(() => expect(onReveal).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("90");
    expect(screen.getByText("aperçu masqué").closest(".skuup-scratch-modal-reveal")?.getAttribute("aria-hidden")).toBe("true");
    await act(async () => { resolveReveal("+75 points"); });
    const gains = await screen.findAllByText("+75 points");
    const gain = gains.find((element) => element.closest(".skuup-scratch-zone"));
    if (!gain) throw new Error("Le montant doit rester rendu dans le foil du ticket.");
    expect(gain.closest(".skuup-scratch-modal-reveal")?.getAttribute("aria-hidden")).toBe("false");
    expect(screen.getByRole("dialog").textContent).not.toMatch(/ton gain|votre gain|your gain/i);
    expect(screen.getAllByText("+75 points")).toHaveLength(1);
    expect(document.getElementById("scratch-modal-hint")?.textContent).toBe("");
    expect(screen.getByRole("dialog").getAttribute("aria-describedby")).toBeNull();
  });

  test("affiche l’échec de révélation uniquement dans la popup et garde la reprise", async () => {
    const mask = await chargerMasqueRedimensionne(7);
    mockCanvas(0.9, mask);
    const message = "La récompense ne peut pas être validée.";
    const onReveal = vi.fn().mockRejectedValueOnce(new Error(message)).mockResolvedValueOnce("+30 points");
    renderAvecMasque(<><DashboardToastHost langue="fr" /><ScratchCardModal card={carte(7)} english={false} artwork="/fixture.png" onClose={vi.fn()} onPrepare={vi.fn().mockResolvedValue("aperçu masqué")} onReveal={onReveal} /></>);

    await waitFor(() => expect(screen.getByRole("button", { name: "Gratter automatiquement" }).hasAttribute("disabled")).toBe(false));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gratter automatiquement" })); });

    await waitFor(() => expect(document.querySelector(".skuup-viewer-notification-toast")?.textContent).toContain(message));
    expect(document.querySelector(".skuup-scratch-modal-error")).toBeNull();
    expect(document.querySelector(".skuup-viewer-notification-toast")?.textContent).toContain(message);
    expect(document.querySelector(".skuup-viewer-notification-toast")?.getAttribute("role")).toBe("alert");
    expect(onReveal).toHaveBeenCalledTimes(1);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Réessayer" })); });
    await waitFor(() => expect(onReveal).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("+30 points")).toBeDefined();
  });

  test("active le grattage automatique après chargement du masque alpha", async () => {
    const mask = await chargerMasqueRedimensionne(7);
    mockCanvas(0.9, mask);
    let resolveReveal!: (value: string) => void;
    const onReveal = vi.fn(() => new Promise<string>((resolve) => { resolveReveal = resolve; }));
    const onPrepare = vi.fn().mockResolvedValue("aperçu masqué");
    renderAvecMasque(<ScratchCardModal card={carte(7)} english={false} artwork="/fixture.png" onClose={vi.fn()} onPrepare={onPrepare} onReveal={onReveal} />);
    const autoButton = screen.getByRole("button", { name: "Gratter automatiquement" });

    await waitFor(() => expect(autoButton.hasAttribute("disabled")).toBe(false));
    await act(async () => { fireEvent.click(autoButton); });
    await waitFor(() => expect(onReveal).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("90"));
    await act(async () => { resolveReveal("+30 points"); });
  });

  test("ne permet pas le grattage automatique si le masque ne se charge pas", async () => {
    const mask = await chargerMasqueRedimensionne(3);
    mockCanvas(0.9, mask);
    const onReveal = vi.fn().mockResolvedValue("+5 points");
    renderAvecMasque(<ScratchCardModal card={carte(3)} english={false} artwork={illustrationCarteParPalier(3)} onClose={vi.fn()} onPrepare={vi.fn().mockResolvedValue("aperçu masqué")} onReveal={onReveal} />);
    const source = document.querySelector<HTMLImageElement>(".skuup-scratch-modal-mask-source");
    expect(source).not.toBeNull();
    fireEvent.error(source!);
    const autoButton = screen.getByRole("button", { name: "Gratter automatiquement" });
    expect(autoButton.hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("L’image de grattage n’a pas pu être chargée");
    expect(onReveal).not.toHaveBeenCalled();
  });

  test("le grattage extérieur au masque ne compte pas dans le pourcentage", async () => {
    const mask = await chargerMasqueRedimensionne(7);
    mockCanvas("outside-only", mask);
    const onReveal = vi.fn().mockResolvedValue("+25 points");
    renderAvecMasque(<ScratchCardModal card={carte(7)} english={false} artwork="/fixture.png" onClose={vi.fn()} onPrepare={vi.fn().mockResolvedValue("+25 points")} onReveal={onReveal} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gratter automatiquement" }).hasAttribute("disabled")).toBe(false));
    const canvas = document.querySelector("canvas");
    expect(canvas).not.toBeNull();
    await act(async () => { fireEvent.pointerDown(canvas!, { pointerId: 1, pointerType: "mouse", clientX: 5, clientY: 5 }); });
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(onReveal).not.toHaveBeenCalled();
  });
});
