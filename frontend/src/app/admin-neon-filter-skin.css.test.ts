import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sharedAdminCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const rafflesCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/raffles/page.css"),
  "utf8",
);
const announcementsCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/announcements/page.css"),
  "utf8",
);
const rafflesComponent = readFileSync(
  resolve(process.cwd(), "src/components/admin/RafflesAdminV3.tsx"),
  "utf8",
);
const announcementsComponent = readFileSync(
  resolve(process.cwd(), "src/components/admin/AnnouncementsAdminV3.tsx"),
  "utf8",
);

describe("shared neon skin for Admin status filters", () => {
  it("keeps filter interiors transparent and intensifies glow on hover and selection", () => {
    expect(sharedAdminCss).toContain(".skuup-admin-neon-filter.skuup-admin-neon-filter");
    expect(sharedAdminCss).toContain("background: transparent;");
    expect(sharedAdminCss).toContain("var(--dashboard-button-shadow-hover)");
    expect(sharedAdminCss).toContain(":active:not(:disabled)");
    expect(sharedAdminCss).toContain(":focus-visible");
    expect(rafflesComponent).toContain("skuup-admin-neon-filter skuup-raffle-status-filter");
    expect(announcementsComponent).toContain("skuup-admin-neon-filter skuup-announcement-status-filter");
    expect(announcementsComponent).toContain('aria-pressed={status === filter.value}');
    const activeAnnouncementFilter = announcementsCss.match(
      /\.skuup-premium-admin-shell \.skuup-announcement-status-filter\.is-active\s*\{([^}]*)\}/,
    )?.[1] ?? "";
    expect(activeAnnouncementFilter).toContain("color: white;");
    expect(activeAnnouncementFilter).not.toContain("background:");
    expect(rafflesCss).not.toContain("linear-gradient(120deg, var(--dashboard-accent)");
    expect(announcementsCss).toContain(
      ".skuup-premium-admin-shell .skuup-announcement-status-filter.is-active",
    );
  });
});
