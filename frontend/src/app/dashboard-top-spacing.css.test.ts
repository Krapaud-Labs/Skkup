import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const rulesCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/reglement/page.css"), "utf8");

describe("shared Dashboard Viewer top spacing", () => {
  it("reduces the shared topbar and secondary page gaps within Viewer only", () => {
    expect(shellCss).toContain(".skuup-viewer-topbar { display: flex; min-height: var(--dashboard-topbar-min-height);");
    expect(shellCss).toContain("margin-bottom: var(--dashboard-topbar-margin-after)");
    expect(rulesCss).toMatch(/\.skuup-premium-dashboard-content:has\(\.skuup-secondary-rules\)\s*>\s*\.skuup-dashboard-page\s*\{/);
    expect(rulesCss).toContain("row-gap: var(--dashboard-page-row-gap);");
    expect(rulesCss).toContain("column-gap: var(--dashboard-page-column-gap);");
    expect(rulesCss).toContain("padding: var(--dashboard-page-padding);");
  });

  it("keeps the Admin shell outside the spacing override", () => {
    expect(rulesCss).toContain(":has(.skuup-secondary-rules)");
    expect(rulesCss).not.toContain("skuup-premium-admin-shell");
  });
});
