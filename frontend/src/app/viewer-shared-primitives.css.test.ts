import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const accountMenuCss = readFileSync(resolve(process.cwd(), "src/app/account-menu.css"), "utf8");
const accountMenu = readFileSync(resolve(process.cwd(), "src/components/dashboard/MenuCompteDashboard.tsx"), "utf8");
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
  it("keeps Viewer logo bounds aligned with the Admin responsive image sizes", () => {
    const viewerShell = ".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell))";
    const viewerLogoSelector = `${viewerShell} .skuup-dashboard-brand-image`;
    expect(shellCss).toContain(`${viewerShell} .skuup-premium-dashboard-brand {\n  min-block-size: var(--dashboard-navigation-brand-min-height);\n  margin: 0;\n  padding: .2rem .35rem;\n}`);
    expect(shellCss).toContain(`${viewerLogoSelector} { max-inline-size: 12rem; }`);
    expect(shellCss).toContain(`@media (max-width: 900px) {\n  ${viewerLogoSelector} { max-inline-size: 6rem; }\n}`);
    expect(shellCss).toContain(`@media (max-width: 560px) {\n  ${viewerLogoSelector} { max-inline-size: 10rem; }\n}`);
  });

  it("centralizes Viewer frame, navigation, topbar, and type hierarchy", () => {
    expect(designTokens).toContain("--dashboard-type-page-title: clamp(2.1rem, 3vw, 2.75rem);");
    expect(designTokens).toContain("--dashboard-type-section-title: clamp(1.2rem, 1.9vw, 1.65rem);");
    expect(designTokens).toContain("--dashboard-type-subtitle: clamp(.95rem, 1vw, 1rem);");
    expect(designTokens).toContain("--dashboard-type-body: 1rem;");
    expect(shellCss).toContain(".skuup-premium-dashboard-nav-link.skuup-premium-dashboard-nav-active");
    expect(shellCss).toContain(".skuup-viewer-topbar {");
    expect(accountMenu).toContain("skuup-account-trigger");
    expect(accountMenuCss).toMatch(/\.skuup-account-trigger\s*\{[^}]*border:\s*1px solid var\(--dashboard-button-control-border\)/);
    expect(shellCss).toMatch(/\.skuup-account-trigger:focus-visible\s*\{[^}]*outline:\s*var\(--dashboard-focus-outline\);[^}]*box-shadow:\s*none;/);
    expect(accountMenuCss).toContain(".skuup-account-label {");
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-dashboard-brand-image { max-inline-size: 12rem; }");
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-viewer-wordmark { inline-size: min(100%, 9.2rem); block-size: auto; }");
  });

  it("expands the Viewer shell to one full-width track at tablet and mobile breakpoints", () => {
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) > .skuup-premium-dashboard-shell.skuup-dashboard-shared-frame { grid-template-columns: minmax(0, 1fr); block-size: auto;");
  });

  it("keeps route sheets focused on their page composition rather than shell overrides", () => {
    for (const sheet of viewerSheets) {
      const shellScopedSelectors = sheet.match(/[^{}]*\.skuup-dashboard-host:has\([^{}]*\)\s*[^{}]*\{/g) ?? [];
      const allowedRouteScope = sheet.includes(".skuup-secondary-shop")
        ? ".skuup-secondary-shop"
        : sheet.includes(".skuup-secondary-account")
          ? ".skuup-secondary-account"
          : sheet.includes(".skuup-dashboard-raffles-page")
            ? ".skuup-dashboard-raffles-page"
            : null;
      if (allowedRouteScope) {
        expect(shellScopedSelectors.length).toBeGreaterThan(0);
        expect(shellScopedSelectors.every((selector) => selector.includes(allowedRouteScope))).toBe(true);
      } else expect(shellScopedSelectors).toHaveLength(0);
      expect(sheet).not.toContain(".skuup-premium-dashboard-nav {");
      expect(sheet).not.toContain("> .skuup-viewer-topbar {");
      expect(sheet).not.toContain("--viewer-page-title-size");
      expect(sheet).not.toContain("--viewer-body-size");
      const buttonRules = sheet.match(/[^{}]*\.skuup-button[^{}]*\{[^{}]*\}/g) ?? [];
      for (const buttonRule of buttonRules) {
        expect(buttonRule).not.toMatch(/(?:background(?:-color|-image)?|box-shadow|border(?:-color)?):/);
        const radius = buttonRule.match(/border-radius:\s*([^;]+)/)?.[1];
        if (radius) expect(radius.trim()).toBe("var(--dashboard-radius-control)");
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

  it("applies the shared table surface, density, divider and interaction tokens to Viewer history", () => {
    expect(designTokens).toContain("--dashboard-table-row-min-height:");
    expect(shellCss).toContain(":is(.skuup-history-table, .skuup-admin-scroll-area > table, .skuup-users-table-wrap > table) thead th");
    expect(shellCss).toContain("background: var(--dashboard-table-header-surface);");
    expect(shellCss).toContain("border-block-end: 1px solid var(--dashboard-table-divider);");
    expect(shellCss).toContain("background: var(--dashboard-table-row-hover);");
  });
});
