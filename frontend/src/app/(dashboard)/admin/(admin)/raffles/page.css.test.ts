import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const routeCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/raffles/page.css"),
  "utf8",
);

describe("Admin Raffles shared dashboard tokens", () => {
  it("uses shared KPI, table alignment and scrollbar tokens while keeping its viewport", () => {
    expect(routeCss).toContain("min-block-size: var(--dashboard-kpi-min-height);");
    expect(routeCss).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-wide) minmax(0, 1fr);");
    expect(routeCss).toContain("gap: var(--dashboard-kpi-copy-gap-prominent) var(--dashboard-kpi-content-gap);");
    expect(routeCss).toContain("padding: var(--dashboard-kpi-padding);");
    expect(routeCss).toContain("font-size: var(--dashboard-kpi-label-size-prominent);");
    expect(routeCss).toContain("font-size: var(--dashboard-kpi-value-size-prominent);");
    expect(routeCss).toContain("text-align: var(--dashboard-table-cell-align);");
    expect(routeCss).toContain("text-align: var(--dashboard-table-action-align);");
    expect(routeCss).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(routeCss).toContain("block-size: calc(3.5rem + 8 * 4.55rem);");
    expect(routeCss).toContain("overflow: auto;");
  });
});
