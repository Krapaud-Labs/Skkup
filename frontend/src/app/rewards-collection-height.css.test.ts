import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/recompenses/page.css"),
  "utf8",
);
const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const rewardsComponent = readFileSync(resolve(process.cwd(), "src/components/dashboard/CentreRecompenses.tsx"), "utf8");

describe("Dashboard rewards collection alignment", () => {
  it("lets the collection fill its panel and scrolls its own card list", () => {
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-main-grid {\n  display: grid;");
    expect(css).toContain("grid-template-columns: minmax(0, 1.22fr) minmax(19rem, .88fr);");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-collection-scroll { display: flex;");
    expect(css).toContain("overflow: auto;");
  });

  it("uses the released ticket-panel space for the two main panels", () => {
    expect(css).toContain("grid-template-rows: var(--dashboard-kpi-min-height, 6.25rem) minmax(0, 1fr);");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-empty-sparkle { inline-size: 1.875rem; block-size: 1.875rem; flex: 0 0 1.875rem;");
    expect(css).not.toContain(".skuup-secondary-rewards .skuup-rewards-empty-sparkle {\n    inline-size: 7.5rem;");
    expect(css).not.toContain(".skuup-secondary-rewards .skuup-rewards-support-grid");
  });

  it("stacks reward panels at the route breakpoints without fixed collection heights", () => {
    expect(css).toContain("@media (max-width: 900px)");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-layout { grid-template-rows: auto minmax(27rem, auto); overflow: visible; }");
    expect(css).toContain("@media (max-width: 640px)");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-main-grid { grid-template-columns: minmax(0, 1fr); }");
    expect(css).not.toContain(".skuup-rewards-collection { block-size:");
  });

  it("keeps scratch artwork proportional and card labels readable", () => {
    expect(css).toContain(".skuup-secondary-rewards .skuup-scratch-art { display: grid; inline-size: 100%; aspect-ratio: 4 / 3;");
    expect(css).toContain(".skuup-secondary-rewards .skuup-scratch-card h3 { min-block-size: 2.3em;");
    expect(css).toContain("overflow-wrap: anywhere; text-wrap: balance;");
    expect(css).toContain(".skuup-secondary-rewards .skuup-scratch-card .skuup-badge { max-inline-size: 100%; overflow: hidden;");
  });

  it("fills the desktop collection height without stretching 4:3 card artwork", () => {
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-content: start;");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-grid {\n    inline-size: 100%;\n    flex: 0 0 auto;\n    align-content: start;");
    expect(css).not.toContain(".skuup-secondary-rewards .skuup-rewards-grid.is-sparse");
    expect(css).toContain(".skuup-secondary-rewards .skuup-scratch-art { display: grid; inline-size: 100%; aspect-ratio: 4 / 3;");
    expect(css).not.toContain("inline-size: min(100%, 45rem)");
  });

  it("keeps the segmented announcements KPI composition fluid across viewport sizes", () => {
    expect(rewardsComponent).toContain("skuup-secondary-kpi-strip skuup-viewer-kpi-strip");
    expect(shellCss).toContain(".skuup-viewer-kpi-strip");
    expect(shellCss).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-wide, 3.25rem) minmax(0, 1fr);");
    expect(shellCss).toContain(".skuup-viewer-kpi-icon > :is(img, svg)");
    expect(shellCss).toContain(".skuup-viewer-kpi-copy :is(small, p:first-child, span:first-child)");
    expect(shellCss).toContain(".skuup-viewer-kpi-copy :is(strong, p:last-child)");
    expect(shellCss).toContain("@media (max-width: 680px)");
    expect(css).not.toContain("@media (min-width: 1600px)");
  });

  it("retains used-card and keyboard focus feedback", () => {
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-card-used-mark { position: absolute;");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-scratch-action");
    expect(shellCss).toContain(".skuup-app-shell :is(a, button, input, select, textarea):focus-visible { outline: var(--dashboard-focus-outline);");
  });
});
