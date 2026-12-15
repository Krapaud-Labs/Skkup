import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const sharedCss = readFileSync(resolve(process.cwd(), "src/app/account-menu.css"), "utf8");
const dashboardCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const tokensCss = readFileSync(resolve(process.cwd(), "src/app/design-tokens.css"), "utf8");
const storefrontCss = readFileSync(resolve(process.cwd(), "src/app/storefront.css"), "utf8");
const authCss = readFileSync(resolve(process.cwd(), "src/app/auth/auth-pages.css"), "utf8");
const adminSharedCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"), "utf8");
const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
const publicHeader = readFileSync(resolve(process.cwd(), "src/components/navigation/EnteteVitrine.tsx"), "utf8");
const dashboardHeader = readFileSync(resolve(process.cwd(), "src/components/dashboard/TopbarDashboard.tsx"), "utf8");
const homePage = readFileSync(resolve(process.cwd(), "src/app/page.tsx"), "utf8");
const signInPage = readFileSync(resolve(process.cwd(), "src/app/connexion/page.tsx"), "utf8");
const signUpPage = readFileSync(resolve(process.cwd(), "src/app/inscription/page.tsx"), "utf8");

function feuilleCssRecursives(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return feuilleCssRecursives(path);
    return entry.isFile() && entry.name.endsWith(".css") ? [readFileSync(path, "utf8")] : [];
  });
}

const dashboardRouteCss = [
  ...feuilleCssRecursives(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)")),
  ...feuilleCssRecursives(resolve(process.cwd(), "src/app/(dashboard)/admin")),
];

describe("shared account menu visual baseline", () => {
  test("loads the shared account menu and uses dashboard button tokens for the account trigger", () => {
    expect(layout).toContain('import "./account-menu.css";');
    for (const selector of [".skuup-account-trigger", ".skuup-account-label", ".skuup-account-menu", ".skuup-account-menu-divider"]) {
      expect(sharedCss.match(new RegExp(`(?:^|\\n)${selector.replaceAll(".", "\\.")}\\s*\\{`, "g")) ?? []).toHaveLength(1);
      expect(storefrontCss).not.toContain(selector);
    }
    expect(dashboardCss).not.toContain(".skuup-account-trigger {");
    expect(dashboardCss).not.toContain(".skuup-account-trigger:hover {");
    for (const token of ["--dashboard-button-min-height", "--dashboard-button-padding", "--dashboard-button-font-size", "--dashboard-button-line-height", "--dashboard-button-font-weight", "--dashboard-button-control-border", "--dashboard-button-control-shadow", "--dashboard-button-control-border-hover", "--dashboard-button-control-shadow-hover", "--dashboard-button-control-shadow-active"]) {
      expect(sharedCss).toContain(`var(${token})`);
      expect(tokensCss).toContain(`${token}:`);
    }
    expect(dashboardCss).toContain("border: 1px solid var(--dashboard-button-control-border);");
    expect(dashboardCss).toContain("box-shadow: var(--dashboard-button-control-shadow);");
    expect(dashboardCss).not.toContain(".skuup-account-menu {");
    expect(dashboardCss).not.toContain(".skuup-account-menu-divider {");
  });

  test("uses the same shared menu component from storefront, Viewer and Admin headers", () => {
    expect(publicHeader).toContain("<MenuCompteDashboard profil={profil} pseudoSize={accountPseudoSize} onLogout={() => setProfil(null)} />");
    expect(dashboardHeader).toContain("<MenuCompteDashboard profil={profil} />");
    expect(publicHeader).toContain('from "@/components/dashboard/MenuCompteDashboard"');
    expect(dashboardHeader).toContain('from "@/components/dashboard/MenuCompteDashboard"');
  });

  test("routes the storefront, sign-in and sign-up pages through the same public header", () => {
    for (const page of [homePage, signInPage, signUpPage]) {
      expect(page).toContain("<EnteteVitrine");
    }
    expect(publicHeader).toContain("<MenuCompteDashboard profil={profil} pseudoSize={accountPseudoSize} onLogout={() => setProfil(null)} />");
    expect(signInPage).toContain('accountPseudoSize="auth"');
    expect(signUpPage).toContain('accountPseudoSize="auth"');
    expect(homePage).not.toContain('accountPseudoSize="auth"');
  });

  test("keeps account styles out of route-level and Admin CSS overrides", () => {
    const scopedVariants = /[^{}]*\.skuup-account-(?:trigger|label|menu)(?:[-\w]*)?[^{}]*\{/g;
    for (const stylesheet of [storefrontCss, authCss, adminSharedCss, ...dashboardRouteCss]) {
      expect(stylesheet.match(scopedVariants)).toBeNull();
    }
    expect(sharedCss).toContain("border: 1px solid var(--dashboard-button-control-border)");
    expect(sharedCss).toContain(".skuup-account-trigger:focus-visible { outline: var(--dashboard-focus-outline);");
    expect(sharedCss).toContain("background: transparent");
    expect(sharedCss).toContain("width: min(19rem, calc(100vw - 1.5rem))");
    expect(sharedCss).toContain(".skuup-account-trigger--auth .skuup-account-label { font-size: clamp(1.1rem, 1.5vw, 1.25rem); }");
    expect(sharedCss).toContain("box-shadow: var(--dashboard-shadow-panel)");
  });
});
