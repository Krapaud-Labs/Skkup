import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const sharedAdminCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const adminCockpitCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/(home)/page.css"),
  "utf8",
);
const dashboardTokens = readFileSync(
  resolve(process.cwd(), "src/app/design-tokens.css"),
  "utf8",
);
const dashboardShellCss = readFileSync(
  resolve(process.cwd(), "src/app/dashboard-shell.css"),
  "utf8",
);

describe("shared Admin data table styling", () => {
  test("keeps headers fixed and opaque within internal table scrollers", () => {
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-admin-scroll-area:has(> table) thead th {");
    expect(sharedAdminCss).toContain("position: sticky;");
    expect(sharedAdminCss).toContain("inset-block-start: 0;");
    expect(sharedAdminCss).toContain("background: #17122b;");
  });

  test("shares readable alignment, row separators, hover and selected states", () => {
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-admin-scroll-area:has(> table) tbody td {");
    expect(sharedAdminCss).toContain("text-align: start;");
    expect(sharedAdminCss).toContain("border-block-end: 1px solid var(--dashboard-table-divider);");
    expect(sharedAdminCss).toContain("tbody tr:hover");
    expect(sharedAdminCss).toContain("tbody tr.is-selected");
  });

  test("includes the Users table wrapper in the shared HTML table contract", () => {
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-users-table-wrap th");
    expect(sharedAdminCss).toContain("padding: var(--dashboard-table-cell-padding);");
    expect(sharedAdminCss).toContain("--dashboard-table-divider");
    expect(sharedAdminCss).toContain("--dashboard-table-row-selected");
    expect(readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8")).toContain(".skuup-users-table-wrap > table");
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-users-table-wrap tr.is-selected td {\n  background: var(--dashboard-table-row-selected);");
    const usersPageCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/users/page.css"), "utf8");
    expect(usersPageCss).not.toContain("color-mix(in srgb, var(--dashboard-accent) 24%, transparent)");
    expect(usersPageCss).toContain("background: var(--dashboard-table-row-selected);");
  });

  test("applies the same tokens to announcement, inventory and cockpit tabular views", () => {
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-admin-inventory-head");
    expect(sharedAdminCss).toContain("max-block-size: clamp(22rem, 55dvh, 42rem);");
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-admin-table-head");
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-announcements-table-head");
    expect(sharedAdminCss).toContain("--dashboard-table-row-hover");
    expect(sharedAdminCss).toContain("--dashboard-table-row-selected");
    expect(dashboardTokens).toContain("--dashboard-table-header-surface:");
    expect(dashboardTokens).toContain("--dashboard-table-divider:");
  });

  test("limits the shared contract to Admin internal scrollers", () => {
    expect(sharedAdminCss).toContain(".skuup-premium-admin-shell .skuup-admin-scroll-area:has(> table)");
    expect(sharedAdminCss).not.toContain(".skuup-premium-dashboard-shell .skuup-admin-scroll-area:has(> table)");
  });

  test("shares the table density tokens with the Admin cockpit instead of local dimensions", () => {
    expect(dashboardTokens).toContain("--dashboard-table-row-min-height: 3.25rem;");
    expect(dashboardTokens).toContain("--dashboard-table-header-min-height: 2.5rem;");
    expect(adminCockpitCss).toContain("var(--dashboard-table-row-min-height)");
    expect(adminCockpitCss).toContain("var(--dashboard-table-header-min-height)");
    expect(adminCockpitCss).not.toContain(".skuup-admin-main-cockpit .skuup-admin-table-row { min-height: 3.2rem; }");
    expect(adminCockpitCss).not.toContain(".skuup-admin-main-cockpit .skuup-admin-table-row { min-height: 3.5rem; }");
    expect(adminCockpitCss).toContain(".skuup-premium-admin-shell .skuup-admin-data-panel .skuup-admin-table-row { column-gap: var(--dashboard-table-column-gap); }");
  });

  test("uses the shared table tokens for Admin cockpit home list rows and their hover", () => {
    const cockpitCss = readFileSync(
      resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/(home)/page.css"),
      "utf8",
    );
    const rowRule = cockpitCss.match(/\.skuup-premium-admin-shell \.skuup-admin-home-list-row \{[^}]+\}/)?.[0] ?? "";
    expect(rowRule).toContain("min-height: var(--dashboard-table-row-min-height);");
    expect(rowRule).toContain("gap: var(--dashboard-table-column-gap);");
    expect(rowRule).toContain("border-bottom: 1px solid var(--dashboard-table-divider);");
    expect(rowRule).toContain("padding: var(--dashboard-table-cell-padding);");
    expect(cockpitCss).toContain(".skuup-premium-admin-shell .skuup-admin-home-list-row:hover,");
    expect(cockpitCss).toContain("background: var(--dashboard-table-row-hover);");
    expect(cockpitCss).toContain(".skuup-premium-admin-shell .skuup-admin-home-list-row:focus-visible {\n  outline: 2px solid var(--dashboard-accent);");
  });

  test("keeps cockpit table typography on shared tokens and prevents wrapped rows from expanding", () => {
    expect(adminCockpitCss).toContain("--admin-cockpit-copy-size: var(--dashboard-type-body);");
    expect(adminCockpitCss).toContain("--admin-cockpit-dense-size: var(--dashboard-font-size-body);");
    expect(adminCockpitCss).toContain(".skuup-admin-data-panel .skuup-admin-table-row > span strong {");
    expect(adminCockpitCss).toContain("text-overflow: ellipsis;\n  white-space: nowrap;\n  overflow-wrap: normal;");
    expect(adminCockpitCss).toContain("line-height: var(--dashboard-table-cell-line-height);");
    expect(adminCockpitCss).not.toContain("font-size: clamp(.875rem, .8rem + .3vw, 1rem);");
    const homeListTitleRule = adminCockpitCss.match(/\.skuup-premium-admin-shell \.skuup-admin-home-list-row strong \{([^}]+)\}/)?.[1] ?? "";
    const homeListMetadataRule = adminCockpitCss.match(/\.skuup-premium-admin-shell \.skuup-admin-home-list-row small \{([^}]+)\}/)?.[1] ?? "";
    expect(homeListTitleRule).toContain("font-size: var(--dashboard-type-body);");
    expect(homeListMetadataRule).toContain("font-size: var(--dashboard-font-size-body);");
    expect(homeListMetadataRule).toContain("text-overflow: ellipsis;");
    expect(homeListMetadataRule).toContain("white-space: nowrap;");
    expect(adminCockpitCss).toContain(".skuup-premium-admin-shell .skuup-admin-main-cockpit .skuup-admin-home-list-row {\n    min-height: var(--dashboard-table-row-min-height);\n    min-block-size: var(--dashboard-table-row-min-height);\n    flex: 0 0 var(--dashboard-table-row-min-height);");
    expect(adminCockpitCss).not.toContain(".skuup-premium-admin-shell .skuup-admin-main-cockpit .skuup-admin-home-list-row {\n    min-height: 0;\n    flex: 1 1 0;");
    expect(adminCockpitCss).not.toContain("min-block-size: 2.9rem;");
    expect(dashboardShellCss).toContain(":is(.skuup-viewer-kpi-copy strong, .skuup-admin-kpi strong, .skuup-admin-kpi-value)");
    expect(dashboardShellCss).not.toContain('[class*="kpi"] strong');
  });
});
