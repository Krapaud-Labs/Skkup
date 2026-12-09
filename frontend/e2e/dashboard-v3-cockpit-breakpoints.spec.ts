import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const globalsCss = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
const cockpitCss = readFileSync(resolve(process.cwd(), 'src/app/(dashboard)/admin/(admin)/(home)/page.css'), 'utf8');
const adminSharedCss = readFileSync(resolve(process.cwd(), 'src/app/(dashboard)/admin/admin-shared.css'), 'utf8');
const designTokensCss = readFileSync(resolve(process.cwd(), 'src/app/design-tokens.css'), 'utf8');

test('admin overview keeps KPI and operations grids responsive by viewport width', async ({ page }) => {
  await page.setContent(`
    <html>
      <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
      <body><div class="skuup-dashboard-host"><div class="skuup-premium-admin-shell"><div class="skuup-admin-main-cockpit">
          <div class="skuup-admin-kpi-grid" aria-label="KPI cockpit">
            ${['Tirages ouverts', 'Lots disponibles', 'Annonces publiées', 'Signalements'].map((label) => `
              <a class="skuup-admin-kpi" href="#">
                <span class="skuup-admin-kpi-label">
                  <span class="skuup-admin-kpi-icon" aria-hidden="true"><img class="skuup-generated-icon" alt="" /></span>
                  <span class="skuup-admin-kpi-copy"><span class="skuup-admin-kpi-title">${label}</span><strong>12</strong></span>
                </span>
              </a>
            `).join('')}
          </div>
        <section class="skuup-admin-dashboard-grid" aria-label="Opérations">
          <div>Opérations</div><div>Activité</div>
        </section>
      </div></div></div></body>
    </html>
  `);
  await page.addStyleTag({ content: designTokensCss });
  await page.addStyleTag({ content: adminSharedCss });
  await page.addStyleTag({ content: cockpitCss });
  // Keep the assertion independent from stylesheet injection order. In the
  // app, globals.css and the route stylesheet are bundled separately.
  await page.addStyleTag({ content: globalsCss.replace(/@import[^;]+;/g, '') });

  for (const expected of [
    { width: 1280, kpiColumns: 4, operationsColumns: 2 },
    { width: 1100, kpiColumns: 2, operationsColumns: 2 },
    { width: 900, kpiColumns: 2, operationsColumns: 1 },
    { width: 850, kpiColumns: 1, operationsColumns: 1 },
    { width: 390, kpiColumns: 1, operationsColumns: 1 },
    { width: 320, kpiColumns: 1, operationsColumns: 1 },
  ]) {
    await page.setViewportSize({ width: expected.width, height: 900 });
    const layout = await page.evaluate(() => {
      const countColumns = (selector: string) => {
        const value = getComputedStyle(document.querySelector(selector)!).gridTemplateColumns;
        return value.split(/\s+/).filter(Boolean).length;
      };
      return {
        viewport: window.innerWidth,
        kpis: countColumns('.skuup-admin-kpi-grid'),
        operations: countColumns('.skuup-admin-dashboard-grid'),
        sharedIconSize: (() => {
          const shell = document.querySelector('.skuup-dashboard-host')!;
          const styles = getComputedStyle(shell);
          const tokenName = window.innerWidth > 900
            ? '--dashboard-kpi-icon-size-wide'
            : '--dashboard-kpi-icon-size';
          const token = styles.getPropertyValue(tokenName).trim()
            || getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
          return Number.parseFloat(token) * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        })(),
        illustration: (() => {
          const icon = document.querySelector('.skuup-admin-kpi-icon')!;
          const image = icon.querySelector('img.skuup-generated-icon')!;
          const copy = document.querySelector('.skuup-admin-kpi-copy')!;
          const card = icon.closest('.skuup-admin-kpi')!;
          const iconRect = icon.getBoundingClientRect();
          const copyRect = copy.getBoundingClientRect();
          const cardRect = card.getBoundingClientRect();
          return {
            iconWidth: iconRect.width,
            imageWidth: image.getBoundingClientRect().width,
            imageHeight: image.getBoundingClientRect().height,
            imageCount: icon.querySelectorAll('img.skuup-generated-icon').length,
            compositeCount: icon.querySelectorAll('.skuup-generated-icon-composite').length,
            iconRight: iconRect.right,
            copyLeft: copyRect.left,
            copyRight: copyRect.right,
            copyTop: copyRect.top,
            copyBottom: copyRect.bottom,
            iconTop: iconRect.top,
            iconBottom: iconRect.bottom,
            cardLeft: cardRect.left,
            cardRight: cardRect.right,
            iconAndCopyOverlap: iconRect.left < copyRect.right && iconRect.right > copyRect.left && iconRect.top < copyRect.bottom && iconRect.bottom > copyRect.top,
          };
        })(),
      };
    });
    expect(layout.kpis, `KPI columns at ${expected.width}px (${JSON.stringify(layout)})`).toBe(expected.kpiColumns);
    expect(layout.operations, `operations columns at ${expected.width}px (${JSON.stringify(layout)})`).toBe(expected.operationsColumns);
    expect(layout.illustration.iconWidth, `illustration wrapper uses the shared KPI size token at ${expected.width}px (${JSON.stringify(layout)})`).toBeCloseTo(layout.sharedIconSize, 0);
    expect(layout.illustration.imageWidth, `image fills the shared KPI icon slot at ${expected.width}px (${JSON.stringify(layout)})`).toBeCloseTo(layout.sharedIconSize, 0);
    expect(layout.illustration.imageHeight, `image fills the shared KPI icon slot at ${expected.width}px (${JSON.stringify(layout)})`).toBeCloseTo(layout.sharedIconSize, 0);
    expect(layout.illustration.imageCount, `one icon image in wrapper at ${expected.width}px (${JSON.stringify(layout)})`).toBe(1);
    expect(layout.illustration.compositeCount, `no composite wrapper at ${expected.width}px (${JSON.stringify(layout)})`).toBe(0);
    expect(layout.illustration.iconAndCopyOverlap, `illustration and text must not occupy the same area at ${expected.width}px (${JSON.stringify(layout)})`).toBe(false);
    expect(layout.illustration.copyLeft, `KPI copy must stay inside the card at ${expected.width}px (${JSON.stringify(layout)})`).toBeGreaterThanOrEqual(layout.illustration.cardLeft);
    expect(layout.illustration.copyRight, `KPI copy must stay inside the card at ${expected.width}px (${JSON.stringify(layout)})`).toBeLessThanOrEqual(layout.illustration.cardRight);
    expect(layout.illustration.iconRight, `illustration must stay inside the KPI at ${expected.width}px (${JSON.stringify(layout)})`).toBeLessThanOrEqual(layout.illustration.cardRight);
  }
});
