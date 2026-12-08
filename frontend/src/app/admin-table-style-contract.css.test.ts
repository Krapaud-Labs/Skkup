import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const sharedAdminCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const dashboardTokens = readFileSync(
  resolve(process.cwd(), "src/app/design-tokens.css"),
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
});
