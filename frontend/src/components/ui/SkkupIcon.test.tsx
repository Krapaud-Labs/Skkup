import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import nextConfig from "../../../next.config";
import { SkkupIcon, type SkkupVisualName } from "./SkkupIcon";

const registeredVisuals: SkkupVisualName[] = [
  "analytics", "draws", "extension", "rules", "audit", "arrow",
  "users", "gift", "shop", "megaphone", "flag", "trophy", "shield",
  "check", "eye", "free", "points", "chevronDown", "timer", "bell", "scratchCard",
  "ticket", "close", "statusPending", "warning", "arrowUpRight", "calendar", "cube", "userGroup", "statusCheck", "play", "clock", "shoppingCart", "storeBag", "magnifier", "lock", "envelope", "userAvatar", "extensionDownload", "inventoryStack", "priceTag", "archiveBox", "checkeredFlag", "userDisabled", "giftVoucher", "discountCoupon", "home", "notificationBell", "userNew",
  "activity", "ban", "cardStack", "checkStatus", "checkIcon", "chevronLeft", "chevronRight", "chevronUp", "cloudUpload", "coinsStack", "edit", "externalLink", "giftBox", "giftVoucherIcon", "idCard", "info", "key", "pause", "plus", "power", "settings", "sliders", "trendingUp", "sparkle", "flame",
  "extensionIllustration", "ticketIllustration",
];
const sharedIconCss = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const ticketSource = "/assets/dashboard/icons/raffle-ticket.png?v=" +
  createHash("sha256")
    .update(readFileSync(resolve(process.cwd(), "public/assets/dashboard/icons/raffle-ticket.png")))
    .digest("hex")
    .slice(0, 8);
const officialTicketSource = ticketSource;
const pointsSource = "/assets/icons/ui/points-128.webp?v=" +
  createHash("sha256")
    .update(readFileSync(resolve(process.cwd(), "public/assets/icons/ui/points-128.webp")))
    .digest("hex")
    .slice(0, 8);

describe("registre des pictogrammes Skkup", () => {
  it("autorise l’optimisation Next sur les dossiers d’images du registre avec les versions de cache", () => {
    const localPatterns = nextConfig.images?.localPatterns ?? [];

    expect(localPatterns.map(({ pathname }) => pathname)).toEqual(
      expect.arrayContaining([
        "/assets/**",
      ]),
    );
    expect(localPatterns.every(({ search }) => search === undefined)).toBe(true);
  });

  it("rend chaque entrée du registre depuis une image locale, sans SVG ni marque superposée", () => {
    for (const name of registeredVisuals) {
      const { container, unmount } = render(<SkkupIcon name={name} />);
      const image = container.querySelector("img.skuup-generated-icon");

      expect(image, name).not.toBeNull();
      expect(container.querySelector("svg"), name).toBeNull();
      const imageUrl = new URL(image?.getAttribute("src") ?? "", "http://localhost");
      const unoptimized = ["bell", "notificationBell", "chevronDown", "points", "calendar", "scratchCard", "cardStack"].includes(name);
      const source = imageUrl.pathname === "/_next/image"
        ? imageUrl.searchParams.get("url") ?? ""
        : `${imageUrl.pathname}${imageUrl.search}`;
      expect(imageUrl.pathname, name).toBe(unoptimized ? source.split("?")[0] : "/_next/image");
      expect(source, name).toMatch(/^\/assets\/.+\.(?:png|webp)(?:\?v=[a-f0-9]{8})?$/);
      expect(image?.getAttribute("aria-hidden"), name).toBe("true");
      expect(image?.getAttribute("alt"), name).toBe("");
      expect(image?.getAttribute("sizes"), name).toBe(
        ["bell", "notificationBell", "chevronDown", "points", "calendar", "scratchCard", "cardStack"].includes(name) ? null : "24px",
      );
      expect(container.querySelector("[data-brand-mark]"), name).toBeNull();
      const relativeAsset = source.replace(/^\/assets\//, "").replace(/\?.*$/, "");
      const assetPath = resolve(process.cwd(), "public/assets", relativeAsset);
      expect(existsSync(assetPath), name).toBe(true);
      const hash = createHash("sha256").update(readFileSync(assetPath)).digest("hex").slice(0, 8);
      expect(source, name).toBe(`${source.split("?")[0]}?v=${hash}`);
      unmount();
    }
  });

  it.each([17, 18, 24, 28, 34, 38, 42])("cadre le PNG cadeau à %ipx sans recadrer son illustration", (size) => {
    const { container } = render(<SkkupIcon name="gift" size={size} />);
    const frame = container.querySelector<HTMLElement>(".skuup-gift-icon-frame");
    const image = container.querySelector<HTMLImageElement>("img.skuup-generated-icon");

    expect(frame?.style.getPropertyValue("--skuup-icon-size")).toBe(`${size}px`);
    expect(image?.getAttribute("width")).toBe(String(size));
    expect(image?.getAttribute("height")).toBe(String(size));
    expect(image?.getAttribute("sizes")).toBe(`${size}px`);
    expect(sharedIconCss).toMatch(/\.skuup-gift-icon-frame \{[^}]*width: var\(--skuup-icon-size, 24px\);[^}]*height: var\(--skuup-icon-size, 24px\);[^}]*overflow: visible;[^}]*\}/);
    expect(sharedIconCss).toMatch(/\.skuup-gift-icon-frame > \.skuup-generated-icon \{[^}]*inset: 0;[^}]*width: 100%;[^}]*height: 100%;[^}]*max-width: 100%;[^}]*object-fit: contain;[^}]*\}/);
  });

  it.each([
    ["draws", ticketSource],
    ["ticket", ticketSource],
    ["points", pointsSource],
    ["ticketIllustration", officialTicketSource],
  ] as const)("rend %s depuis son asset autonome sans calque de marque", (name, source) => {
    const { container } = render(<SkkupIcon name={name} />);

    const imageUrl = new URL(
      container.querySelector("img.skuup-generated-icon")?.getAttribute("src") ?? "",
      "http://localhost",
    );
    const renderedSource = imageUrl.pathname === "/_next/image"
      ? imageUrl.searchParams.get("url")
      : `${imageUrl.pathname}${imageUrl.search}`;
    expect(renderedSource).toBe(source);
    expect(container.querySelector(".skuup-generated-icon-composite")).toBeNull();
    expect(container.querySelector("[data-brand-mark='official-s']")).toBeNull();
  });

  it("sert directement les pictogrammes points, calendrier et carte depuis des WebP légers", async () => {
    for (const [name, relativePath, filename] of [
      ["points", "icons/ui/points-128.webp", "points-128.webp"],
      ["calendar", "dashboard/icons/calendar-128.webp", "calendar-128.webp"],
      ["scratchCard", "dashboard/icons/card-stack-128.webp", "card-stack-128.webp"],
      ["cardStack", "dashboard/icons/card-stack-128.webp", "card-stack-128.webp"],
    ] as const) {
      const path = resolve(process.cwd(), "public/assets", relativePath);
      expect(existsSync(path), filename).toBe(true);
      expect(statSync(path).size, filename).toBeLessThan(16 * 1024);
      const { width, height, format } = await sharp(path).metadata();
      expect({ width, height, format }, filename).toEqual({ width: 128, height: 128, format: "webp" });
      const { container } = render(<SkkupIcon name={name} loading="eager" />);
      const image = container.querySelector<HTMLImageElement>("img.skuup-generated-icon");
      expect(image?.getAttribute("src"), filename).toContain(filename);
      expect(image?.getAttribute("src"), filename).not.toContain("/_next/image");
      expect(image?.getAttribute("loading"), filename).toBe("eager");
    }
  });

  it("supports eager loading for the visible Admin KPI strip", () => {
    const { container } = render(<SkkupIcon name="flag" loading="eager" />);
    const image = container.querySelector("img.skuup-generated-icon");

    expect(image?.getAttribute("loading")).toBe("eager");
    expect(image?.getAttribute("src")).toContain(encodeURIComponent("/assets/dashboard/icons/flag.png?v="));
  });

  it("serves compact account icons directly without the Next image optimizer", () => {
    const accountIcons = [
      ["userAvatar", "account-user-avatar.png"],
      ["envelope", "account-envelope.png"],
      ["calendar", "account-calendar.png"],
      ["edit", "account-edit.png"],
      ["analytics", "account-activity.png"],
    ] as const;

    for (const [name, filename] of accountIcons) {
      const assetPath = resolve(process.cwd(), "public/assets/dashboard/icons/rendered", filename);
      const asset = readFileSync(assetPath);
      const relativePath = `/assets/dashboard/icons/rendered/${filename}`;
      const source = `${relativePath}?v=${createHash("sha256").update(asset).digest("hex").slice(0, 8)}`;
      const { container } = render(<SkkupIcon name={name} srcOverride={source} unoptimized loading="eager" />);
      const image = container.querySelector<HTMLImageElement>("img.skuup-generated-icon");

      expect(existsSync(assetPath), filename).toBe(true);
      expect(asset.readUInt32BE(16), filename).toBe(128);
      expect(asset.readUInt32BE(20), filename).toBe(128);
      expect(statSync(assetPath).size, filename).toBeLessThan(32 * 1024);
      expect(image?.getAttribute("src"), filename).toBe(source);
      expect(image?.getAttribute("loading"), filename).toBe("eager");
      expect(new URL(image?.getAttribute("src") ?? "", "http://localhost").pathname, filename).toBe(relativePath);
    }
  });

  it("conserve la source et le dérivé points et retire les anciens PNG remplacés", () => {
    const legacyIconDir = resolve(process.cwd(), "public/assets/icons/ui");
    expect(readdirSync(legacyIconDir).sort()).toEqual(["points-128.webp", "points.png"]);
    for (const filename of [
      "analytics.png", "arrow-up-right.png", "arrow.png", "audit.png",
      "bell.png", "check.png", "chevronDown.png", "close.png",
      "draws-v2.png", "extension.png", "eye.png", "favorite-heart.png",
      "favorite-heart-active.png", "flag.png", "flame.png", "free.png",
      "gift.png", "megaphone.png", "rules.png", "scratchCard.png",
      "shield.png", "shop.png", "sparkle.png", "status-pending.png",
      "streams.png", "ticket.png", "timer.png", "trophy.png", "users.png",
      "warning.png", "globe.png", "price-tag.png", "ticket-kpi.png",
      "skkup-icon-extension-dashboard.png",
    ]) {
      expect(existsSync(resolve(process.cwd(), "public/assets/icons/ui", filename)), filename).toBe(false);
    }
    for (const filename of ["globe.png", "shield.png", "price-tag.png", "ticket-kpi.png", "skkup-icon-extension-dashboard.png"]) {
      expect(existsSync(resolve(process.cwd(), "public/assets/dashboard/icons", filename)), filename).toBe(false);
    }
    expect(existsSync(resolve(process.cwd(), "public/assets/dashboard/illustrations/skkup-icon-extension-dashboard.png"))).toBe(false);
    for (const filename of ["skkup-icon-daily-visit.png", "skkup-icon-scratch-card.png", "skkup-icon-ticket-s.png", "skkup-icon-points.png", "skkup-icon-streak.png"]) {
      expect(
        existsSync(resolve(process.cwd(), "public/assets/dashboard/illustrations", filename)),
        filename,
      ).toBe(false);
    }
  });
});
