import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dashboardCss = readFileSync(
  resolve(process.cwd(), "src/app/dashboard-shell.css"),
  "utf8",
);
const modalCloseSelector = ".skuup-dashboard-host.skuup-dashboard-host :is(.skuup-admin-modal-close.skuup-admin-modal-close, .skuup-viewer-dialog-close.skuup-viewer-dialog-close, .skuup-scratch-modal-close.skuup-scratch-modal-close, .skuup-shop-dialog-close.skuup-shop-dialog-close, .skuup-viewer-announcement-close.skuup-viewer-announcement-close, .skuup-extension-devices-close.skuup-extension-devices-close, .skuup-lots-drawer-close.skuup-lots-drawer-close)";

function declarations(selector: string) {
  const index = dashboardCss.indexOf(selector);
  const match = index < 0 ? null : dashboardCss.slice(index).match(/^[^{]*\{([\s\S]*?)\}/);
  expect(match, `Missing selector: ${selector}`).toBeDefined();
  return match?.[1] ?? "";
}

describe("dashboard button style", () => {
  it("keeps dashboard actions transparent with distinct neon intensities", () => {
    const root = ".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-button.skuup-button";
    const primarySelector = `${root}.skuup-button-primary`;
    const secondarySelector = `${root}.skuup-button-outline`;
    const primary = declarations(primarySelector);
    const secondary = declarations(secondarySelector);
    expect(primary).toContain("background: transparent;");
    expect(primary).toContain("background-color: transparent;");
    expect(primary).toContain("background-image: none;");
    expect(primary).toContain("box-shadow:");
    expect(secondary).toContain("background: transparent;");
    expect(secondary).toContain("background-color: transparent;");
    expect(secondary).toContain("background-image: none;");
    expect(secondary).toContain("border: 1px solid");
    expect(secondary).toContain("box-shadow:");

    const host = document.createElement("div");
    host.className = "skuup-dashboard-host skuup-secondary-shop skuup-premium-admin-shell";
    host.innerHTML = `
      <div class="skuup-shop-detail-content">
        <button class="skuup-button skuup-button-primary">Primary</button>
        <button class="skuup-button skuup-button-outline">Secondary</button>
      </div>
      <div class="skuup-viewer-error"><button>Retry</button></div>
      <button class="skuup-dashboard-toast-dismiss">Dismiss toast</button>`;
    const modalClose = document.createElement("button");
    modalClose.className = "skuup-admin-modal-close";
    host.append(modalClose);
    const portal = document.createElement("section");
    portal.className = "skuup-viewer-dialog";
    portal.innerHTML = `
      <button class="skuup-button skuup-button-primary">Portal action</button>
      <button class="skuup-viewer-dialog-close">Close</button>`;
    const portalActionSelector = ".skuup-viewer-dialog .skuup-button.skuup-button.skuup-button-primary";
    const portalCloseSelector = ".skuup-viewer-dialog .skuup-viewer-dialog-close.skuup-viewer-dialog-close";
    const announcementPortal = document.createElement("section");
    announcementPortal.className = "skuup-viewer-announcement-dialog";
    announcementPortal.innerHTML = `
      <button class="skuup-button skuup-button-primary">Announcement action</button>
      <button class="skuup-viewer-announcement-close">Close announcement</button>`;
    const announcementActionSelector = ".skuup-viewer-announcement-dialog .skuup-button.skuup-button.skuup-button-primary";
    const announcementCloseSelector = ".skuup-viewer-announcement-dialog .skuup-viewer-announcement-close.skuup-viewer-announcement-close";
    const inlineRecoverySelector = ".skuup-dashboard-host.skuup-dashboard-host .skuup-viewer-error > button";
    const toastDismissSelector = ".skuup-dashboard-host.skuup-dashboard-host .skuup-dashboard-toast-dismiss";
    const style = document.createElement("style");
    style.textContent = [
      ".skuup-secondary-shop .skuup-shop-detail-content > .skuup-button { background-image: linear-gradient(red, blue); background-color: red; }",
      ".skuup-premium-admin-shell .skuup-admin-modal-close { background-image: linear-gradient(red, blue); background-color: red; }",
      ".skuup-viewer-dialog .skuup-button { background-image: linear-gradient(red, blue); background-color: red; }",
      ".skuup-viewer-dialog .skuup-viewer-dialog-close { background-image: linear-gradient(red, blue); background-color: red; }",
      ".skuup-viewer-announcement-dialog .skuup-button { background-image: linear-gradient(red, blue); background-color: red; }",
      ".skuup-viewer-announcement-dialog .skuup-viewer-announcement-close { background-image: linear-gradient(red, blue); background-color: red; }",
      `${primarySelector} { ${primary} }`,
      `${secondarySelector} { ${secondary} }`,
      `${modalCloseSelector} { ${declarations(modalCloseSelector)} }`,
      `${portalActionSelector} { ${declarations(portalActionSelector)} }`,
      `${portalCloseSelector} { ${declarations(portalCloseSelector)} }`,
      `${announcementActionSelector} { ${declarations(announcementActionSelector)} }`,
      `${announcementCloseSelector} { ${declarations(announcementCloseSelector)} }`,
      `${inlineRecoverySelector} { ${declarations(inlineRecoverySelector)} }`,
      `${toastDismissSelector} { ${declarations(toastDismissSelector)} }`,
    ].join("\n");
    document.head.append(style);
    document.body.append(host, portal, announcementPortal);
    try {
      for (const button of [...host.querySelectorAll("button"), ...portal.querySelectorAll("button"), ...announcementPortal.querySelectorAll("button")]) {
        expect(getComputedStyle(button).backgroundImage, button.className).toBe("none");
      }
    } finally {
      host.remove();
      portal.remove();
      announcementPortal.remove();
      style.remove();
    }
  });

  it("intensifies hover and gives pressed, disabled, focus and reduced-motion states", () => {
    const root = ".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-button.skuup-button";
    const hover = declarations(`${root}:hover:not(:disabled)`);
    const pressed = declarations(`${root}:active:not(:disabled)`);
    const disabled = declarations(`${root}:disabled`);
    expect(hover).toContain("background-color: transparent;");
    expect(hover).toContain("background-image: none;");
    expect(pressed).toContain("background-color: transparent;");
    expect(pressed).toContain("background-image: none;");
    expect(disabled).toContain("background-color: transparent;");
    expect(disabled).toContain("background-image: none;");
    const modalBase = declarations(modalCloseSelector);
    const modalHover = declarations(`${modalCloseSelector}:hover:not(:disabled)`);
    const modalPressed = declarations(`${modalCloseSelector}:active:not(:disabled)`);
    const modalDisabled = declarations(`${modalCloseSelector}:disabled`);
    for (const rule of [modalBase, modalHover, modalPressed, modalDisabled]) {
      expect(rule).toContain("background-color: transparent;");
      expect(rule).toContain("background-image: none;");
    }
    for (const className of ["skuup-admin-modal-close", "skuup-scratch-modal-close", "skuup-shop-dialog-close", "skuup-extension-devices-close", "skuup-lots-drawer-close"])
      expect(modalCloseSelector).toContain(className);
    expect(dashboardCss).toContain(".skuup-viewer-dialog .skuup-viewer-dialog-close.skuup-viewer-dialog-close");
    expect(dashboardCss).toContain(".skuup-viewer-announcement-dialog .skuup-viewer-announcement-close.skuup-viewer-announcement-close");
    for (const selector of [
      ".skuup-dashboard-host.skuup-dashboard-host .skuup-viewer-error > button",
      ".skuup-dashboard-host.skuup-dashboard-host .skuup-dashboard-toast-dismiss",
    ]) {
      const rule = declarations(selector);
      expect(rule).toContain("background-color: transparent;");
      expect(rule).toContain("background-image: none;");
    }
    expect(dashboardCss).toContain(".skuup-dashboard-host.skuup-dashboard-host .skuup-extension-devices-toggle.skuup-extension-devices-toggle[aria-expanded=\"true\"]");
    const deviceToggle = declarations(".skuup-dashboard-host.skuup-dashboard-host .skuup-extension-devices-toggle.skuup-extension-devices-toggle");
    expect(deviceToggle).toContain("background-color: transparent;");
    expect(deviceToggle).toContain("background-image: none;");
    const dashboardActionsRules = dashboardCss.slice(
      dashboardCss.indexOf(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-button"),
      dashboardCss.indexOf(".skuup-viewer-dialog-backdrop"),
    );
    for (const exception of [".skuup-account-trigger", ".skuup-viewer-notification-popover", ".skuup-notification-close", ".skuup-viewer-notification-item", ".skuup-announcement-tabs", ".skuup-moderation-tabs", ".skuup-raffle-list-item"])
      expect(dashboardActionsRules).not.toContain(exception);
    expect(dashboardCss).toContain(`${root}:focus-visible`);
    expect(dashboardCss).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
