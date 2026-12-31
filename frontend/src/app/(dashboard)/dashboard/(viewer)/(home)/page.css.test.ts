import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/(home)/page.css"), "utf8");
const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const designTokens = readFileSync(resolve(process.cwd(), "src/app/design-tokens.css"), "utf8");
const desktopRules = css.slice(css.indexOf("/* Desktop layout: reference proportions"));

describe("Viewer home desktop composition", () => {
  it("matches the reference topbar height", () => {
    expect(shellCss).toContain("grid-template-rows: 4.375rem minmax(0, 1fr);");
    expect(shellCss).toContain("min-block-size: 4.375rem;");
  });

  it("keeps the reference two-column proportions for reward and activity panels", () => {
    expect(css).toContain("grid-template-columns: minmax(0, 1.41fr) minmax(0, 1fr);");
  });

  it("shows activity as readable vertical rows in an internally scrollable panel", () => {
    expect(desktopRules).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-activity-list {\n    display: grid;\n    grid-template-columns: minmax(0, 1fr);");
    expect(desktopRules).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-activity-copy :is(strong, small) {\n    overflow: visible;\n    text-overflow: clip;\n    white-space: normal;");
  });

  it("scopes the neutral draw layout and card artwork to the Viewer home", () => {
    expect(css).toContain(".skuup-premium-dashboard-content:has(.skuup-viewer-dashboard-home) .skuup-viewer-v3-draws-panel .skuup-viewer-v3-neutral-state .skuup-viewer-v3-empty-icon img");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-scratch-card-image { display: block; inline-size: 100%; block-size: auto; max-block-size: 100%; object-fit: contain;");
    expect(desktopRules).toContain(":has(.skuup-viewer-dashboard-home)");
    expect(desktopRules).not.toContain(".skuup-dashboard-host:has(.skuup-admin-dashboard-home)");
  });

  it("sizes the empty scratch-card icon like the upcoming-draw illustration and keeps its copy centered", () => {
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-card-inventory-empty > :is(img, svg) { display: block; inline-size: min(clamp(6rem, 8vw, 7.5rem), 100%); block-size: auto; max-block-size: 7.5rem; aspect-ratio: 1; flex: 0 1 auto; color: #c87aff; object-fit: contain; }");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-card-inventory-empty > div { display: grid; justify-items: center; gap: .25rem; max-inline-size: 100%; }");
    expect(css).toContain(".skuup-premium-dashboard-content:has(.skuup-viewer-dashboard-home) .skuup-viewer-v3-draws-panel .skuup-viewer-v3-neutral-state .skuup-viewer-v3-empty-icon img { display: block; inline-size: min(6rem, 100%);");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draws-panel .skuup-viewer-v3-neutral-state { gap: .25rem; }");
  });

  it("keeps the active draw information grouped and compact inside its existing card", () => {
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-heading { display: grid;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-open { display: inline-flex;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-prizes li { display: grid; grid-template-columns: minmax(0, 1fr) auto;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draws-panel {\n  --dashboard-panel-content-gap: .35rem;");
    expect(css).not.toContain("--dashboard-panel-padding: .8rem;");
    expect(designTokens).toContain("--dashboard-panel-padding: 1.5rem;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-content {\n  display: grid;\n  flex: 1 1 0%;\n  grid-template-rows: auto minmax(0, 1fr) auto;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-prizes { display: grid; min-block-size: 0; align-content: center;");
    expect(css).toContain("@media (min-width: 901px) and (max-height: 780px)");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-heading-main { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; min-inline-size: 0; gap: .45rem; }");
    expect(css).toContain("@media (max-width: 1100px)");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-registration { display: flex;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-draw-register { min-block-size: 2.2rem;");
  });

  it("centers an unframed empty participation state like the approved dashboard", () => {
    const emptyState = css.slice(css.indexOf(".skuup-viewer-dashboard-home .skuup-viewer-v3-participations > .skuup-viewer-v3-empty-panel {"));
    expect(emptyState).toContain("display: grid;");
    expect(emptyState).toContain("border: 0;");
    expect(emptyState).toContain("background: transparent;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-activity-list { margin-block-start: .25rem; }");
    expect(desktopRules).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-activity-list {\n    display: grid;\n    grid-template-columns: minmax(0, 1fr);\n    grid-auto-flow: row;\n    grid-auto-rows: minmax(3.2rem, auto);\n    align-content: start;");
  });

  it("uses the shared KPI composition without changing Home activity row sizing", () => {
    expect(css).toContain("grid-auto-rows: minmax(3.2rem, auto);");
    expect(shellCss).toContain(".skuup-viewer-kpi-segment");
    expect(shellCss).toContain(".skuup-viewer-kpi-copy");
  });

  it("uses the canonical dashboard panel padding token", () => {
    expect(css).toContain("padding: var(--dashboard-panel-padding);");
  });

  it("keeps the short-height Viewer shell fixed and fits card artwork inside its block", () => {
    const shortHeightRules = css.slice(
      css.indexOf("/* Preserve the fixed Viewer shell"),
      css.indexOf("/* Keep the scratch CTA inside its fixed card"),
    );
    expect(shortHeightRules).toContain("@media (min-width: 901px) and (max-height: 1000px)");
    expect(shortHeightRules).toContain("grid-template-rows: auto minmax(16rem, 1fr) minmax(14rem, 1fr);");
    expect(shortHeightRules).toContain("block-size: 100%;\n    max-inline-size: 100%;\n    max-block-size: 100%;\n    object-fit: contain;");
    expect(shortHeightRules).not.toContain(".skuup-dashboard-host");
    expect(shortHeightRules).not.toContain("overflow: visible;");
    expect(shellCss).toContain("block-size: 100dvh;");
    expect(shellCss).toContain("overflow: hidden;");
  });

  it("keeps the scratch-card artwork out of the panel crop area", () => {
    const artworkRules = css.slice(css.indexOf(".skuup-viewer-dashboard-home .skuup-viewer-v3-card-art-list {\n  position: relative;"));
    expect(artworkRules).toContain("block-size: 9rem;\n  box-sizing: content-box;\n  padding-block: 1rem;\n  transform: none;");
    expect(css).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-card-inventory-body {\n  display: grid;\n  flex: 1 1 auto;\n  place-items: center;\n  min-block-size: 0;\n  overflow: auto;\n  overscroll-behavior: contain;");
    expect(artworkRules).not.toContain("transform: translateY(-.65rem);");
    expect(desktopRules).not.toContain("translateY(-.8rem)");
    expect(desktopRules).not.toContain("translateY(-1rem)");
  });

  it("keeps the scratch action fully inside its fixed card at standard desktop widths", () => {
    const standardDesktop = css.slice(
      css.indexOf("/* Keep the scratch CTA inside its fixed card on standard desktop viewports. */"),
      css.indexOf(".skuup-premium-dashboard-content:has(.skuup-viewer-dashboard-home) > .skuup-viewer-dashboard-home"),
    );
    expect(standardDesktop).toContain("@media (min-width: 901px) and (max-width: 1599px)");
    expect(standardDesktop).toContain("block-size: 6.5rem;");
    expect(standardDesktop).toContain("min-block-size: 2.65rem;");
    expect(standardDesktop).toContain("margin-block-start: .25rem;");
  });

  it("fits larger undistorted scratch artwork and the CTA into the available inventory height", () => {
    const responsiveInventory = css.slice(css.indexOf("/* Fit the scratch artwork and its action into the inventory's available height. */"));
    expect(responsiveInventory).toContain("grid-template-rows: minmax(0, 1fr) auto;");
    expect(responsiveInventory).toContain("inline-size: min(100%, 44rem);");
    expect(responsiveInventory).toContain("padding-block: .75rem;");
    expect(responsiveInventory).toContain("aspect-ratio: 1664 / 945;");
    expect(responsiveInventory).toContain("object-fit: contain;");
    expect(responsiveInventory).toContain("margin-block-start: 0;");
    expect(responsiveInventory).toContain(":only-child) > .skuup-viewer-v3-card-art-item");
    expect(responsiveInventory).toContain(":first-child:nth-last-child(2)) > .skuup-viewer-v3-card-art-item");
  });

  it("shows full upcoming-draw prize names at a larger readable size", () => {
    const responsiveInventory = css.slice(css.indexOf("/* Fit the scratch artwork and its action into the inventory's available height. */"));
    expect(responsiveInventory).toContain(".skuup-viewer-v3-draw-prize-name > strong {");
    expect(responsiveInventory).toContain("font-size: clamp(.8rem, .95vw, .95rem);");
    expect(responsiveInventory).toContain("white-space: normal;");
    expect(responsiveInventory).toContain("overflow-wrap: anywhere;");
    expect(responsiveInventory).toContain("overflow: visible;");
    expect(responsiveInventory).not.toContain("-webkit-line-clamp");
    expect(responsiveInventory).not.toContain("text-overflow: ellipsis;");
  });
});
