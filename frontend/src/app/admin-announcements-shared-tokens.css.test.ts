import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tokens = readFileSync(resolve(process.cwd(), "src/app/design-tokens.css"), "utf8");
const adminShared = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"), "utf8");
const announcements = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/announcements/page.css"), "utf8");
const announcementsComponent = readFileSync(resolve(process.cwd(), "src/components/admin/AnnouncementsAdminV3.tsx"), "utf8");

describe("Admin announcements consumes shared dashboard tokens", () => {
  it("defines role-neutral compact and prominent KPI sizes", () => {
    expect(tokens).toContain("--dashboard-kpi-icon-size-compact: 3rem;");
    expect(tokens).toContain("--dashboard-kpi-icon-size-wide: 3.25rem;");
    expect(tokens).toContain("--dashboard-kpi-label-size-compact: .78rem;");
    expect(tokens).toContain("--dashboard-kpi-label-size-prominent: 1rem;");
    expect(tokens).toContain("--dashboard-kpi-value-size-compact: 1.5rem;");
    expect(tokens).toContain("--dashboard-kpi-value-size-prominent: 2rem;");
  });

  it("uses the shared KPI tokens at compact Admin breakpoints", () => {
    expect(adminShared).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-compact) minmax(0, 1fr);");
    expect(adminShared).toContain("gap: var(--dashboard-kpi-copy-gap-compact);");
    expect(adminShared).toContain(".skuup-announcement-kpi-icon {");
    expect(adminShared).toContain("height: var(--dashboard-kpi-icon-size-compact);");
    expect(adminShared).toContain("font-size: var(--dashboard-kpi-label-size-compact);");
    expect(adminShared).toContain("font-size: var(--dashboard-kpi-value-size-compact);");
    expect(adminShared).toContain("font-size: var(--dashboard-kpi-value-size-condensed);");
  });

  it("keeps icon backplates off all shared Admin KPI icons and contains each image", () => {
    expect(adminShared).toContain(".skuup-premium-admin-shell :is(.skuup-admin-kpi-icon, .skuup-announcement-kpi-icon, .skuup-raffle-kpi-icon)");
    expect(adminShared).toContain("border: 0;");
    expect(adminShared).toContain("border-radius: 0;");
    expect(adminShared).toContain("background: transparent;");
    expect(adminShared).toContain("object-fit: contain;");
    expect(adminShared).toContain("object-position: center;");
  });

  it("uses shared KPI sizing and table alignment in the wide announcement layout", () => {
    expect(announcements).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-wide) minmax(0, 1fr);");
    expect(announcements).toContain(".skuup-announcement-kpi-icon {");
    expect(announcements).toContain("height: var(--dashboard-kpi-icon-size-wide);");
    expect(announcements).toContain("font-size: var(--dashboard-kpi-label-size-prominent);");
    expect(announcements).toContain("font-size: var(--dashboard-kpi-value-size-prominent);");
    expect(announcements).toContain("justify-content: var(--dashboard-table-action-align);");
    expect(announcements).toContain("text-align: var(--dashboard-table-cell-align);");
  });

  it("preserves the six-filter KPI strip and the twelve-row table viewport", () => {
    expect(announcements).toContain("grid-template-columns: repeat(6, minmax(0, 1fr));");
    expect(announcements).toContain("calc(2.8rem + 12 * 3rem + 1.5rem + 2px)");
    expect(announcements).toContain("max-block-size: 564px;");
    expect(announcements).toContain("overflow: auto;");
    expect(tokens).toContain("--dashboard-table-header-surface: #17122b;");
    expect(tokens).toContain("--dashboard-table-header-ink: var(--dashboard-ink);");
    expect(tokens).toContain("--dashboard-table-divider: var(--dashboard-line);");
    expect(announcements).toContain("background: var(--dashboard-table-header-surface);");
    expect(announcements).toContain("color: var(--dashboard-table-header-ink);");
  });

  it("keeps the announcement editor within its shared modal surface and scrolls the panel above a visible footer", () => {
    expect(announcementsComponent).toContain("selected ? t.editAnnouncement : t.createAnnouncement");
    expect(announcementsComponent).toContain("className=\"skuup-announcement-date-grid\"");
    expect(announcementsComponent).toContain("className=\"skuup-announcement-editor-actions\"");
    expect(announcements).toContain(".skuup-announcement-date-grid {");
    expect(announcements).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(adminShared).toContain(".skuup-premium-admin-shell .skuup-admin-modal {");
    expect(adminShared).toContain("overflow-y: auto;");
    expect(announcements).toContain(".skuup-admin-modal.skuup-announcement-editor {");
    expect(announcements).toContain("max-block-size: min(var(--dashboard-modal-max-block-size), calc(100dvh - 2rem));");
    expect(announcements).toContain("transform: none;");
    expect(announcements).toContain(".skuup-announcement-editor-panel {");
    expect(announcements).toContain(".skuup-announcement-editor-actions {");
    expect(announcements).toContain("position: sticky;");
    expect(announcements).toContain(".skuup-announcement-editor-fields {");
    expect(announcements).toContain("overscroll-behavior: contain;");
    expect(announcements).toContain("background: var(--dashboard-modal-surface);");
    expect(announcements).toContain(".skuup-premium-dashboard-content:has(.skuup-announcement-editor) {");
    expect(announcements).toContain("opacity: 1 !important;");
    expect(announcements).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(announcementsComponent).toContain('className="skuup-admin-input skuup-admin-datetime-native"');
    expect(announcements).toContain(".skuup-premium-admin-shell .skuup-admin-datetime-native {");
    expect(announcements).toContain("color-scheme: dark;");
    expect(adminShared).toContain(".skuup-premium-admin-shell .skuup-admin-input:focus-visible,");
    expect(announcements).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
  });
});
