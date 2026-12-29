import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/announcements/page.css"),
  "utf8",
);
const sharedCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);

describe("Admin announcement compact filters", () => {
  it("keeps editor guidance, validation messages and dates readable on narrow screens", () => {
    expect(css).toContain(".skuup-announcement-field-meta {");
    expect(css).toContain(".skuup-announcement-editor-error {");
    expect(css).toContain(".skuup-announcement-date-guidance,");
    expect(css).toContain("@media (max-width: 560px)");
    expect(css).toMatch(/@media \(max-width: 560px\)[\s\S]*?\.skuup-premium-admin-shell \.skuup-announcement-date-grid\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\);/);
  });

  it("keeps native announcement date inputs visible and directly editable", () => {
    expect(css).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-datetime-native\s*\{[^}]*color-scheme:\s*dark;/);
    expect(css).not.toMatch(/\.skuup-premium-admin-shell \.skuup-admin-datetime-native\s*\{[^}]*opacity:\s*0;/);
    expect(css).not.toContain(".skuup-admin-datetime-display");
  });

  it("keeps the announcement header on the shared opaque table style", () => {
    expect(css).toMatch(/\.skuup-premium-admin-shell \.skuup-announcements-page \.skuup-announcements-table-panel \.skuup-announcements-table-head\s*\{[^}]*background: var\(--dashboard-table-header-surface\);[^}]*color: var\(--dashboard-table-header-ink\);[^}]*text-transform: none;/);
    expect(css).toMatch(/\.skuup-premium-admin-shell \.skuup-announcements-page \.skuup-announcements-table-panel \.skuup-announcements-table-head\s*\{[^}]*border-block-end: 1px solid var\(--dashboard-table-divider\);/);
  });

  it("separates status filters and keeps the table in its internal scroller", () => {
    expect(css).toContain("@media (max-width: 900px)");
    expect(css).toContain(".skuup-announcements-status-filters {");
    expect(css).toContain("flex-wrap: wrap;");
    expect(css).toContain("gap: .4rem;");
    expect(css).toContain(".skuup-announcement-status-filter {");
    expect(css).toContain("white-space: normal;");
    expect(css).toContain(".skuup-announcements-record-list {");
    expect(css).toContain("overscroll-behavior: contain;");
  });

  it.each([1280, 1440])("wraps the state filters at %ipx desktop width", (width) => {
    expect(width).toBeGreaterThan(900);
    expect(css).toContain("@media (min-width: 901px) and (max-width: 1599px)");
    expect(css).toMatch(/\.skuup-announcements-page \.skuup-announcements-status-filters\s*\{[^}]*flex-wrap: wrap;[^}]*white-space: normal;/);
    expect(css).toMatch(/\.skuup-announcements-page \.skuup-announcement-status-filter\s*\{[^}]*min-inline-size: max-content;[^}]*white-space: nowrap;/);
  });

  it.each([1280, 1440])("gives announcement filters space and aligns headers to data at %ipx", (width) => {
    expect(width).toBeGreaterThan(900);
    expect(css).toContain("grid-template-columns: minmax(12rem, auto) minmax(0, 1fr);");
    expect(css).toContain(".skuup-announcements-toolbar > .skuup-button {\n    grid-column: 1;");
    expect(css).toContain(".skuup-announcements-filters {\n    display: grid;\n    min-inline-size: 0;\n    grid-column: 2;");
    expect(css).toContain("flex: 0 0 auto;\n    min-inline-size: max-content;");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcements-table-head > span:nth-child(3) {\n    grid-column: 3;");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcements-table-head > span:nth-child(2) {\n    grid-column: 2;");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcements-table-head {\n    box-sizing: border-box;\n    inline-size: calc(100% - 10rem);\n    padding-inline: .7rem;");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcement-record-select {\n    box-sizing: border-box;\n    grid-template-columns: minmax(0, 1.8fr) minmax(8rem, 1.1fr) minmax(6.5rem, .7fr) minmax(0, 0fr) minmax(0, 0fr);\n    padding: .35rem 10rem .35rem .7rem;");
    expect(css).toContain("inline-size: calc(100% - 14rem);");
    expect(css).toContain("grid-template-columns: minmax(0, 1.8fr) minmax(8rem, 1.1fr) minmax(6.5rem, .7fr);");
    expect(css).toContain("padding: 0 .7rem;");
    expect(css).toContain("min-block-size: 50px;\n    min-height: 50px;\n    align-items: stretch;");
    expect(css).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcements-table-panel .skuup-announcement-record {\n    grid-template-columns: minmax(0, 1fr) 14rem;");
    expect(css).toContain("grid-column: 1;\n    inline-size: 100%;");
    expect(css).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcements-table-panel .skuup-announcements-table-head {");
    expect(css).toContain(".skuup-premium-admin-shell .skuup-announcements-page .skuup-announcements-table-panel .skuup-announcement-record-select {");
  });

  it("keeps wide desktop announcement rows taller than their shared action buttons", () => {
    expect(css).toMatch(/@media \(min-width: 1600px\)[\s\S]*?\.skuup-premium-admin-shell \.skuup-announcements-page \.skuup-announcement-record\s*\{[^}]*block-size: 52px;[^}]*min-block-size: 52px;/);
    expect(css).toMatch(/@media \(min-width: 1600px\)[\s\S]*?\.skuup-premium-admin-shell \.skuup-announcements-page \.skuup-announcements-table-panel \.skuup-announcement-record-select\s*\{[^}]*block-size: 50px;[^}]*min-block-size: 50px;/);
    expect(css).toMatch(/\.skuup-premium-admin-shell \.skuup-announcements-page \.skuup-announcement-record-actions \.skuup-button\s*\{[^}]*min-height: 1\.9rem;[^}]*padding: \.15rem \.65rem;/);
  });

  it("keeps all six announcement KPI tabs visible above the toolbar on medium desktop", () => {
    expect(css).toContain("@media (min-width: 901px) and (max-width: 1599px)");
    expect(css).toContain(".skuup-premium-dashboard-content > .skuup-announcements-page > .skuup-admin-collection {");
    expect(css).toContain("display: flex;\n    flex: 1 1 0;\n    min-block-size: 0;\n    flex-direction: column;");
    expect(css).toContain(".skuup-announcements-page .skuup-announcement-tabs {");
    expect(css).toContain("grid-template-columns: repeat(3, minmax(0, 1fr));");
    expect(css).toContain(".skuup-announcement-tabs [role=\"tab\"]:nth-child(n + 4)");
  });
});
