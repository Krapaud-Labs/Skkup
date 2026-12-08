import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const rulesCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/reglement/page.css"), "utf8");

describe("shared Dashboard Viewer top spacing", () => {
  it("reduces the shared topbar and secondary page gaps within Viewer only", () => {
    expect(shellCss).toContain(".skuup-viewer-topbar { display: flex; min-height: var(--dashboard-topbar-min-height);");
    expect(shellCss).toContain("margin-bottom: var(--dashboard-topbar-margin-after)");
    expect(rulesCss).toContain(".skuup-premium-dashboard-content:has(.skuup-secondary-rules) > .skuup-dashboard-page {\n  display: grid;");
    expect(rulesCss).toContain("gap: clamp(.65rem, 1.1vh, 1rem);");
    expect(rulesCss).toContain("padding: clamp(.7rem, 1.2vh, 1rem) clamp(.9rem, 1.8vw, 1.6rem) .75rem;");
  });

  it("keeps the Admin shell outside the spacing override", () => {
    expect(rulesCss).toContain(":has(.skuup-secondary-rules)");
    expect(rulesCss).not.toContain("skuup-premium-admin-shell");
  });
});
