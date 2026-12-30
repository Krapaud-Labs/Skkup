import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const routeCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/raffles/page.css"),
  "utf8",
);

describe("Admin Raffles shared dashboard tokens", () => {
  it("centre les messages d’état vide dans toute la zone de liste", () => {
    expect(routeCss).toContain(".skuup-raffles-table-wrap:has(> .skuup-admin-inline-empty)");
    expect(routeCss).toContain("align-items: center;");
    expect(routeCss).toContain("justify-content: center;");
    expect(routeCss).toContain("text-align: center;");
  });
  it("uses shared KPI, table alignment and scrollbar tokens while filling its viewport", () => {
    expect(routeCss).toContain("min-block-size: var(--dashboard-kpi-min-height);");
    expect(routeCss).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-wide) minmax(0, 1fr);");
    expect(routeCss).toContain("gap: var(--dashboard-kpi-copy-gap-prominent) var(--dashboard-kpi-content-gap);");
    expect(routeCss).toContain("padding: var(--dashboard-kpi-padding);");
    expect(routeCss).toContain("font-size: var(--dashboard-kpi-label-size-prominent);");
    expect(routeCss).toContain("font-size: var(--dashboard-kpi-value-size-prominent);");
    expect(routeCss).toContain("text-align: var(--dashboard-table-cell-align);");
    expect(routeCss).toContain("text-align: var(--dashboard-table-action-align);");
    expect(routeCss).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(routeCss).toContain("grid-template-rows: auto auto minmax(0, 1fr);");
    expect(routeCss).toContain("flex: 1 1 0;\n    block-size: auto;\n    max-block-size: none;");
    expect(routeCss).toContain("overflow: auto;");
  });

  it("stacks compact controls and gives the raffle table its own scroll region", () => {
    expect(routeCss).toContain("@media (max-width: 1100px)");
    expect(routeCss).toContain("flex-direction: column;");
    expect(routeCss).toContain(".skuup-raffle-page-toolbar {\n    display: flex;");
    expect(routeCss).toContain(".skuup-raffle-page-toolbar {\n    display: flex;\n    flex: 0 0 auto;");
    expect(routeCss).toContain(".skuup-raffle-admin-grid-wide {");
    expect(routeCss).toContain("display: block;");
    expect(routeCss).toContain(".skuup-raffle-admin-list {");
    expect(routeCss).toContain(".skuup-raffle-filters > * {");
    expect(routeCss).toContain(".skuup-raffle-status-filter {");
    expect(routeCss).toContain(".skuup-raffles-table-wrap {");
    expect(routeCss).toContain("overflow-y: auto;");
    expect(routeCss).toContain("block-size: clamp(12rem, 36dvh, 22rem);");
    expect(routeCss).toContain("min-inline-size: 48rem;");
    expect(routeCss).not.toContain(".skuup-raffles-scroll-hint");
    expect(routeCss).toContain("overflow-x: auto;");
    expect(routeCss).toContain("scrollbar-width: auto;");
    expect(routeCss).toContain("height: .75rem;");
    expect(routeCss).toContain(".skuup-raffles-table-wrap {\n    min-inline-size: 0;\n    min-block-size: 0;\n    block-size: clamp(12rem, 36dvh, 22rem);");
  });
  it("keeps compact desktop raffle content reachable while the toolbar wraps", () => {
    expect(routeCss).toContain("@media (min-width: 901px) and (max-width: 1100px)");
    expect(routeCss).toContain("overflow-y: auto;");
  });
});
