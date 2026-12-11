import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const adminSharedCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const dashboardShellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const storefrontCss = readFileSync(resolve(process.cwd(), "src/app/storefront.css"), "utf8");
const nextConfig = readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8");
const brickUrl = '/assets/marketing/backgrounds/vitrine-neon-brick.webp?v=5b01c7e4';
const brickPath = resolve(process.cwd(), "public/assets/marketing/backgrounds/vitrine-neon-brick.webp");
const brickHashPrefix = createHash("sha256")
  .update(readFileSync(brickPath))
  .digest("hex")
  .slice(0, 8);

describe("shared dashboard background", () => {
  it("uses the showcase brick texture in the shared Viewer and Admin shell", () => {
    expect(dashboardShellCss).toContain(`url("${brickUrl}")`);
    expect(dashboardShellCss).toContain("linear-gradient(90deg, rgb(20 30 55 / 40%) 0%, rgb(0 30 14 / 40%) 52%, rgb(32 30 65 / 40%) 100%)");
    expect(dashboardShellCss).toContain("background-size: cover;");
    expect(adminSharedCss).toContain(`url("${brickUrl}")`);
    expect(storefrontCss).toContain(`url("${brickUrl}")`);
    expect([dashboardShellCss, adminSharedCss, storefrontCss].join("\n").match(/vitrine-neon-brick\.webp\?v=5b01c7e4/g)).toHaveLength(4);
    expect(brickUrl).toContain(`?v=${brickHashPrefix}`);
    expect(nextConfig).toContain('source: "/assets/marketing/backgrounds/vitrine-neon-brick.webp"');
    expect(nextConfig).toContain('value: "public, max-age=31536000, immutable"');
  });

  it("lets the shared dashboard navigation show the background through softly", () => {
    expect(dashboardShellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-premium-dashboard-nav {");
    expect(dashboardShellCss).toContain("background: linear-gradient(180deg, rgb(18 11 39 / 91%), rgb(15 9 34 / 86%));");
    expect(adminSharedCss).toContain(".skuup-premium-admin-shell .skuup-premium-dashboard-nav {");
  });

  it("lets the showcase texture show through the dashboard content", () => {
    expect(dashboardShellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) > .skuup-premium-dashboard-shell.skuup-dashboard-shared-frame {");
    expect(dashboardShellCss).toContain("background: transparent;");
    expect(adminSharedCss).toContain(".skuup-premium-admin-shell .skuup-premium-dashboard-content {\n  background-color: transparent;");
  });
});
