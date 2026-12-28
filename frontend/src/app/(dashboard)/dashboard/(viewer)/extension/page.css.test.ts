import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const extensionCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/extension/page.css"),
  "utf8",
);
const extensionRoute = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/extension/page.tsx"),
  "utf8",
);

describe("Viewer Extension connection steps", () => {
  it("keeps the paired-devices panel hidden when closed and tokenized when modal", () => {
    expect(extensionCss).toContain('[data-testid="extension-devices-panel"][data-open="false"] { display: none; }');
    expect(extensionCss).toContain(".skuup-extension-devices-backdrop");
    expect(extensionCss).toContain("backdrop-filter: blur(var(--dashboard-modal-overlay-blur))");
    expect(extensionCss).toContain(".skuup-extension-devices-panel[data-open=\"true\"]");
    expect(extensionCss).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
    expect(extensionCss).toContain("background: var(--dashboard-modal-surface)");
    expect(extensionCss).toContain("var(--dashboard-modal-overlay-surface)");
    expect(extensionCss).toContain("padding: var(--dashboard-modal-padding)");
    expect(extensionCss).toContain(".skuup-extension-devices-panel[data-open=\"true\"] :focus-visible");
    expect(extensionCss).toContain("var(--dashboard-modal-close-border)");
  });

  it("keeps a visible code slot and lets the desktop page fill its available height", () => {
    expect(extensionCss).toContain("[data-testid=\"extension-pairing-code-slot\"] { box-sizing: border-box; flex: 0 0 auto; min-block-size: 5.5rem;");
    expect(extensionCss).toContain("block-size: 100%;\n    max-block-size: none;\n    align-self: stretch;");
    expect(extensionCss).not.toContain("block-size: 50.625rem;");
  });

  it("scales the installation illustration inside its box without cropping", () => {
    expect(extensionCss).toContain("inline-size: min(82%, 22rem); block-size: min(100%, 22rem); max-block-size: 100%; object-fit: contain;");
  });

  it("loads the page CSS and keeps the short-height shell fixed around contained artwork", () => {
    expect(extensionRoute).toContain('import "./page.css";');
    expect(extensionCss).toContain("@media (min-width: 901px) and (max-height: 1000px)");
    expect(extensionCss).toContain("grid-template-rows: minmax(0, 1fr);");
    expect(extensionCss).toContain("grid-template-rows: repeat(2, minmax(0, 1fr));");
    expect(extensionCss).toContain("max-inline-size: 100%;\n    max-block-size: 100%;\n    object-fit: contain;");
    expect(extensionCss).toContain(".skuup-extension-page .skuup-extension-install-art img {\n    inline-size: auto;\n    block-size: auto;\n    max-inline-size: min(82%, 12rem);\n    max-block-size: min(15vh, 12rem);");
    expect(extensionCss).toContain(".skuup-extension-page .skuup-extension-step-row {\n    transform: none;");
    expect(extensionCss).not.toContain("block-size: auto;\n    max-block-size: none;");
    expect(extensionCss).not.toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-extension-page)");
  });

  it("keeps the complete browser illustration in its own grid row above the platform band", () => {
    expect(extensionCss).toContain("grid-template-rows: auto auto minmax(0, 1fr) auto;");
    expect(extensionCss).toContain(".skuup-extension-browser-art { position: relative; z-index: 0; display: grid; min-inline-size: 0; min-block-size: 0; flex: 1 1 auto; place-items: center; overflow: visible;");
    expect(extensionCss).toContain(".skuup-extension-browser-art img { position: absolute; inset: 0; display: block; inline-size: auto; block-size: auto; max-inline-size: 100%; max-block-size: 100%; margin: auto; object-fit: contain;");
    expect(extensionCss).toContain("@media (min-width: 1600px) and (min-height: 1000px)");
    expect(extensionCss).toContain(".skuup-extension-page .skuup-extension-browser-art img { transform: scale(2); }");
    expect(extensionCss).not.toContain(".skuup-extension-browser-art img { display: block; inline-size: 100%; block-size: 100%;");
  });

  it("hides the thumbnail-size browser illustration on phone widths", () => {
    expect(extensionCss).toContain("@media (max-width: 560px) {");
    expect(extensionCss).toContain(".skuup-extension-page .skuup-extension-platform-card {\n    grid-template-rows: auto auto auto;\n  }");
    expect(extensionCss).toContain(".skuup-extension-page .skuup-extension-browser-art {\n    display: none;\n  }");
  });

  it("keeps a visible fine frame around the reserved code slot", () => {
    expect(extensionCss).toContain("[data-testid=\"extension-pairing-code-slot\"] { box-sizing: border-box; flex: 0 0 auto; min-block-size: 5.5rem; border: 1px solid rgb(190 127 255 / 40%);");
  });

  it("keeps the complete pairing instructions reachable with the themed internal scroll on narrow screens", () => {
    expect(extensionCss).toContain("grid-template-rows: minmax(0, 1fr); overflow: hidden;");
    expect(extensionCss).toContain("min-block-size: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(extensionCss).toContain("[data-testid=\"extension-pairing-panel\"]::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dashboard-scrollbar-thumb); }");
  });

  it("removes the internal pairing card frame while preserving the separately framed code slot", () => {
    expect(extensionCss).toContain("[data-testid=\"extension-pairing-panel\"] { justify-content: flex-start; gap: clamp(.5rem, .8vh, .75rem); border: 0; border-radius: 0; background: transparent; box-shadow: none;");
  });

  it("keeps numbered step badges without a connector line crossing them", () => {
    expect(extensionCss).not.toContain(".skuup-extension-step-row::before");
    expect(extensionCss).toContain(".skuup-extension-step-row b { display: grid;");
    expect(extensionCss).toContain("border-radius: 50%");
  });

  it("centers supported platform content and relies on the shared neon install button", () => {
    expect(extensionCss).toContain(".skuup-platform-supported { position: relative; z-index: 1; display: flex; min-inline-size: 0; min-block-size: 3.9rem; align-items: center; justify-content: center;");
    expect(extensionCss).toContain(".skuup-extension-install-button { display: inline-flex;");
    expect(extensionCss).not.toContain(".skuup-extension-install-button { display: inline-flex; min-block-size: 2.8rem; flex: 0 0 auto; align-items: center; justify-content: center; align-self: center; gap: .65rem; border:");
    expect(extensionCss).not.toContain("linear-gradient(110deg, #a849f3, #7436d7)");
    expect(extensionCss).not.toContain(".skuup-extension-install-button .skuup-generated-icon");
  });
});
