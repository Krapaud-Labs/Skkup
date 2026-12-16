import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

test("la modale de grattage partage les tokens de cadre, overlay et fermeture", () => {
  const styles = readFileSync(resolve(process.cwd(), "src/components/dashboard/ScratchCardModal.css"), "utf8");
  expect(styles).toContain("background: var(--dashboard-modal-overlay-surface)");
  expect(styles).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
  expect(styles).toContain("border: 1px solid var(--dashboard-border-selected)");
  expect(styles).toContain("font-size: var(--dashboard-modal-title-size)");
  expect(styles).toContain(".skuup-scratch-modal-close:focus-visible");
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

function mockCanvas(progressRatio: number | "outside-only", mask: Awaited<ReturnType<typeof chargerMasqueRedimensionne>>) {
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
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 50, width: 100, height: 50, toJSON: () => ({}) });
  Object.defineProperties(HTMLCanvasElement.prototype, {
    setPointerCapture: { configurable: true, value: vi.fn() },
    hasPointerCapture: { configurable: true, value: vi.fn(() => false) },
    releasePointerCapture: { configurable: true, value: vi.fn() },
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 50, width: 100, height: 50, toJSON: () => ({}) };
  });
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => { callback(0); return 1; });
  return undefined;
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
    expect(document.querySelector(".skuup-scratch-modal-card")?.getAttribute("style")).toContain("1448 / 1086");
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
