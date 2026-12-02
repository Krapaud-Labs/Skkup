import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/tirages/page.css"),
  "utf8",
);
const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const page = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/tirages/page.tsx"),
  "utf8",
);
const drawList = readFileSync(resolve(process.cwd(), "src/components/raffles/ListeTirages.tsx"), "utf8");
const route = ".skuup-dashboard-raffles-page";

describe("Tirages Viewer scroll confinement", () => {
  it("confines desktop scrolling to the route host and panels", () => {
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) {");
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-premium-dashboard-content {");
    expect(css).toContain("overflow: auto;\n  overscroll-behavior: contain;");
  });

  it("centers metadata in a responsive two-column detail grid", () => {
    expect(css).toContain(`${route} .skuup-raffle-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));`);
    expect(css).toContain(`${route} .skuup-raffle-meta > div { border-radius: .6rem;`);
  });

  it("keeps the dashboard draw summary visible as a segmented KPI strip", () => {
    expect(drawList).toContain("skuup-raffle-summary-dashboard skuup-viewer-kpi-strip");
    expect(drawList).toContain("skuup-viewer-kpi-segment");
    expect(shellCss).toContain(".skuup-viewer-kpi-strip");
    expect(shellCss).toContain(".skuup-viewer-kpi-segment:last-child");
    expect(css).not.toContain(`${route} .skuup-raffle-summary,\n  ${route} .skuup-raffle-meta`);
  });

  it("separates the winner name and prize in the published-result row", () => {
    expect(css).toContain(`${route} .skuup-raffle-result li { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: .6rem; row-gap: .2rem; }`);
  });

  it("marks the Tirages route and keeps its desktop shell bounded", () => {
    expect(page).toContain('className="skuup-dashboard-page skuup-secondary-dashboard-page skuup-dashboard-raffles-page"');
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) > .skuup-premium-dashboard-shell.skuup-dashboard-shared-frame {");
    expect(css).toContain(`${route} .skuup-raffles-list {\n  display: flex;`);
  });

  it("reflows the list/detail workspace into page flow on mobile", () => {
    const mobileRules = css.slice(css.indexOf("@media (max-width: 900px)"));
    expect(mobileRules).toContain(`${route} > .skuup-raffles-workspace { grid-template-rows: auto auto; overflow: visible; }`);
    expect(mobileRules).toContain(`${route} .skuup-raffles-master-detail { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(12rem, auto) minmax(20rem, auto); }`);
    expect(mobileRules).toContain(`${route} .skuup-raffles-list { max-block-size: 28rem; }`);
  });
});
