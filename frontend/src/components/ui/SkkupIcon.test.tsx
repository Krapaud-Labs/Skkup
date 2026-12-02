import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { SkkupIcon, type SkkupVisualName } from "./SkkupIcon";

const pngIcons: SkkupVisualName[] = [
  "analytics", "streams", "draws", "extension", "rules", "audit", "arrow",
  "users", "gift", "shop", "megaphone", "flag", "trophy", "shield",
  "check", "eye", "free", "points", "chevronDown", "timer", "bell", "scratchCard",
  "ticket", "close", "statusPending", "warning", "arrowUpRight", "calendar", "cube", "userGroup", "statusCheck", "play", "clock", "shoppingCart", "storeBag", "magnifier", "lock", "envelope", "userAvatar", "extensionDownload", "inventoryStack", "priceTag", "archiveBox", "checkeredFlag", "userDisabled", "giftVoucher", "discountCoupon", "home", "notificationBell", "userNew",
  "activity", "ban", "cardStack", "checkStatus", "checkIcon", "chevronLeft", "chevronRight", "chevronUp", "cloudUpload", "coinsStack", "edit", "externalLink", "giftBox", "giftVoucherIcon", "idCard", "info", "key", "pause", "plus", "power", "settings", "sliders", "trendingUp",
  "extensionIllustration", "ticketIllustration",
];
const sharedIconCss = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const ticketSource = "/assets/dashboard/icons/raffle-ticket.png?v=" +
  createHash("sha256")
    .update(readFileSync(resolve(process.cwd(), "public/assets/dashboard/icons/raffle-ticket.png")))
    .digest("hex")
    .slice(0, 8);
const pointsSource = "/assets/icons/ui/points.png?v=" +
  createHash("sha256")
    .update(readFileSync(resolve(process.cwd(), "public/assets/icons/ui/points.png")))
    .digest("hex")
    .slice(0, 8);

describe("registre PNG des pictogrammes Skkup", () => {
  it("rend chaque entrée du registre depuis un PNG local, sans SVG ni marque superposée", () => {
    for (const name of pngIcons) {
      const { container, unmount } = render(<SkkupIcon name={name} />);
      const image = container.querySelector("img.skuup-generated-icon");

      expect(image, name).not.toBeNull();
      expect(container.querySelector("svg"), name).toBeNull();
      const optimizedImageUrl = new URL(
        image?.getAttribute("src") ?? "",
        "http://localhost",
      );
      expect(optimizedImageUrl.pathname, name).toBe("/_next/image");
      expect(optimizedImageUrl.searchParams.get("url"), name).toMatch(
        /^\/assets\/.+\.png(?:\?v=.*)?$/,
      );
      expect(image?.getAttribute("aria-hidden"), name).toBe("true");
      expect(image?.getAttribute("alt"), name).toBe("");
      expect(container.querySelector("[data-brand-mark]"), name).toBeNull();
      const source = optimizedImageUrl.searchParams.get("url") ?? "";
      const relativeAsset = source.replace(/^\/assets\//, "").replace(/\?.*$/, "");
      const assetPath = resolve(process.cwd(), "public/assets", relativeAsset);
      expect(existsSync(assetPath), name).toBe(true);
      const hash = createHash("sha256").update(readFileSync(assetPath)).digest("hex").slice(0, 8);
      expect(source, name).toBe(`${source.split("?")[0]}?v=${hash}`);
      unmount();
    }
  });

  it.each([17, 18, 24, 28, 34, 38, 42])("cadre le PNG cadeau à %ipx malgré ses marges transparentes", (size) => {
    const { container } = render(<SkkupIcon name="gift" size={size} />);
    const frame = container.querySelector<HTMLElement>(".skuup-gift-icon-frame");
    const image = container.querySelector<HTMLImageElement>("img.skuup-generated-icon");

    expect(frame?.style.width).toBe(`${size}px`);
    expect(frame?.style.height).toBe(`${size}px`);
    expect(image?.getAttribute("width")).toBe(String(Math.round(size * 1.66)));
    expect(image?.getAttribute("height")).toBe(String(Math.round(size * 1.66)));
    expect(sharedIconCss).toContain(".skuup-gift-icon-frame { position: relative; display: inline-block; flex: 0 0 auto; overflow: hidden; vertical-align: middle; }");
    expect(sharedIconCss).toContain(".skuup-gift-icon-frame > .skuup-generated-icon { position: absolute; top: 50%; left: 50%; width: 166%; height: 166%; max-width: none; transform: translate(-50%, -50%); }");
  });

  it.each([
    ["draws", ticketSource],
    ["ticket", ticketSource],
    ["points", pointsSource],
    ["ticketIllustration", ticketSource],
  ] as const)("rend %s comme un PNG autonome sans calque de marque", (name, source) => {
    const { container } = render(<SkkupIcon name={name} />);

    const imageUrl = new URL(
      container.querySelector("img.skuup-generated-icon")?.getAttribute("src") ?? "",
      "http://localhost",
    );
    expect(imageUrl.pathname).toBe("/_next/image");
    expect(imageUrl.searchParams.get("url")).toBe(source);
    expect(container.querySelector(".skuup-generated-icon-composite")).toBeNull();
    expect(container.querySelector("[data-brand-mark='official-s']")).toBeNull();
  });

  it("supports eager loading for the visible Admin KPI strip", () => {
    const { container } = render(<SkkupIcon name="flag" loading="eager" />);
    const image = container.querySelector("img.skuup-generated-icon");

    expect(image?.getAttribute("loading")).toBe("eager");
    expect(image?.getAttribute("src")).toContain(encodeURIComponent("/assets/dashboard/icons/flag.png?v="));
  });

  it("ne conserve que la pièce dans l'ancien dossier et retire les PNG remplacés", () => {
    const legacyIconDir = resolve(process.cwd(), "public/assets/icons/ui");
    expect(readdirSync(legacyIconDir).sort()).toEqual(["points.png"]);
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
