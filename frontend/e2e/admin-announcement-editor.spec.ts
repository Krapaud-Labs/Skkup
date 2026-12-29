import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

test.use({ locale: 'fr-FR', timezoneId: 'Europe/Paris' });

const profile = {
  id: 'modal-admin-e2e',
  email: 'admin@example.test',
  pseudo: 'Admin modal QA',
  role: 'ADMIN',
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  derniereVisiteAt: null,
  createdAt: '2026-01-15T10:00:00.000Z',
};

const announcement = {
  id: 'announcement-editor-e2e',
  titre: 'Maintenance planifiée de la plateforme',
  texte: 'La plateforme sera momentanément indisponible pendant une mise à jour. Les points et les sessions resteront enregistrés.',
  status: 'DRAFT',
  actif: false,
  debutAt: '2026-12-20T08:00:00.000Z',
  finAt: '2026-12-20T10:00:00.000Z',
  createdAt: '2026-12-16T10:00:00.000Z',
};

async function setup(page: import('@playwright/test').Page) {
  const submittedBodies: Array<{ path: string; method: string; body: Record<string, unknown> }> = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      await route.abort();
      return;
    }
    const path = url.pathname.replace(/^\/api/, '');
    if (url.port === '3001' || url.pathname.startsWith('/api/')) {
      let body: unknown = [];
      const request = route.request();
      if (request.method() === 'PATCH' && path.startsWith('/admin/announcements/')) {
        const requestBody = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>;
        submittedBodies.push({ path, method: request.method(), body: requestBody });
        body = { ...announcement, ...requestBody };
      }
      if (path === '/auth/session') body = { authentifie: true, profil: profile };
      else if (path === '/me') body = profile;
      else if (path === '/viewer/announcements/unread-count') body = { publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: '0'.repeat(64) };
      else if (path === '/viewer/announcements') body = { items: [], nextCursor: null };
      else if (path === '/admin/announcements') body = [announcement];
      else if (path.endsWith('/history')) body = [];
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      return;
    }
    await route.continue();
  });
  await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
  return submittedBodies;
}

async function metrics(dialog: import('@playwright/test').Locator) {
  return dialog.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const backdrop = node.parentElement?.getBoundingClientRect();
    const fields = [...node.querySelectorAll('input, textarea')].map((field) => {
      const rect = field.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    });
    const actions = node.querySelector('.skuup-announcement-editor-actions');
    const actionBox = actions?.getBoundingClientRect();
    const style = getComputedStyle(node);
    return {
      viewport: { width: innerWidth, height: innerHeight },
      dialog: { top: box.top, left: box.left, width: box.width, height: box.height, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, transform: style.transform },
      surface: { backgroundColor: style.backgroundColor, backgroundImage: style.backgroundImage, opacity: style.opacity, zIndex: style.zIndex },
      ancestorLayers: (() => {
        const layers = [];
        for (let ancestor = node.parentElement; ancestor; ancestor = ancestor.parentElement) {
          const ancestorStyle = getComputedStyle(ancestor);
          layers.push({ tag: ancestor.tagName, className: typeof ancestor.className === 'string' ? ancestor.className : '', opacity: ancestorStyle.opacity, filter: ancestorStyle.filter, mixBlendMode: ancestorStyle.mixBlendMode });
        }
        return layers.slice(0, 5);
      })(),
      backdrop: backdrop ? { top: backdrop.top, left: backdrop.left, width: backdrop.width, height: backdrop.height } : null,
      backdropCoversHeaderCorner: innerWidth <= 700
        ? node.closest('.skuup-admin-modal-backdrop') === document.elementFromPoint(2, 2)?.closest('.skuup-admin-modal-backdrop')
        : null,
      fields,
      actions: actionBox ? { top: actionBox.top, bottom: actionBox.bottom, left: actionBox.left, width: actionBox.width } : null,
      panel: (() => {
        const panel = node.querySelector<HTMLElement>('.skuup-announcement-editor-panel');
        return panel ? { scrollHeight: panel.scrollHeight, clientHeight: panel.clientHeight, overflowY: getComputedStyle(panel).overflowY } : null;
      })(),
      document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, bodyHeight: document.body.scrollHeight },
    };
  });
}

test('captures announcement creation and editing dialogs for visual review', async ({ page }) => {
  await setup(page);
  const mutations: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes('/admin/announcements') && ['POST', 'PATCH', 'DELETE'].includes(request.method())) {
      mutations.push(`${request.method()} ${url.pathname}`);
    }
  });
  const proofs = resolve(process.cwd(), '../.codex/work-items/2026-12-16-modal-audit-reprise-announcements/proofs');
  await mkdir(proofs, { recursive: true });

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 390, height: 600 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/admin/announcements', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await page.getByRole('button', { name: 'Nouvelle annonce' }).click();
    const createDialog = page.getByRole('dialog', { name: 'Créer une annonce' });
    await expect(createDialog).toBeVisible();
    const createScheduleFields = createDialog.locator('input[type="datetime-local"]');
    await expect(createScheduleFields).toHaveCount(2);
    await expect(createScheduleFields.nth(0)).toBeVisible();
    await expect(createScheduleFields.nth(1)).toBeVisible();
    await expect(createScheduleFields.nth(0)).toHaveValue('');
    await expect(createScheduleFields.nth(1)).toHaveValue('');
    await createScheduleFields.nth(0).fill('2026-12-20T09:00');
    await createScheduleFields.nth(1).fill('2026-12-20T11:00');
    await expect(createScheduleFields.nth(0)).toHaveValue('2026-12-20T09:00');
    await expect(createScheduleFields.nth(1)).toHaveValue('2026-12-20T11:00');
    const createMetrics = await metrics(createDialog);
    console.log('ANNOUNCEMENT CREATE', JSON.stringify(createMetrics));
    expect(createMetrics.dialog.transform).toBe('none');
    expect(createMetrics.ancestorLayers.find((layer) => layer.className === 'skuup-premium-dashboard-content')?.opacity).toBe('1');
    expect(createMetrics.dialog.top).toBeGreaterThanOrEqual(0);
    expect(createMetrics.dialog.top + createMetrics.dialog.height).toBeLessThanOrEqual(viewport.height);
    expect(createMetrics.actions?.bottom).toBeLessThanOrEqual(createMetrics.dialog.top + createMetrics.dialog.height);
    expect(createMetrics.document.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({ path: resolve(proofs, `after-create-${viewport.width}x${viewport.height}.png`), fullPage: false, scale: 'css' });
    if (viewport.height === 600) {
      await page.keyboard.press('Escape');
      await expect(createDialog).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Nouvelle annonce' })).toBeFocused();
      await page.getByRole('button', { name: 'Nouvelle annonce' }).click();
      await expect(createDialog).toBeVisible();
    }
    await page.getByRole('button', { name: 'Annuler' }).click();

    await page.getByRole('button', { name: 'Modifier: Maintenance planifiée de la plateforme' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Modifier l’annonce' });
    await expect(editDialog).toBeVisible();
    const editMetrics = await metrics(editDialog);
    console.log('ANNOUNCEMENT EDIT', JSON.stringify(editMetrics));
    expect(editMetrics.dialog.transform).toBe('none');
    expect(editMetrics.ancestorLayers.find((layer) => layer.className === 'skuup-premium-dashboard-content')?.opacity).toBe('1');
    expect(editMetrics.dialog.top).toBeGreaterThanOrEqual(0);
    expect(editMetrics.dialog.top + editMetrics.dialog.height).toBeLessThanOrEqual(viewport.height);
    expect(editMetrics.actions?.bottom).toBeLessThanOrEqual(editMetrics.dialog.top + editMetrics.dialog.height);
    expect(editMetrics.document.width).toBeLessThanOrEqual(viewport.width);
    if (viewport.width <= 700) expect(editMetrics.backdropCoversHeaderCorner).toBe(true);
    expect(await editDialog.locator('.skuup-announcement-selected strong').evaluate((node) => getComputedStyle(node).display)).toBe('block');
    expect(await editDialog.locator('.skuup-announcement-selected > div > span').evaluate((node) => getComputedStyle(node).display)).toBe('block');
    const scheduleFields = editDialog.locator('input[type="datetime-local"]');
    await expect(scheduleFields).toHaveCount(2);
    await expect(scheduleFields.nth(0)).toHaveValue('2026-12-20T09:00');
    await expect(scheduleFields.nth(1)).toHaveValue('2026-12-20T11:00');
    await expect(scheduleFields.nth(0)).toBeVisible();
    await expect(scheduleFields.nth(1)).toBeVisible();
    await expect(scheduleFields.nth(0)).toHaveAttribute('lang', 'fr-FR');
    expect(await page.evaluate(() => navigator.language)).toBe('fr-FR');
    const actionButtons = editDialog.locator('.skuup-announcement-editor-actions > button');
    const actionMetrics = await actionButtons.evaluateAll((buttons) => buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return { label: button.textContent?.trim(), top: rect.top, left: rect.left, width: rect.width, height: rect.height, disabled: (button as HTMLButtonElement).disabled };
    }));
    expect(actionMetrics.every((button) => button.height >= 44)).toBe(true);
    if (viewport.width <= 700) {
      expect(actionMetrics).toHaveLength(3);
      expect(Math.abs(actionMetrics[0].top - actionMetrics[1].top)).toBeLessThan(2);
      expect(actionMetrics[2].top).toBeGreaterThan(actionMetrics[1].top);
      expect(actionMetrics[2].width).toBeGreaterThan(actionMetrics[0].width + actionMetrics[1].width);
    }
    await page.screenshot({ path: resolve(proofs, `after-edit-${viewport.width}x${viewport.height}.png`), fullPage: false, scale: 'css' });
    if (viewport.height === 600) {
      await page.keyboard.press('Escape');
      await expect(editDialog).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Modifier: Maintenance planifiée de la plateforme' })).toBeFocused();
      await page.getByRole('button', { name: 'Modifier: Maintenance planifiée de la plateforme' }).click();
      await expect(editDialog).toBeVisible();
    }
    await page.getByRole('button', { name: 'Annuler' }).click();
  }
  expect(mutations).toEqual([]);
});

test('keeps announcement cells and action buttons inside each row at desktop and mobile sizes', async ({ page }) => {
  await setup(page);

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/admin/announcements', { waitUntil: 'domcontentloaded' });
    const row = page.locator('.skuup-announcement-record').first();
    await expect(row).toBeVisible();

    const geometry = await row.evaluate((node) => {
      const box = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
      };
      const layoutStyle = (element: Element) => {
        const style = getComputedStyle(element);
        return { alignSelf: style.alignSelf, display: style.display, blockSize: style.blockSize, minHeight: style.minHeight, paddingBlock: style.paddingBlock, gridRow: style.gridRow };
      };
      const select = node.querySelector('.skuup-announcement-record-select');
      const actions = node.querySelector('.skuup-announcement-record-actions');
      return {
        row: box(node),
        rowStyle: layoutStyle(node),
        select: select ? box(select) : null,
        selectStyle: select ? { ...layoutStyle(select), alignItems: getComputedStyle(select).alignItems, alignContent: getComputedStyle(select).alignContent, height: getComputedStyle(select).height, boxSizing: getComputedStyle(select).boxSizing } : null,
        cells: select ? Array.from(select.children).map((cell) => ({ ...box(cell), style: layoutStyle(cell) })) : [],
        actions: actions ? box(actions) : null,
        buttons: actions ? Array.from(actions.querySelectorAll('.skuup-button')).map(box) : [],
        actionLayout: actions ? { gap: getComputedStyle(actions).columnGap, inlineSize: getComputedStyle(actions).inlineSize } : null,
        buttonMinWidths: actions ? Array.from(actions.querySelectorAll('.skuup-button')).map((button) => getComputedStyle(button).minWidth) : [],
      };
    });
    console.log(`ANNOUNCEMENT ROW VERIFIED ${viewport.width}x${viewport.height}`, JSON.stringify(geometry));

    expect(geometry.select, `selection cell is present at ${viewport.width}x${viewport.height}`).not.toBeNull();
    expect(geometry.actions, `action area is present at ${viewport.width}x${viewport.height}`).not.toBeNull();
    expect(geometry.buttons).toHaveLength(2);
    expect(geometry.select!.top).toBeGreaterThanOrEqual(geometry.row.top);
    expect(geometry.select!.bottom).toBeLessThanOrEqual(geometry.row.bottom + 0.5);
    expect(geometry.actions!.left, `action area stays inside row at ${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(geometry.row.left);
    expect(geometry.actions!.right, `action area stays inside row at ${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(geometry.row.right + 0.5);
    for (const cell of geometry.cells) {
      expect(cell.top, `cell top stays inside selection cell at ${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(geometry.select!.top);
      expect(cell.bottom, `cell bottom stays inside selection cell at ${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(geometry.select!.bottom + 0.5);
      expect(cell.top).toBeGreaterThanOrEqual(geometry.row.top);
      expect(cell.bottom).toBeLessThanOrEqual(geometry.row.bottom + 0.5);
      if (viewport.width > 900) {
        expect(cell.height, `desktop data cell fills its row at ${viewport.width}x${viewport.height} (${JSON.stringify(geometry.selectStyle)})`).toBeGreaterThanOrEqual(geometry.buttons[1].height);
      }
    }
    for (const button of geometry.buttons) {
      expect(button.top, `button top stays within row at ${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(geometry.row.top);
      expect(button.bottom, `button bottom stays within row at ${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(geometry.row.bottom + 0.5);
      expect(button.left, `button left stays within its action area at ${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(geometry.actions!.left - 0.5);
      expect(button.right, `button right stays within its action area at ${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(geometry.actions!.right + 0.5);
    }

    if (viewport.width > 900) {
      const lastCell = geometry.cells.at(-1);
      expect(lastCell).toBeDefined();
      expect(lastCell!.right, `last data cell clears actions at ${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(geometry.actions!.left);
    } else {
      expect(geometry.actions!.top, 'mobile actions follow the data cells').toBeGreaterThanOrEqual(geometry.select!.bottom);
    }
  }
});

test('uses French datetime-local controls while preserving ISO instants in the API payload', async ({ page }) => {
  const submittedBodies = await setup(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/admin/announcements', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.getByRole('button', { name: 'Modifier: Maintenance planifiée de la plateforme' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier l’annonce' });
  const scheduleFields = dialog.locator('input[type="datetime-local"]');
  await expect(scheduleFields.nth(0)).toHaveValue('2026-12-20T09:00');
  await expect(scheduleFields.nth(1)).toHaveValue('2026-12-20T11:00');
  await expect(scheduleFields.nth(0)).toBeVisible();
  await expect(scheduleFields.nth(1)).toBeVisible();
  expect(await scheduleFields.nth(0).evaluate((input) => (input as HTMLInputElement).labels?.[0]?.textContent?.trim())).toContain('Publication');
  await dialog.getByLabel('Message').press('Tab');
  expect(await scheduleFields.nth(0).evaluate((input) => document.activeElement === input)).toBe(true);
  const keyboardStart = await scheduleFields.nth(0).inputValue();
  await scheduleFields.nth(0).press('ArrowUp');
  expect(await scheduleFields.nth(0).inputValue()).not.toBe(keyboardStart);
  await scheduleFields.nth(0).fill('2026-12-20T09:30');
  await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
  await expect.poll(() => submittedBodies.length).toBe(1);
  expect(submittedBodies[0]).toMatchObject({
    path: '/admin/announcements/announcement-editor-e2e',
    method: 'PATCH',
    body: {
      debutAt: '2026-12-20T08:30:00.000Z',
      finAt: '2026-12-20T10:00:00.000Z',
    },
  });
});
