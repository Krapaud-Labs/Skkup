import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const compteCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/compte/page.css"),
  "utf8",
);
const sharedCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const tokensCss = readFileSync(resolve(process.cwd(), "src/app/design-tokens.css"), "utf8");

describe("Viewer Compte profile separator", () => {
  it("confines the avatar divider to the avatar height beside the profile text", () => {
    expect(compteCss).toContain(
      ".skuup-secondary-account .skuup-account-avatar::after {\n  position: absolute;\n  inset-block: 0;\n  inset-inline-end: -.5rem;\n  inline-size: 1px;",
    );
    expect(compteCss).not.toContain(".skuup-account-avatar::after { inset-inline-end: -1.9rem; }");
    expect(compteCss).not.toContain("block-size: 100%;\n  background: var(--account-line);");
    expect(sharedCss).toContain("gap: var(--dashboard-panel-content-gap);");
    expect(tokensCss).toContain("--dashboard-content-gap: 1rem;");
    expect(tokensCss).toContain("--dashboard-panel-content-gap: var(--dashboard-content-gap);");
  });
});

describe("Viewer Compte desktop layout", () => {
  it("stretches account panels into the available page height while preserving proportions", () => {
    const layoutStart = compteCss.indexOf(".skuup-secondary-account .skuup-account-layout {");
    const layoutEnd = compteCss.indexOf("\n}", layoutStart);
    const desktopLayout = compteCss.slice(layoutStart, layoutEnd);
    expect(desktopLayout).toContain(
      "grid-template-rows: minmax(11rem, 11fr) minmax(17.8rem, 17.8fr) minmax(21rem, 21fr);",
    );
    expect(desktopLayout).toContain("flex: 1 1 0;");
    expect(desktopLayout).toContain("align-content: stretch;");
    expect(desktopLayout).not.toContain("flex: 0 0 auto;");
  });
});

it("donne aux panneaux Compte des rangées mobiles réelles et conserve leur scroll interne", () => {
  expect(compteCss).toContain("grid-template-rows: repeat(4, minmax(12rem, auto));");
  expect(compteCss).toContain("min-block-size: max-content;");
  expect(compteCss).toContain("grid-template-rows: repeat(3, minmax(2.5rem, auto));");
  expect(compteCss).toContain(".skuup-account-facts {\n    grid-template-rows: repeat(3, minmax(2.5rem, auto));\n    overflow: auto;");
});

it("donne toute la largeur au formulaire de mot de passe sur tablette et garde son scroll", () => {
  const tabletRules = compteCss.slice(compteCss.indexOf("@media (max-width: 900px) {"));
  expect(tabletRules).toContain(".skuup-secondary-account .skuup-account-password {\n    grid-template-columns: minmax(0, 1fr);");
  expect(tabletRules).toContain(".skuup-secondary-account .skuup-account-password-icon { display: none; }");
  expect(tabletRules).toContain(".skuup-secondary-account .skuup-account-password-form {\n    min-inline-size: 0;\n    min-block-size: 0;\n    overflow: auto;");
});

it("dimensionne l’avatar mobile selon sa piste pour éviter le chevauchement avec le profil", () => {
  expect(compteCss).toContain("grid-template-columns: 3.5rem minmax(0, 1fr);");
  expect(compteCss).toContain(".skuup-account-profile-hero > .skuup-account-avatar {\n      inline-size: 3.5rem;\n      block-size: 3.5rem;");
});

it("compacte la hiérarchie du profil à 320 px pour afficher le pseudo dans sa carte", () => {
  expect(compteCss).toContain(".skuup-account-profile-hero h2 {\n      margin-block: 0 .1rem;\n      font-size: 1.25rem;");
  expect(compteCss).toContain(".skuup-account-profile-hero p {\n      font-size: .75rem;\n      line-height: 1.15;");
  expect(compteCss).toContain(".skuup-account-profile-hero strong {\n      font-size: 1rem;\n      line-height: 1.1;");
});

it("borne Compte au viewport mobile et conserve les scrolls dans les panneaux", () => {
  const viewportRules = compteCss.slice(compteCss.indexOf("/* Keep profile sections inside the compact viewport"));
  expect(viewportRules).toContain("grid-template-rows: auto minmax(0, 1fr);");
  expect(viewportRules).toContain("overflow: hidden !important;");
  expect(viewportRules).toContain("grid-template-rows: minmax(7.5rem, 1.15fr) repeat(2, minmax(6rem, 1fr)) minmax(7rem, 1.3fr);");
  expect(viewportRules).toContain(".skuup-account-profile-hero, .skuup-account-details, .skuup-account-activity-extension, .skuup-account-password)");
  expect(viewportRules).toContain(".skuup-account-layout > .skuup-account-detail-grid > :is(.skuup-account-details, .skuup-account-activity-extension)");
  expect(viewportRules).toContain("overflow: auto;");
  expect(viewportRules).toContain(".skuup-secondary-account .skuup-viewer-section > p { display: none; }");
  expect(viewportRules).toContain(".skuup-secondary-account .skuup-account-password-heading > p { display: none; }");
});
