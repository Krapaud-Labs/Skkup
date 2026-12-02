import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const rewardsCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/recompenses/page.css"),
  "utf8",
);
const viewerShopCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/boutique/page.css"),
  "utf8",
);
const adminShopCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/shop/page.css"),
  "utf8",
);
const adminAnnouncementsCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/announcements/page.css"),
  "utf8",
);
const adminUsersCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/users/page.css"),
  "utf8",
);

function declarations(source: string, selector: string) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`));
  expect(match, `Missing selector: ${selector}`).toBeDefined();
  return match?.[1] ?? "";
}

describe("dashboard empty states", () => {
  it("centres Rewards empty messages without an inset frame", () => {
    const empty = declarations(rewardsCss, ".skuup-secondary-rewards .skuup-viewer-empty");
    expect(empty).toContain("align-items: center;");
    expect(empty).toContain("justify-content: center;");
    expect(empty).toContain("border: 0;");
    expect(empty).toContain("background: transparent;");
    expect(rewardsCss).toContain(".skuup-rewards-selected-content:has(> .skuup-viewer-empty)");
  });

  it("centres the Viewer Shop detail placeholder without a dotted surface", () => {
    const empty = declarations(viewerShopCss, ".skuup-secondary-shop .skuup-shop-detail-empty");
    expect(empty).toContain("place-items: center;");
    expect(empty).toContain("border: 0;");
    expect(empty).toContain("background: transparent;");
  });

  it("centres an empty Admin Announcements list in its fixed scroll area", () => {
    const emptyList = declarations(
      adminAnnouncementsCss,
      '.skuup-premium-admin-shell .skuup-announcements-record-list:has(.skuup-announcements-empty-state) > [role="list"]',
    );
    expect(emptyList).toContain("display: grid;");
    expect(emptyList).toContain("min-block-size: 100%;");
    expect(emptyList).toContain("align-content: center;");
    expect(emptyList).toContain("justify-items: center;");
    expect(adminAnnouncementsCss).toContain(".skuup-premium-admin-shell .skuup-announcements-empty-state");
  });

  it("centres Admin Users empty table and preview messages within their panels", () => {
    const table = declarations(
      adminUsersCss,
      ".skuup-users-admin-v3 .skuup-users-empty-row > td",
    );
    const preview = declarations(
      adminUsersCss,
      ".skuup-users-admin-v3 .skuup-user-preview:has(> .skuup-user-preview-empty)",
    );
    const empty = declarations(adminUsersCss, ".skuup-users-admin-v3 .skuup-users-empty-message");
    expect(table).toContain("block-size: 100%;");
    expect(preview).toContain("display: flex;");
    expect(empty).toContain("display: grid;");
    expect(empty).toContain("place-items: center;");
    expect(empty).toContain("border: var(--dashboard-empty-border);");
    expect(empty).toContain("background: var(--dashboard-empty-surface);");
  });

  it("uses shared dashboard tokens for Admin Users KPIs, table, surfaces and scrolling", () => {
    expect(adminUsersCss).toContain("gap: var(--dashboard-content-gap);");
    expect(adminUsersCss).toContain("padding: var(--dashboard-panel-content-inset);");
    expect(adminUsersCss).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-wide) minmax(0, 1fr);");
    expect(adminUsersCss).toContain("gap: var(--dashboard-kpi-copy-gap-prominent) var(--dashboard-kpi-content-gap);");
    expect(adminUsersCss).toContain("padding: var(--dashboard-kpi-padding);");
    expect(adminUsersCss).toContain("font-size: var(--dashboard-kpi-label-size-prominent);");
    expect(adminUsersCss).toContain("font-size: var(--dashboard-kpi-value-size-prominent);");
    expect(adminUsersCss).toContain("text-align: var(--dashboard-table-cell-align);");
    expect(adminUsersCss).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(adminUsersCss).toContain("width: var(--dashboard-scrollbar-size);");
    expect(adminUsersCss).toContain("height: var(--dashboard-scrollbar-size);");
    expect(adminUsersCss).not.toContain("background: #17122b;");
    expect(adminUsersCss).not.toContain("background: #1a1430;");
  });

  it("centres only Admin Shop no-data messages, leaving loading and error states distinct", () => {
    const empty = declarations(
      adminShopCss,
      ".skuup-premium-admin-shell .skuup-admin-shop-page .skuup-admin-shop-state-empty",
    );
    expect(empty).toContain("place-items: center;");
    expect(empty).toContain("border: var(--dashboard-empty-border);");
    expect(empty).toContain("background: var(--dashboard-empty-surface);");
  });

  it("uses shared dashboard tokens for Admin Shop surfaces, tables, and scrollbars", () => {
    expect(adminShopCss).toContain("background: var(--dashboard-empty-surface);");
    expect(adminShopCss).toContain("text-align: var(--dashboard-empty-text-align);");
    expect(adminShopCss).toContain("padding: var(--dashboard-panel-content-inset);");
    expect(adminShopCss).toContain("font-size: var(--dashboard-type-section-title);");
    expect(adminShopCss).toContain("font-size: var(--dashboard-type-subtitle);");
    expect(adminShopCss).toContain("text-align: var(--dashboard-table-cell-align);");
    expect(adminShopCss).toContain("justify-content: var(--dashboard-table-action-align);");
    expect(adminShopCss).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(adminShopCss).toContain("width: var(--dashboard-scrollbar-size);");
    expect(adminShopCss).toContain("height: var(--dashboard-scrollbar-size);");
    expect(adminShopCss).not.toContain("#bd66f0");
    expect(adminShopCss).not.toContain("rgb(31 21 53 / 70%)");
  });
});
