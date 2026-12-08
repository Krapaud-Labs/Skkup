import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const homeCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/(home)/page.css"), "utf8");
const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const homeComponent = readFileSync(resolve(process.cwd(), "src/components/dashboard/TableauDeBord.tsx"), "utf8");
const raffleCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/tirages/page.css"), "utf8");
const rewardsCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/recompenses/page.css"), "utf8");
const extensionCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/extension/page.css"), "utf8");
const accountCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/compte/page.css"), "utf8");

describe("viewer DASH-V3 visual composition", () => {
  it("defines the dashboard hero and its existing mark in the route component", () => {
    expect(homeComponent).toContain("skuup-viewer-v3-hero");
    expect(homeComponent).toContain("skuup-viewer-v3-hero-copy");
    expect(homeCss).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-section-heading");
    expect(homeCss).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-card-art-list");
    expect(homeComponent).not.toContain("skuup-viewer-v3-title-icon");
  });

  it("keeps KPI hierarchy and empty states visible at narrow widths", () => {
    expect(homeCss).toContain("grid-template-rows: auto auto minmax(0, 1fr) minmax(0, 1fr);");
    expect(homeCss).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-card-inventory-empty");
    expect(homeCss).toContain("@media (max-width: 900px)");
    expect(shellCss).toContain("@media (max-width: 680px)");
    expect(shellCss).toContain(".skuup-viewer-kpi-strip");
  });

  it("preserves natural card artwork and panel flow on desktop and mobile", () => {
    expect(homeCss).toContain(".skuup-viewer-dashboard-home .skuup-viewer-v3-scratch-card-image");
    expect(homeCss).toContain("object-fit: contain;");
    expect(homeCss).toContain("block-size: auto;");
    expect(homeCss).toContain(".skuup-viewer-dashboard-home .skuup-dashboard-panel {");
    expect(homeCss).toContain("block-size: 100%;");
    expect(homeCss).toContain("@media (max-width: 900px)");
    expect(homeCss).toContain("overflow: visible;");
  });

  it("keeps secondary routes scoped to their own stylesheets", () => {
    expect(raffleCss).toContain(".skuup-dashboard-raffles-page .skuup-raffles-list");
    expect(rewardsCss).toContain(".skuup-secondary-rewards .skuup-rewards-selected-content");
    expect(extensionCss).toContain(".skuup-extension-page .skuup-platform-grid");
    expect(accountCss).toContain(".skuup-secondary-account");
  });
});
