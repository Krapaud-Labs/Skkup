import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const compteCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/compte/page.css"),
  "utf8",
);
const compteComponent = readFileSync(
  resolve(process.cwd(), "src/components/dashboard/CompteViewer.tsx"),
  "utf8",
);

describe("refonte Viewer Mon compte", () => {
  it("place les informations à gauche des statistiques de durée de vie sur desktop", () => {
    expect(compteCss).toContain("grid-template-columns: minmax(0, 1.12fr) minmax(19rem, .88fr);");
    expect(compteCss).toContain("grid-template-rows: repeat(7, minmax(3.25rem, 1fr));");
    expect(compteCss).toContain(".skuup-account-statistics { display: flex; flex-direction: column;");
  });

  it("confine le défilement au contenu du dashboard sous les largeurs desktop", () => {
    expect(compteCss).toContain("block-size: 100dvh; min-block-size: 0; overflow: hidden;");
    expect(compteCss).toContain(".skuup-secondary-account .skuup-account-layout { grid-template-columns: minmax(0, 1fr);");
    expect(compteCss).toContain("overflow: auto;");
  });

  it("empile les cartes du profil en hauteur de contenu sur tablette et mobile", () => {
    expect(compteCss).toContain(".skuup-secondary-account .skuup-account-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: max-content max-content;");
    expect(compteCss).toContain(".skuup-secondary-account .skuup-account-primary-column { grid-template-rows: max-content max-content; align-content: start; min-block-size: max-content; overflow: visible;");
    expect(compteCss).toContain(".skuup-secondary-account .skuup-account-layout { grid-template-rows: max-content max-content; align-content: start; }");
  });

  it("présente un dialogue utilisable à faible hauteur et largeur", () => {
    expect(compteCss).toContain(".skuup-viewer-dialog.skuup-account-edit-dialog");
    expect(compteCss).toContain("max-block-size: calc(100dvh - 1rem);");
    expect(compteCss).toContain(".skuup-account-email-form input:focus-visible");
  });

  it("respecte la préférence de réduction d’animations", () => {
    expect(compteCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(compteCss).toContain("animation: none;");
  });

  it("réutilise les panneaux et tokens partagés Viewer/Admin", () => {
    expect(compteComponent.match(/className="skuup-dashboard-panel skuup-account-/g)).toHaveLength(3);
    expect(compteCss).toContain("--account-ink: var(--dashboard-ink);");
    expect(compteCss).toContain("--account-muted: var(--dashboard-muted);");
    expect(compteCss).toContain("--account-border: var(--dashboard-border-raised);");
    expect(compteCss).toContain("--account-inset: var(--dashboard-surface-raised);");
    expect(compteCss).not.toContain("max-inline-size: 22rem;");
  });
});
