import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const designTokens = readFileSync(resolve(process.cwd(), "src/app/design-tokens.css"), "utf8");
const viewerRoot = "src/app/(dashboard)/dashboard/(viewer)";
const viewerSheets = [
  "(home)/page.css",
  "boutique/page.css",
  "compte/page.css",
  "extension/page.css",
  "recompenses/page.css",
  "reglement/page.css",
  "tirages/page.css",
].map((route) => readFileSync(resolve(process.cwd(), viewerRoot, route), "utf8"));
const home = readFileSync(resolve(process.cwd(), "src/components/dashboard/TableauDeBord.tsx"), "utf8");
const rewards = readFileSync(resolve(process.cwd(), "src/components/dashboard/CentreRecompenses.tsx"), "utf8");
const draws = readFileSync(resolve(process.cwd(), "src/components/raffles/ListeTirages.tsx"), "utf8");
const stats = readFileSync(resolve(process.cwd(), "src/components/ui/BandeauStats.tsx"), "utf8");

describe("shared Viewer dashboard visual primitives", () => {
  it("centralizes Viewer frame, navigation, topbar, and type hierarchy", () => {
    expect(designTokens).toContain("--dashboard-type-page-title: clamp(2.1rem, 3vw, 2.75rem);");
    expect(designTokens).toContain("--dashboard-type-section-title: clamp(1.2rem, 1.9vw, 1.65rem);");
    expect(designTokens).toContain("--dashboard-type-subtitle: clamp(.95rem, 1vw, 1rem);");
    expect(designTokens).toContain("--dashboard-type-body: .92rem;");
    expect(shellCss).toContain(".skuup-premium-dashboard-nav-link.skuup-premium-dashboard-nav-active");
    expect(shellCss).toContain(".skuup-viewer-topbar {");
    expect(shellCss).toContain(".skuup-account-trigger { min-block-size: 2.5rem; border: 0; border-radius: 0;");
  });

  it("keeps route sheets focused on their page composition rather than shell overrides", () => {
    for (const sheet of viewerSheets) {
      expect(sheet).not.toContain(".skuup-dashboard-host:has(");
      expect(sheet).not.toContain(".skuup-premium-dashboard-nav {");
      expect(sheet).not.toContain("> .skuup-viewer-topbar {");
      expect(sheet).not.toContain("--viewer-page-title-size");
      expect(sheet).not.toContain("--viewer-body-size");
      const buttonRules = sheet.match(/[^{}]*\.skuup-button[^{}]*\{[^{}]*\}/g) ?? [];
      for (const buttonRule of buttonRules) {
        expect(buttonRule).not.toMatch(/(?:background(?:-color|-image)?|box-shadow|border(?:-color|-radius)?):/);
      }
    }
  });

  it("uses the same segmented KPI markup on Home, Rewards, and selected Draw details", () => {
    expect(home).toContain("skuup-viewer-kpi-strip");
    expect(rewards).toContain("skuup-secondary-kpi-strip skuup-viewer-kpi-strip");
    expect(draws).toContain("skuup-raffle-summary-dashboard skuup-viewer-kpi-strip");
    expect(stats).toContain("skuup-viewer-kpi-segment");
    expect(shellCss).toContain(".skuup-viewer-kpi-segment {");
    expect(shellCss).toContain(".skuup-viewer-kpi-copy :is(strong, p:last-child)");
  });

  it("keeps shared button, panel, scrollbar, and empty-state tokens scoped to dashboards", () => {
    expect(shellCss).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-button.skuup-button");
    expect(designTokens).toContain("--dashboard-surface-panel:");
    expect(designTokens).toContain("--dashboard-scrollbar-thumb:");
    expect(designTokens).toContain("--dashboard-empty-border: 0;");
    expect(designTokens).toContain("--dashboard-table-cell-align: start;");
    expect(shellCss).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(shellCss).toContain(".skuup-viewer-dialog-backdrop,");
    expect(shellCss).toContain(".skuup-viewer-empty, .skuup-shop-detail-empty, .skuup-viewer-v3-empty-panel");
    expect(shellCss).toContain(".skuup-history-table th, .skuup-history-table td");
    expect(shellCss).not.toContain(".skuup-storefront");
  });
});
