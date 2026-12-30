import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminPageHeader } from "./AdminPageHeader";

const adminCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"), "utf8");

describe("AdminPageHeader", () => {
  it("reprend le titre des références Admin tout en conservant description, pictogramme accessible et aside", () => {
    const { container } = render(
      <AdminPageHeader
        kicker="Gestion des tirages"
        title="Tirages"
        icon="draws"
        description="Consultez les tirages programmés."
        aside={<button type="button">Créer un tirage</button>}
      />,
    );

    const header = container.querySelector(
      "header.skuup-dashboard-page-header.skuup-admin-page-heading",
    );
    const title = screen.getByRole("heading", { level: 1, name: "Tirages" });

    expect(header).not.toBeNull();
    expect(title.parentElement).toBe(header);
    expect(title.className).toContain("skuup-dashboard-page-title");
    expect(header?.querySelector(".skuup-kicker")?.textContent).toBe("Gestion des tirages");
    expect(header?.querySelector(".skuup-admin-page-heading-description")?.textContent).toBe(
      "Consultez les tirages programmés.",
    );
    expect(screen.getByRole("button", { name: "Créer un tirage" })).toBeTruthy();
  });

  it("garde titre et contenus sémantiques dans l'en-tête sans aside", () => {
    const { container } = render(
      <AdminPageHeader kicker="Gestion des tirages" title="Tirages" icon="draws" />,
    );

    const header = container.querySelector(".skuup-admin-page-heading");
    const title = screen.getByRole("heading", { level: 1, name: "Tirages" });
    const firstColumnSelector =
      ".skuup-premium-admin-shell .skuup-admin-page-heading > :is(.skuup-kicker, .skuup-dashboard-page-title)";
    const firstColumnSelectorIndex = adminCss.indexOf(firstColumnSelector);
    const firstColumnRuleStart = adminCss.indexOf("{", firstColumnSelectorIndex);
    const firstColumnRuleEnd = adminCss.indexOf("}", firstColumnRuleStart);

    expect(header?.children).toHaveLength(2);
    expect(title.parentElement).toBe(header);
    expect(firstColumnSelectorIndex).toBeGreaterThanOrEqual(0);
    expect(adminCss.slice(firstColumnRuleStart + 1, firstColumnRuleEnd)).toContain(
      "grid-column: 1;",
    );
  });

  it("permet un titre de page sans icône", () => {
    const { container } = render(
      <AdminPageHeader kicker="Vitrine publique" title="Partenaires" />,
    );

    const title = screen.getByRole("heading", { level: 1, name: "Partenaires" });
    expect(title.parentElement).toBe(container.querySelector("header"));
    expect(title.querySelector("svg")).toBeNull();
  });

  it("garde l'en-tête secondaire Admin ouvert sur la toile du dashboard", () => {
    const headerSelector =
      ".skuup-premium-admin-shell .skuup-admin-page-heading.skuup-dashboard-page-header";
    const selectorIndex = adminCss.indexOf(
      headerSelector,
    );
    const ruleStart = adminCss.indexOf("{", selectorIndex);
    const ruleEnd = adminCss.indexOf("}", ruleStart);
    const declarations = adminCss.slice(ruleStart + 1, ruleEnd);

    expect(selectorIndex).toBeGreaterThanOrEqual(0);
    expect(declarations).toContain("border: 0;");
    expect(declarations).toContain("background: transparent;");
  });
});
