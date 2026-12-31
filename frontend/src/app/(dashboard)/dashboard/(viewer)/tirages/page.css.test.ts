import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tiragesCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/tirages/page.css"),
  "utf8",
);

describe("Viewer Tirages compact layout", () => {
  it("aligns the desktop list heading with search and reduces the detail panel top inset", () => {
    expect(tiragesCss).toContain("@media (min-width: 1200px) {");
    expect(tiragesCss).toContain('grid-template-areas:\n      "heading toolbar"\n      "list list";');
    expect(tiragesCss).toContain(".skuup-dashboard-raffles-page .skuup-raffles-list-heading { grid-area: heading; }");
    expect(tiragesCss).toContain(".skuup-dashboard-raffles-page .skuup-raffles-toolbar { grid-area: toolbar; }");
    expect(tiragesCss).toContain(".skuup-dashboard-raffles-page .skuup-raffle-detail-hero { align-items: start; }");
    expect(tiragesCss).toContain(".skuup-dashboard-raffles-page .skuup-raffle-detail { padding-block-start: 1rem; }");
  });

  it("reserves more of the mobile viewport for the selected draw and keeps both panes bounded", () => {
    expect(tiragesCss).toContain("grid-template-rows: minmax(14rem, .44fr) minmax(17rem, .56fr);");
    expect(tiragesCss).toContain("block-size: 100%;\n    min-block-size: 0;");
    expect(tiragesCss).toContain("overflow: auto;\n    overscroll-behavior: contain;");
  });

  it("keeps the ticket illustration to the right of a readable title on narrow screens", () => {
    expect(tiragesCss).toContain("grid-template-columns: minmax(0, 1fr) 4.5rem;");
    expect(tiragesCss).toContain(".skuup-dashboard-raffles-page .skuup-raffle-detail-hero > :first-child {\n    grid-column: 2;");
    expect(tiragesCss).toContain(".skuup-dashboard-raffles-page .skuup-raffle-detail-hero > :last-child {\n    grid-column: 1;");
    expect(tiragesCss).toContain("inline-size: 4.25rem;");
  });

  it("keeps standard desktop KPI labels readable and prize overflow inside its panel", () => {
    const standardDesktop = tiragesCss.slice(
      tiragesCss.indexOf("/* Preserve readable KPI labels and isolate long prize lists at standard desktop sizes. */"),
      tiragesCss.indexOf("/* Use the full Viewer content height while keeping overflow inside each pane. */"),
    );
    expect(standardDesktop).toContain("@media (min-width: 901px) and (max-width: 1599px)");
    expect(standardDesktop).toContain("grid-template-columns: repeat(3, minmax(0, 1fr));");
    expect(standardDesktop).toContain("overflow-wrap: anywhere;");
    expect(standardDesktop).toContain("grid-template-rows: auto auto minmax(0, 1fr) auto;");
    expect(standardDesktop).toContain(".skuup-dashboard-raffles-page .skuup-raffle-prizes ul {\n    min-block-size: 0;\n    overflow: auto;");
    expect(standardDesktop).toContain(".skuup-dashboard-raffles-page .skuup-raffle-action {\n    min-block-size: 0;\n    align-self: end;");
    expect(standardDesktop).toContain(".skuup-dashboard-host.skuup-dashboard-host:has(.skuup-dashboard-raffles-page) .skuup-raffle-summary .skuup-viewer-kpi-copy > span:first-child {");
    expect(standardDesktop).toContain("white-space: normal;");
    expect(standardDesktop).toContain(".skuup-dashboard-host.skuup-dashboard-host:has(.skuup-dashboard-raffles-page) .skuup-raffle-summary .skuup-viewer-kpi-copy > strong {");
    expect(standardDesktop).toContain("white-space: nowrap;");
  });

  it("prevents desktop raffle rows from shrinking until their title and status overlap", () => {
    const standardDesktop = tiragesCss.slice(
      tiragesCss.indexOf("/* Preserve readable KPI labels and isolate long prize lists at standard desktop sizes. */"),
      tiragesCss.indexOf("/* Use the full Viewer content height while keeping overflow inside each pane. */"),
    );
    expect(standardDesktop).toContain(".skuup-dashboard-raffles-page .skuup-raffle-list-item {\n    flex: 0 0 auto;\n    min-block-size: 4.5rem;");
    expect(standardDesktop).toContain(".skuup-dashboard-raffles-page .skuup-raffle-card-status-line {\n    display: flex;");
    expect(standardDesktop).toContain(".skuup-dashboard-raffles-page .skuup-raffle-card-status-line > :last-child {");
    expect(standardDesktop).toContain("overflow-wrap: anywhere;");
  });

  it("scales only the remaining-time value down at 1280px so it stays on one line", () => {
    const narrowDesktop = tiragesCss.slice(
      tiragesCss.indexOf("@media (min-width: 901px) and (max-width: 1320px)"),
      tiragesCss.indexOf("/* Use the full Viewer content height while keeping overflow inside each pane. */"),
    );
    expect(narrowDesktop).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-dashboard-raffles-page) .skuup-raffle-summary > [role=\"status\"] .skuup-viewer-kpi-copy > strong {");
    expect(narrowDesktop).toContain("font-size: clamp(1rem, 1vw, 1.1rem);");
    expect(narrowDesktop).toContain("max-inline-size: 100%;");
    expect(narrowDesktop).toContain("white-space: nowrap;");
    expect(narrowDesktop).toContain("max-inline-size: 100%;");
  });

  it("wraps Viewer status filters on mobile so the published-result option is never clipped", () => {
    const mobileTabs = tiragesCss.slice(tiragesCss.lastIndexOf(".skuup-dashboard-raffles-page .skuup-raffles-tabs {"));
    const mobileButtons = tiragesCss.slice(tiragesCss.lastIndexOf(".skuup-dashboard-raffles-page .skuup-raffles-tabs button {"));
    expect(mobileTabs).toContain("inline-size: 100%;\n    min-inline-size: 0;\n    box-sizing: border-box;\n    flex-wrap: wrap;\n    overflow: visible;");
    expect(mobileButtons).toContain("flex: 1 1 auto;\n    white-space: nowrap;");
  });
});
