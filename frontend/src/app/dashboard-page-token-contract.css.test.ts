import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const viewerRoot = "src/app/(dashboard)/dashboard/(viewer)";
const adminRoot = "src/app/(dashboard)/admin/(admin)";
const adminShared = read("src/app/(dashboard)/admin/admin-shared.css");

describe("shared dashboard page typography contract", () => {
  it("routes generic Viewer section titles, subtitles, and body copy through shared tokens", () => {
    const shop = read(`${viewerRoot}/boutique/page.css`);
    const rewards = read(`${viewerRoot}/recompenses/page.css`);
    const draws = read(`${viewerRoot}/tirages/page.css`);
    const viewerHome = read(`${viewerRoot}/(home)/page.css`);

    expect(shop).toContain("font-size: var(--dashboard-type-body)");
    expect(shop).toContain("font-size: var(--dashboard-type-section-title)");
    expect(shop).toContain("font-size: var(--dashboard-type-subtitle)");
    expect(rewards).toContain("font-size: var(--dashboard-type-section-title)");
    expect(rewards).toContain("font-size: var(--dashboard-type-subtitle)");
    expect(draws).toContain("font-size: var(--dashboard-type-section-title)");
    expect(draws).toContain("font-size: var(--dashboard-type-subtitle)");
    expect(viewerHome).toContain("font-size: var(--dashboard-type-subtitle)");
  });

  it("keeps generic Admin title and user preview type on shared tokens", () => {
    const adminHome = read(`${adminRoot}/(home)/page.css`);
    const adminUsers = read(`${adminRoot}/users/page.css`);
    const users = read(`${adminRoot}/users/page.css`);

    expect(adminHome).toContain("font-size: var(--dashboard-type-page-title)");
    expect(adminHome).not.toMatch(/\.skuup-premium-admin-shell \.skuup-dashboard-page-title\s*\{[^}]*font-size:\s*clamp/);
    expect(users).toContain("font-size: var(--dashboard-type-section-title)");
    expect(users).toContain("font-size: var(--dashboard-type-body)");
  });

  it("leaves the extension illustration stylesheet outside this migration", () => {
    const extension = read(`${viewerRoot}/extension/page.css`);
    expect(extension).toContain(".skuup-extension-page");
    expect(extension).toContain("border-radius: var(--dashboard-radius-control)");
  });

  it("uses canonical panel and scrollbar primitives in the migrated shared panels", () => {
    const shop = read(`${viewerRoot}/boutique/page.css`);
    const rules = read(`${viewerRoot}/reglement/page.css`);
    const draws = read(`${viewerRoot}/tirages/page.css`);

    for (const sheet of [rules, draws]) {
      expect(sheet).toContain("var(--dashboard-border-panel)");
      expect(sheet).toContain("var(--dashboard-radius-panel)");
      expect(sheet).toContain("var(--dashboard-surface-panel)");
    }
    expect(shop).toContain("--shop-line: var(--dashboard-border-panel)");
    expect(shop).toContain("--shop-panel: var(--dashboard-surface-panel)");
    expect(shop).toContain("border-radius: var(--dashboard-radius-panel)");
    expect(shop).toContain("var(--dashboard-panel-content-inset)");
    expect(adminShared).not.toContain("scrollbar-color: var(--dashboard-accent) var(--dashboard-panel-raised)");
    expect(adminShared).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track)");
  });

  it("keeps common Viewer and Admin modal frame properties on shared dashboard primitives", () => {
    const viewerShell = read("src/app/dashboard-shell.css");
    const adminShell = read("src/app/(dashboard)/admin/admin-shared.css");

    for (const [sheet, selector] of [
      [viewerShell, ".skuup-viewer-dialog {"],
      [adminShell, ".skuup-premium-admin-shell .skuup-admin-modal {"],
    ]) {
      const rule = sheet.slice(sheet.indexOf(selector));
      expect(rule).toContain("border: 1px solid var(--dashboard-border-selected)");
      expect(rule).toContain("border-radius: var(--dashboard-radius-panel)");
      expect(rule).toContain("background: var(--dashboard-modal-surface)");
      expect(rule).toContain("padding: var(--dashboard-modal-padding)");
      expect(rule).toContain("gap: var(--dashboard-modal-gap)");
      expect(rule).toContain("color: var(--dashboard-ink)");
    }
    expect(viewerShell).toContain(".skuup-viewer-dialog-backdrop { position: fixed");
    expect(viewerShell).toContain("backdrop-filter: blur(var(--dashboard-modal-overlay-blur))");
    expect(adminShell).toContain(".skuup-admin-modal-backdrop {");
    expect(adminShell).toContain("backdrop-filter: blur(var(--dashboard-modal-overlay-blur))");
    expect(viewerShell).toContain(".skuup-viewer-dialog-close");
    expect(adminShell).toContain(".skuup-admin-modal-close");
    expect(viewerShell).toContain("border-radius: var(--dashboard-radius-control)");
    expect(adminShell).toContain("border-radius: var(--dashboard-radius-control)");
    expect(viewerShell).toContain("background: var(--dashboard-surface-raised)");
    expect(adminShell).toContain("background: var(--dashboard-surface-raised)");
    expect(viewerShell).toContain("font-size: var(--dashboard-modal-close-icon-size)");
    expect(adminShell).toContain("font-size: var(--dashboard-modal-close-icon-size)");
    expect(viewerShell).toContain("line-height: var(--dashboard-modal-title-line-height)");
    expect(adminShell).toContain("line-height: var(--dashboard-modal-title-line-height)");
    expect(viewerShell).toContain("padding: var(--dashboard-modal-viewport-inset)");
    expect(adminShell).toContain("padding: var(--dashboard-modal-viewport-inset)");
    expect(viewerShell).toContain("padding: var(--dashboard-modal-viewport-inset-compact)");
    expect(adminShell).toContain("padding: var(--dashboard-modal-viewport-inset-compact)");
    expect(viewerShell).toContain("max-block-size: var(--dashboard-modal-max-block-size-compact)");
    expect(adminShell).toContain("max-block-size: var(--dashboard-modal-max-block-size-compact)");
    expect(viewerShell).toContain("padding: var(--dashboard-modal-padding-compact)");
    expect(adminShell).toContain("padding: var(--dashboard-modal-padding-compact)");
    expect(adminShell).not.toMatch(/\.skuup-premium-admin-shell :is\(\.skuup-admin-panel-heading h2, \.skuup-admin-page-heading h2, main h2\)\s*\{[^}]*line-height:\s*1\.2/);
  });

  it("routes equivalent desktop navigation, topbar, and modal values through shared tokens", () => {
    const viewerShell = read("src/app/dashboard-shell.css");
    const adminShell = read("src/app/(dashboard)/admin/admin-shared.css");
    const sharedShell = read("src/app/dashboard-shell.css");
    const tokens = read("src/app/design-tokens.css");
    for (const token of ["--dashboard-navigation-desktop-link-gap", "--dashboard-navigation-desktop-link-height", "--dashboard-navigation-desktop-link-padding", "--dashboard-navigation-desktop-label-size", "--dashboard-topbar-min-height", "--dashboard-topbar-margin-after", "--dashboard-topbar-actions-gap", "--dashboard-topbar-title-size", "--dashboard-modal-overlay-surface", "--dashboard-modal-overlay-blur", "--dashboard-modal-gap", "--dashboard-modal-padding", "--dashboard-modal-surface", "--dashboard-modal-title-size", "--dashboard-modal-title-line-height", "--dashboard-modal-max-block-size", "--dashboard-modal-max-block-size-compact", "--dashboard-modal-viewport-inset", "--dashboard-modal-viewport-inset-compact", "--dashboard-modal-padding-compact", "--dashboard-modal-shadow", "--dashboard-modal-close-size", "--dashboard-modal-close-icon-size", "--dashboard-modal-close-inset", "--dashboard-modal-close-border", "--dashboard-modal-close-border-hover", "--dashboard-modal-close-disabled-border", "--dashboard-modal-close-disabled-opacity", "--dashboard-modal-close-shadow", "--dashboard-modal-close-shadow-hover", "--dashboard-modal-close-shadow-active", "--dashboard-focus-outline", "--dashboard-focus-outline-offset", "--dashboard-motion-control"]) {
      expect(tokens).toContain(`${token}:`);
    }
    expect(viewerShell).toContain("gap: var(--dashboard-navigation-desktop-link-gap)");
    expect(viewerShell).toContain("min-height: var(--dashboard-navigation-desktop-link-height)");
    expect(adminShell).toContain("gap: var(--dashboard-navigation-link-gap)");
    expect(adminShell).toContain("min-height: var(--dashboard-navigation-item-height)");
    expect(viewerShell).toContain("min-height: var(--dashboard-topbar-min-height)");
    expect(adminShell).toContain("min-height: var(--dashboard-topbar-min-height)");
    expect(viewerShell).toContain("background: var(--dashboard-modal-surface)");
    expect(adminShell).toContain("background: var(--dashboard-modal-surface)");
    expect(viewerShell).toContain("background: var(--dashboard-modal-overlay-surface)");
    expect(adminShell).toContain("background: var(--dashboard-modal-overlay-surface)");
    expect(viewerShell).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
    expect(adminShell).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
    expect(viewerShell).toContain("box-shadow: var(--dashboard-modal-shadow)");
    expect(adminShell).toContain("box-shadow: var(--dashboard-modal-shadow)");
    expect(viewerShell).toContain("transition: var(--dashboard-motion-control)");
    expect(viewerShell).toContain("transition: var(--dashboard-motion-control)");
    expect(viewerShell).toContain("outline: var(--dashboard-focus-outline)");
    expect(adminShell).toContain("outline: var(--dashboard-focus-outline)");
  });

  it("locks computed geometry and control metrics to one Viewer/Admin desktop contract", () => {
    const tokens = read("src/app/design-tokens.css");
    const shell = read("src/app/dashboard-shell.css");
    const admin = read("src/app/(dashboard)/admin/admin-shared.css");
    const rewards = read(`${viewerRoot}/recompenses/page.css`);
    const routeSheets = [
      `${viewerRoot}/(home)/page.css`, `${viewerRoot}/boutique/page.css`, `${viewerRoot}/compte/page.css`,
      `${viewerRoot}/extension/page.css`, `${viewerRoot}/recompenses/page.css`, `${viewerRoot}/reglement/page.css`, `${viewerRoot}/tirages/page.css`,
      `${adminRoot}/(home)/page.css`, `${adminRoot}/users/page.css`, `${adminRoot}/moderation/page.css`,
      `${adminRoot}/raffles/page.css`, `${adminRoot}/shop/page.css`,
    ].map(read);

    expect(tokens).toContain("--dashboard-page-padding-block-start: 1rem");
    expect(tokens).toContain("--dashboard-page-padding-block-end: .8rem");
    expect(tokens).toContain("--dashboard-page-padding: var(--dashboard-page-padding-block-start) var(--dashboard-page-gutter-inline) var(--dashboard-page-padding-block-end)");
    expect(tokens).toContain("--dashboard-topbar-min-height: 4.375rem");
    expect(tokens).toContain("--dashboard-type-body: 1rem");
    expect(tokens).toContain("--dashboard-type-body-line-height: 1.5");
    expect(tokens).toContain("--dashboard-panel-padding: 1.5rem");
    expect(tokens).toContain("--dashboard-button-padding: .85rem 1.25rem");
    expect(tokens).toContain("--dashboard-button-min-height: 2.75rem");
    expect(tokens).toContain("--dashboard-table-cell-padding: .75rem 1rem");
    expect(shell).toContain("min-height: var(--dashboard-button-min-height)");
    expect(shell).toContain("padding: var(--dashboard-button-padding)");
    expect(shell).toContain("padding: var(--dashboard-panel-padding)");
    expect(shell).toContain("padding: var(--dashboard-table-cell-padding)");
    expect(shell).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track)");
    expect(admin).toContain("padding: var(--dashboard-page-padding)");
    expect(admin).toContain("flex: 0 0 var(--dashboard-topbar-min-height)");
    expect(admin).toContain("padding: var(--dashboard-table-cell-padding)");
    expect(rewards).not.toContain("padding-block-end: .65rem");
    expect(routeSheets).toHaveLength(12);
  });

  it("routes equivalent Viewer and Admin page insets and panel gaps through common tokens", () => {
    const tokens = read("src/app/design-tokens.css");
    const viewerHome = read(`${viewerRoot}/(home)/page.css`);
    const shop = read(`${viewerRoot}/boutique/page.css`);
    const extension = read(`${viewerRoot}/extension/page.css`);
    const rewards = read(`${viewerRoot}/recompenses/page.css`);
    const rules = read(`${viewerRoot}/reglement/page.css`);
    const raffles = read(`${viewerRoot}/tirages/page.css`);
    const adminHome = read(`${adminRoot}/(home)/page.css`);
    const adminUsers = read(`${adminRoot}/users/page.css`);
    const adminShared = read("src/app/(dashboard)/admin/admin-shared.css");
    const shell = read("src/app/dashboard-shell.css");

    expect(tokens).toContain("--dashboard-page-gutter-inline: clamp(.85rem, 2vw, 1.75rem)");
    expect(tokens).toContain("--dashboard-page-row-gap: 1.2rem");
    expect(tokens).toContain("--dashboard-page-column-gap: clamp(.55rem, .9vh, .8rem)");
    expect(tokens).toContain("--dashboard-section-row-gap: 1.2rem");
    expect(tokens).toContain("--dashboard-section-column-gap: clamp(.55rem, .9vw, .8rem)");
    expect(shell).toContain("padding-inline: var(--dashboard-page-gutter-inline)");
    for (const sheet of [viewerHome, shop, extension, rewards, rules, raffles]) {
      expect(sheet).toContain("padding: var(--dashboard-page-padding)");
      expect(sheet).toContain("var(--dashboard-page-row-gap)");
    }
    expect(adminHome).toContain("row-gap: var(--dashboard-content-gap)");
    expect(adminHome).toContain("column-gap: var(--dashboard-content-gap)");
    expect(adminUsers).toContain("row-gap: var(--dashboard-page-row-gap)");
    expect(adminUsers).toContain("column-gap: var(--dashboard-page-column-gap)");
    expect(adminUsers).toContain("padding-inline: 0");
    expect(adminUsers).not.toContain("padding-inline: .4vw .4vw");
    expect(rewards).not.toContain("padding-inline: .85rem");
    expect(rewards).not.toContain(".skuup-secondary-rewards { padding: .75rem;");
    expect(adminShared).toContain("font-size: var(--dashboard-kpi-label-size-prominent)");
    expect(adminShared).toContain("font-size: var(--dashboard-kpi-value-size-prominent)");
    expect(adminShared).not.toMatch(/skuup-admin-main-cockpit \.skuup-admin-kpi strong\s*\{[^}]*--dashboard-kpi-value-size-wide/);
  });

  it("applies the Home page inset to every top-level Viewer and Admin route root", () => {
    const shell = read("src/app/dashboard-shell.css");
    const tokens = read("src/app/design-tokens.css");
    const routeRoots = [
      [`${viewerRoot}/(home)/page.css`, ".skuup-viewer-dashboard-home"],
      [`${viewerRoot}/recompenses/page.css`, ".skuup-secondary-rewards"],
      [`${viewerRoot}/boutique/page.css`, ".skuup-secondary-shop"],
      [`${viewerRoot}/compte/page.css`, ".skuup-secondary-account"],
      [`${viewerRoot}/extension/page.css`, ".skuup-extension-page"],
      [`${viewerRoot}/reglement/page.css`, ".skuup-secondary-rules"],
      [`${viewerRoot}/tirages/page.css`, ".skuup-dashboard-raffles-page"],
      [`${adminRoot}/(home)/page.css`, ".skuup-admin-main-cockpit"],
      [`${adminRoot}/moderation/page.css`, ".skuup-moderation-admin-v3"],
      [`${adminRoot}/users/page.css`, ".skuup-users-admin-v3"],
      [`${adminRoot}/raffles/page.css`, ".skuup-raffle-admin-v3"],
      [`${adminRoot}/shop/page.css`, ".skuup-admin-shop-page"],
      [`${adminRoot}/announcements/page.css`, ".skuup-announcements-page"],
    ] as const;
    expect(tokens).toContain("--dashboard-page-padding:");
    expect(shell).toContain(".skuup-premium-dashboard-content > :not(.skuup-viewer-topbar, .sr-only)");
    expect(shell).toContain("padding: var(--dashboard-page-padding)");
    expect(shell).toContain(".skuup-premium-dashboard-content > :has(.skuup-viewer-dashboard-home)");
    expect(shell).toContain("padding: 0;");
    for (const [sheetPath, root] of routeRoots) expect(read(sheetPath)).toContain(root);
    expect(shell).not.toMatch(/\.skuup-premium-dashboard-content\s*>\s*:is\([^)]*(?:scroll|list|table)/);
  });

  it("locks measured H2, panel, KPI, table heading, and button gaps to common values", () => {
    const tokens = read("src/app/design-tokens.css");
    const shell = read("src/app/dashboard-shell.css");
    const account = read("src/app/(dashboard)/dashboard/(viewer)/compte/page.css");
    expect(tokens).toMatch(/--dashboard-section-title-line-height:\s*[^;]+;/);
    expect(tokens).toMatch(/--dashboard-kpi-value-line-height:\s*[^;]+;/);
    expect(tokens).toMatch(/--dashboard-button-content-gap:\s*[^;]+;/);
    expect(shell).toContain("font-size: var(--dashboard-type-section-title)");
    expect(shell).toContain("line-height: var(--dashboard-section-title-line-height)");
    expect(shell).toContain("padding: var(--dashboard-panel-padding)");
    expect(shell).toContain("font-size: var(--dashboard-kpi-value-size-prominent)");
    expect(shell).toContain("line-height: var(--dashboard-kpi-value-line-height)");
    expect(shell).toContain(":has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-premium-dashboard-content main h2");
    expect(shell).toContain(":has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-viewer-kpi-copy :is(strong, p:last-child)");
    expect(shell).toContain("table th {\n  font-size: var(--dashboard-type-body)");
    expect(shell).toContain("gap: var(--dashboard-button-content-gap)");
    expect(account).toContain(".skuup-secondary-account .skuup-account-section-heading h2 { font-size: var(--dashboard-type-section-title)");
    expect(account).toContain("line-height: var(--dashboard-section-title-line-height)");
    expect(account).not.toMatch(/\.skuup-secondary-account\s+\.skuup-account-section-heading\s+h2\s*\{[^}]*font-size:\s*clamp/);
  });

  it("routes every measured Viewer and Admin geometry and weight divergence through semantic primitives", () => {
    const tokens = read("src/app/design-tokens.css");
    const shell = read("src/app/dashboard-shell.css");
    const admin = read("src/app/(dashboard)/admin/admin-shared.css");

    for (const token of [
      "--dashboard-navigation-column-width", "--dashboard-navigation-shell-padding",
      "--dashboard-navigation-section-gap", "--dashboard-navigation-item-height",
      "--dashboard-navigation-item-padding", "--dashboard-navigation-item-font-size",
      "--dashboard-navigation-item-font-weight", "--dashboard-page-layout-gap",
      "--dashboard-section-title-font-weight", "--dashboard-kpi-value-font-weight",
      "--dashboard-button-font-weight", "--dashboard-button-margin",
      "--dashboard-panel-content-gap",
    ]) expect(tokens).toMatch(new RegExp(`${token}:\\s*[^;]+;`));

    expect(shell).toContain("padding: 0;");
    expect(shell).toContain("row-gap: var(--dashboard-page-layout-gap)");
    expect(shell).toContain("font-size: var(--dashboard-type-body)");
    expect(shell).toContain("line-height: var(--dashboard-type-body-line-height)");
    expect(shell).toContain("margin-block-end: 0");
    expect(shell).toContain("font-weight: var(--dashboard-section-title-font-weight)");
    expect(shell).toContain("font-weight: var(--dashboard-kpi-value-font-weight)");
    expect(shell).toContain("font-weight: var(--dashboard-button-font-weight)");
    expect(shell).toContain("gap: var(--dashboard-panel-content-gap)");
    expect(shell).toContain("grid-template-columns: var(--dashboard-navigation-column-width)");
    expect(shell).toContain("max-inline-size: 9.2rem");
    expect(admin).toContain("min-height: var(--dashboard-navigation-brand-min-height)");
    expect(admin).toContain("grid-template-columns: var(--dashboard-navigation-column-width)");
    expect(admin).toContain("padding: var(--dashboard-navigation-shell-padding)");
    expect(admin).toContain("min-height: var(--dashboard-navigation-item-height)");
  });
});
