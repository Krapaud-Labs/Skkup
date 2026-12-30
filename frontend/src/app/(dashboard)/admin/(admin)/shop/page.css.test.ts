import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const shopCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/shop/page.css"),
  "utf8",
);

describe("Admin Shop desktop row density", () => {
  test("fills the desktop content viewport before splitting space equally between panels", () => {
    expect(shopCss).toContain(".skuup-premium-admin-shell .skuup-admin-shop-page {\n    display: flex;\n    flex: 1 1 0;\n    max-block-size: none;");
    expect(shopCss).toContain(".skuup-premium-admin-shell .skuup-admin-shop-page > .skuup-admin-shop-catalog,\n  .skuup-premium-admin-shell .skuup-admin-shop-page > .skuup-admin-shop-purchases {\n    display: flex;\n    flex: 1 1 0;");
  });

  test("keeps catalogue and purchase table headers sticky inside their scroll regions", () => {
    expect(shopCss).toContain(".skuup-premium-admin-shell .skuup-admin-shop-table-wrap > .skuup-admin-shop-table thead th {\n  position: sticky;\n  z-index: 4;\n  inset-block-start: 0;\n  background: var(--dashboard-table-header-surface);");
  });

  test("fits five product and purchase rows into equal panel scrollers", () => {
    expect(shopCss).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-premium-admin-shell .skuup-admin-shop-page .skuup-admin-shop-catalog .skuup-admin-shop-table tbody tr,");
    expect(shopCss).toContain(".skuup-admin-shop-purchases-table tbody tr { height: 3.15rem; }");
    expect(shopCss).toContain("padding: .2rem .75rem;");
    expect(shopCss).toContain("line-height: 1.1;");
    expect(shopCss).toContain("width: 2rem;");
    expect(shopCss).toContain("height: 2rem;");
    expect(shopCss).toContain("overflow: auto;");
  });

  test("keeps compact row actions usable and centered", () => {
    expect(shopCss).toContain(".skuup-premium-admin-shell .skuup-admin-shop-actions {");
    expect(shopCss).toContain("justify-content: var(--dashboard-table-action-align);");
    expect(shopCss).toContain(".skuup-admin-shop-actions > .skuup-button.skuup-button {");
    expect(shopCss).toContain("min-height: 2rem;");
    expect(shopCss).toContain("font-size: .8rem;");
  });

  test("separates the shop pagination label from its controls", () => {
    expect(shopCss).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-premium-admin-shell .skuup-admin-shop-page .skuup-shop-pagination {");
    expect(shopCss).toContain("display: flex;");
    expect(shopCss).toContain("align-items: center;");
    expect(shopCss).toContain("justify-content: center;");
    expect(shopCss).toContain("gap: var(--dashboard-table-column-gap);");
    expect(shopCss).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-premium-admin-shell .skuup-admin-shop-page .skuup-shop-pagination > span {");
  });

  test("separates catalogue and recent-purchase panels on compact screens", () => {
    expect(shopCss).toContain("@media (max-width: 900px)");
    expect(shopCss).toContain("flex-direction: column;");
    expect(shopCss).toContain(".skuup-admin-shop-page > .skuup-admin-shop-catalog,");
    expect(shopCss).toContain(".skuup-admin-shop-page > .skuup-admin-shop-purchases");
    expect(shopCss).toContain("block-size: clamp(20rem, 42dvh, 26rem);");
    expect(shopCss).toContain("flex: 1 1 0;");
    expect(shopCss).toContain("overscroll-behavior: contain;");
    expect(shopCss).toContain("overflow-y: auto;");
    expect(shopCss).toContain("min-block-size: 10rem;");
    expect(shopCss).toContain(".skuup-admin-shop-page .skuup-admin-shop-table {\n    display: table;\n    min-inline-size: 48rem;");
  });

  test.each([1280, 1440])("bounds both internal scrollers at %ipx desktop width", (width) => {
    expect(width).toBeGreaterThan(900);
    expect(shopCss).toContain("@media (min-width: 901px) and (max-width: 1599px)");
    expect(shopCss).toContain(".skuup-admin-shop-page > .skuup-admin-shop-catalog,");
    expect(shopCss).toContain(".skuup-admin-shop-page > .skuup-admin-shop-purchases");
    expect(shopCss).toContain("flex: 1 1 0;");
    expect(shopCss).toContain("min-block-size: 0;");
    expect(shopCss).toContain("overflow: auto;");
    expect(shopCss).toContain("overscroll-behavior: contain;");
    expect(shopCss).toContain("font-size: clamp(14px, 1vw, 15px);");
    expect(shopCss).toContain("font-size: clamp(12px, .86vw, 13px);");
  });
});
