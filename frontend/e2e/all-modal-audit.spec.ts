import { expect, test, type Page, type Locator } from '@playwright/test';

const profile = {
  id: 'modal-audit-viewer', email: 'viewer@example.test', pseudo: 'Viewer QA', role: 'VIEWER',
  soldePoints: 420, streakActuel: 7, streakMax: 14, derniereVisiteAt: '2026-12-27T09:00:00.000Z',
  createdAt: '2026-01-15T10:00:00.000Z',
};
const adminProfile = { ...profile, id: 'modal-audit-admin', pseudo: 'Admin QA', role: 'ADMIN' };
const item = {
  id: 'fixture-shop-item', type: 'PROMO_CODE', nom: 'Code fictif QA', description: 'Fixture sans valeur réelle',
  imageUrl: null, costPoints: 100, maxPerUser: 1, raffleId: null, active: true,
  availableQuantity: 3, remainingForUser: 1, availableCodeCount: 3,
};
const openRaffle = {
  id: 'fixture-raffle-open', titre: 'Tirage fictif ouvert', description: 'Données synthétiques',
  dateOuverture: '2026-12-01T10:00:00.000Z', dateTirage: '2030-10-20T18:00:00.000Z', statut: 'OUVERT',
  lots: [{ id: 'fixture-prize-open', nom: 'Lot fictif', valeurEstimee: '50 €', quantite: 1, fournisseur: 'Fixture', imageUrl: null }],
  winners: [], audits: [], _count: { tickets: 12, winners: 0 },
};
const drawnRaffle = {
  ...openRaffle, id: 'fixture-raffle-drawn', titre: 'Tirage fictif terminé', statut: 'TIRE',
  winners: [{ id: 'fixture-winner', lot: { id: 'fixture-prize-drawn', nom: 'Lot déjà remis en fixture' }, remiseClotureeAt: null }],
};
const announcement = {
  id: 'fixture-announcement', titre: 'Annonce fictive QA', texte: 'Contenu sans donnée réelle.',
  status: 'DRAFT', actif: false, debutAt: null, finAt: null, createdAt: '2026-12-01T10:00:00.000Z',
};
const scratchCard = {
  id: 'fixture-scratch-card', userId: profile.id, streakPalier: 7, grattee: false,
  gainType: 'POINTS', gainMontant: 25, createdAt: '2026-12-01T10:00:00.000Z', gratteeAt: null,
};
const partnerFixture = {
  id: 'fixture-partner', nom: 'Partenaire fictif QA', logoUrl: null, actif: true, publie: true,
  _count: { lots: 2 },
};

async function installFixtures(page: Page, role: 'VIEWER' | 'ADMIN') {
  await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
      await route.abort();
      return;
    }
    const api = url.pathname.startsWith('/api/') || url.port === '3001';
    if (!api) {
      await route.continue();
      return;
    }
    const path = url.pathname.replace(/^\/api/u, '');
    const selectedProfile = role === 'ADMIN' ? adminProfile : profile;
    let body: unknown = {};
    if (path === '/auth/session') body = { authentifie: true, profil: selectedProfile };
    else if (path === '/me') body = selectedProfile;
    else if (path === '/me/account-summary') body = {
      validatedWatchSeconds: 3600, validatedWatchSessions: 2, bestStreak: 7,
      raffleTickets: 2, scratchCardsTotal: 4, purchases: 1, referrals: 1,
    };
    else if (path === '/auth/referral-code') body = { codeParrainage: 'QA-FIXTURE' };
    else if (path === '/me/dashboard/summary') body = {
      profil: selectedProfile,
      visionnage: { secondesValidees: 3600, sessions: 2 },
      activite: { ticketsTirage: 2, cartesAGratterDisponibles: 1 },
      transactionsRecentes: Array.from({ length: 16 }, (_, index) => ({
        id: `fixture-transaction-${index + 1}`,
        type: 'WATCH_TIME',
        montant: 10,
        createdAt: new Date(Date.now() - index * 60_000).toISOString(),
        session: { platform: 'Twitch', streamExternalId: `fixture-stream-${index + 1}`, dureeValideeSecondes: 1800 },
      })),
    };
    else if (path === '/me/points/history') body = { transactions: [], page: 1, limit: 10, total: 0, totalPages: 1 };
    else if (path === '/me/raffle-tickets') body = { tickets: [], page: 1, limit: 10, total: 0, totalPages: 1 };
    else if (path === '/raffles') body = [];
    else if (path === '/shop/items') body = { items: [item], total: 1, page: 1, limit: 24 };
    else if (path === '/me/shop/purchases') body = { purchases: [], total: 0, page: 1, limit: 10 };
    else if (path === '/admin/sponsors') body = [partnerFixture];
    else if (path === `/admin/sponsors/${partnerFixture.id}` && route.request().method() === 'PATCH') {
      body = { ...partnerFixture, ...route.request().postDataJSON(), _count: partnerFixture._count };
    }
    else if (path === `/admin/sponsors/${partnerFixture.id}` && route.request().method() === 'DELETE') {
      body = { id: partnerFixture.id, deleted: true, lotsDetached: partnerFixture._count.lots };
    }
    else if (path === '/admin/shop/items') body = { items: [item], total: 1, page: 1, limit: 50 };
    else if (path === '/admin/shop/purchases') body = { items: [], total: 0, page: 1, limit: 25 };
    else if (path === '/admin/users/summary') body = { total: 1, actifs: 1, desactives: 0, nouveaux7Jours: 0 };
    else if (path === '/admin/users') body = [{ id: 'fixture-user', pseudo: 'Compte QA', email: 'viewer@example.test', role: 'VIEWER', actif: true, soldePoints: 120, streakActuel: 2, createdAt: '2026-10-10T10:00:00.000Z', _count: { raffleTickets: 1, scratchCards: 0, watchSessions: 2 } }];
    else if (path === '/admin/raffles') body = [openRaffle, drawnRaffle];
    else if (path.startsWith('/admin/raffles/')) body = path.endsWith('/history') ? [] : (path.includes(drawnRaffle.id) ? drawnRaffle : openRaffle);
    else if (path === '/admin/announcements') body = [announcement];
    else if (path.endsWith('/history')) body = [];
    else if (path === '/viewer/announcements/unread-count') body = { publishedCount: 1, readPublishedCount: 0, publishedSetFingerprint: '1'.repeat(64) };
    else if (path === '/viewer/announcements') body = { items: [{ id: 'fixture-viewer-announcement', titre: 'Annonce Viewer QA', texte: 'Annonce fictive, aucun envoi ni changement réel.' }], nextCursor: null };
    else if (path === '/announcements/active') body = [];
    else if (path === '/me/scratch-cards') body = [scratchCard];
    else if (path === `/me/scratch-cards/${scratchCard.id}/prepare`) body = { carte: scratchCard };
    else if (path === '/me/daily-checkin') body = { pointsCredites: 0, soldePoints: selectedProfile.soldePoints, streakActuel: selectedProfile.streakActuel, streakMax: selectedProfile.streakMax, cartesDebloquees: [] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

async function screenshotDialog(page: Page, dialog: Locator, name: string, testInfo: import('@playwright/test').TestInfo) {
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(box, `${name}: boîte de dialogue visible`).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  await dialog.screenshot({ path: testInfo.outputPath(`${name}.png`), animations: 'disabled' });
}

async function expectDialogKeyboardContainment(page: Page, dialog: Locator, label: string) {
  await expect(dialog, `${label}: dialogue ouverte`).toBeVisible();
  await expect.poll(async () => dialog.evaluate((element) => element.contains(document.activeElement)), {
    message: `${label}: le focus initial reste dans la dialogue`,
  }).toBe(true);

  const controls = dialog.locator(
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  const focusable: Locator[] = [];
  for (const control of await controls.all()) {
    if (await control.isVisible()) focusable.push(control);
  }
  expect(focusable.length, `${label}: contrôles clavier dans la dialogue`).toBeGreaterThan(0);

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(last, `${label}: Shift+Tab depuis le premier contrôle boucle au dernier`).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first, `${label}: Tab depuis le dernier contrôle boucle au premier`).toBeFocused();
}

async function expectRaffleActionsReachable(page: Page, dialog: Locator) {
  const backgroundPosition = await page.evaluate(() => ({
    windowY: window.scrollY,
    documentY: document.documentElement.scrollTop,
    bodyY: document.body.scrollTop,
    dashboardY: document.querySelector<HTMLElement>('.skuup-premium-dashboard-content')?.scrollTop ?? 0,
  }));
  const form = dialog.locator('.skuup-raffle-create-form');
  await form.evaluate((element) => { element.scrollTop = element.scrollHeight; });

  const actions = dialog.locator('.skuup-admin-modal-actions');
  await expect(actions).toBeVisible();
  const dialogBox = await dialog.boundingBox();
  const actionsBox = await actions.boundingBox();
  expect(dialogBox, 'dialogue Raffles visible').not.toBeNull();
  expect(actionsBox, 'pied de dialogue Raffles visible').not.toBeNull();
  expect(actionsBox!.x).toBeGreaterThanOrEqual(dialogBox!.x);
  expect(actionsBox!.y).toBeGreaterThanOrEqual(dialogBox!.y);
  expect(actionsBox!.x + actionsBox!.width).toBeLessThanOrEqual(dialogBox!.x + dialogBox!.width);
  expect(actionsBox!.y + actionsBox!.height).toBeLessThanOrEqual(dialogBox!.y + dialogBox!.height);

  for (const button of await actions.getByRole('button').all()) {
    await expect(button).toBeVisible();
    const buttonBox = await button.boundingBox();
    expect(buttonBox, 'bouton du pied de dialogue dans la zone visible').not.toBeNull();
    expect(buttonBox!.y).toBeGreaterThanOrEqual(dialogBox!.y);
    expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(dialogBox!.y + dialogBox!.height);
    const receivesPointer = await button.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit === element || element.contains(hit);
    });
    expect(receivesPointer, 'bouton du pied de dialogue non masqué').toBe(true);
  }

  expect(await page.evaluate(() => ({
    windowY: window.scrollY,
    documentY: document.documentElement.scrollTop,
    bodyY: document.body.scrollTop,
    dashboardY: document.querySelector<HTMLElement>('.skuup-premium-dashboard-content')?.scrollTop ?? 0,
  })), 'le scroll interne ne déplace pas le dashboard derrière la modale').toEqual(backgroundPosition);
}

const viewports = [
  { name: 'desktop-1920x953', width: 1920, height: 953 },
  { name: 'mobile-390x640', width: 390, height: 640 },
];

for (const viewport of viewports) {
  test(`Viewer activité: scroll confiné et fermeture extérieur ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'VIEWER');
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    const activityTrigger = page.getByRole('button', { name: 'Voir l’activité' });
    await expect(activityTrigger).toBeVisible();
    await activityTrigger.click();
    const activity = page.getByRole('dialog', { name: 'Historique de l’activité' });
    await expectDialogKeyboardContainment(page, activity, 'activité Viewer');
    const activityList = activity.locator('.skuup-viewer-dialog-list');
    await expect(activityList).toBeVisible();
    await expect(activityList.getByRole('listitem')).toHaveCount(16);
    const activityScrollable = await activityList.evaluate((element) => element.scrollHeight > element.clientHeight);
    expect(activityScrollable, 'l’historique synthétique déborde dans sa zone interne').toBe(true);
    const backgroundBeforeScroll = await page.evaluate(() => ({
      windowY: window.scrollY,
      documentY: document.documentElement.scrollTop,
      bodyY: document.body.scrollTop,
      dashboardY: document.querySelector<HTMLElement>('.skuup-premium-dashboard-content')?.scrollTop ?? 0,
    }));
    const listTopBeforeWheel = await activityList.evaluate((element) => element.scrollTop);
    await activityList.hover();
    await page.mouse.wheel(0, 80);
    await expect.poll(() => activityList.evaluate((element) => element.scrollTop)).toBeGreaterThan(listTopBeforeWheel);
    const listTopAfterWheel = await activityList.evaluate((element) => element.scrollTop);
    expect(listTopAfterWheel).toBeGreaterThan(0);
    await activityList.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    const atBottom = await activityList.evaluate((element) => ({ top: element.scrollTop, max: element.scrollHeight - element.clientHeight }));
    expect(atBottom.top).toBe(atBottom.max);
    await page.mouse.wheel(0, 1_000);
    expect(await activityList.evaluate((element) => element.scrollTop), 'le wheel au bord bas reste confiné à la liste').toBe(atBottom.max);
    expect(await page.evaluate(() => ({
      windowY: window.scrollY,
      documentY: document.documentElement.scrollTop,
      bodyY: document.body.scrollTop,
      dashboardY: document.querySelector<HTMLElement>('.skuup-premium-dashboard-content')?.scrollTop ?? 0,
    })), 'le wheel sur l’historique ne déplace aucun scroll de fond').toEqual(backgroundBeforeScroll);
    await screenshotDialog(page, activity, `${viewport.name}-viewer-activity`, testInfo);
    const activityMutations: string[] = [];
    const recordMutation = (request: import('@playwright/test').Request) => {
      if (request.url().includes('/api/') && request.method() !== 'GET') activityMutations.push(`${request.method()} ${new URL(request.url()).pathname}`);
    };
    page.on('request', recordMutation);
    const backdrop = page.locator('.skuup-viewer-dialog-backdrop');
    await backdrop.click({ position: { x: 8, y: 8 } });
    await expect(activity).toHaveCount(0);
    await expect(activityTrigger).toBeFocused({ timeout: 3_000 });
    page.off('request', recordMutation);
    expect(activityMutations, 'fermer l’historique par le backdrop n’appelle aucune API métier').toEqual([]);
  });

  test(`Viewer suppression et édition du compte ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'VIEWER');
    await page.goto('/dashboard/compte', { waitUntil: 'domcontentloaded' });
    const deleteTrigger = page.getByRole('button', { name: 'Voir les conséquences' });
    await expect(deleteTrigger).toBeVisible();
    await deleteTrigger.click();
    const deletion = page.getByRole('dialog', { name: 'Supprimer ton compte Skkup' });
    await expectDialogKeyboardContainment(page, deletion, 'suppression du compte Viewer');
    await screenshotDialog(page, deletion, `${viewport.name}-viewer-account-deletion`, testInfo);
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(deletion).toHaveCount(0);
    await expect(deleteTrigger).toBeFocused();

    const editTrigger = page.getByRole('button', { name: 'Modifier mes informations' });
    await editTrigger.click();
    const accountEdit = page.getByRole('dialog', { name: 'Modifier mes informations' });
    await expectDialogKeyboardContainment(page, accountEdit, 'édition du compte Viewer');
    await screenshotDialog(page, accountEdit, `${viewport.name}-viewer-account-edit`, testInfo);
    await accountEdit.getByRole('button', { name: 'Annuler' }).click();
    await expect(accountEdit).toHaveCount(0);
    await expect(editTrigger).toBeFocused();
  });

  test(`Viewer carte à gratter focus clavier ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'VIEWER');
    await page.goto('/dashboard/recompenses', { waitUntil: 'domcontentloaded' });
    const scratchTrigger = page.getByRole('button', { name: 'Gratter la carte' });
    await scratchTrigger.click();
    const scratch = page.getByRole('dialog', { name: 'Gratte pour découvrir' });
    await expect(scratch.getByRole('button', { name: 'Gratter automatiquement' })).toBeEnabled();
    await expectDialogKeyboardContainment(page, scratch, 'carte à gratter Viewer');
    await screenshotDialog(page, scratch, `${viewport.name}-viewer-scratch-card`, testInfo);
    await scratch.getByRole('button', { name: 'Fermer' }).click();
    await expect(scratch).toHaveCount(0);
    await expect(scratchTrigger).toBeFocused();
  });

  test(`Viewer annonce notifications focus clavier ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'VIEWER');
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    const bell = page.getByRole('button', { name: /^Notifications/ });
    await bell.click();
    const viewerNotice = page.getByRole('button', { name: 'Annonce Viewer QA, annonce non lue' });
    await expect(viewerNotice).toBeVisible();
    await viewerNotice.click();
    const viewerAnnouncement = page.getByRole('dialog', { name: 'Annonce Viewer QA' });
    await expectDialogKeyboardContainment(page, viewerAnnouncement, 'annonce Viewer');
    await screenshotDialog(page, viewerAnnouncement, `${viewport.name}-viewer-announcement`, testInfo);
    await page.getByRole('button', { name: 'Fermer l’annonce' }).click();
    await expect(viewerAnnouncement).toHaveCount(0);
    await expect(bell).toBeFocused();
  });

  test(`Viewer boutique confirmations et historique focus clavier ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'VIEWER');
    await page.goto('/dashboard/boutique', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Sélectionner l’article: Code fictif QA' }).click();
    const confirmTrigger = page.getByRole('button', { name: 'Échanger mes points' });
    await expect(confirmTrigger).toBeEnabled();
    await confirmTrigger.click();
    const purchase = page.getByRole('dialog', { name: 'Confirmer l’échange' });
    await expectDialogKeyboardContainment(page, purchase, 'confirmation achat Viewer');
    await screenshotDialog(page, purchase, `${viewport.name}-viewer-shop-confirmation`, testInfo);
    await purchase.getByRole('button', { name: 'Annuler' }).click();
    await expect(confirmTrigger).toBeFocused();
    const historyTrigger = page.getByRole('button', { name: 'Voir tout l’historique' });
    await historyTrigger.click();
    const history = page.getByRole('dialog', { name: 'Historique des achats' });
    await expectDialogKeyboardContainment(page, history, 'historique Boutique Viewer');
    await screenshotDialog(page, history, `${viewport.name}-viewer-shop-history`, testInfo);
    await page.keyboard.press('Escape');
    await expect(history).toHaveCount(0);
    await expect(historyTrigger).toBeFocused();
    await historyTrigger.click();
    await expect(history).toBeVisible();
    await page.locator('.skuup-viewer-dialog-backdrop').click({ position: { x: 8, y: 8 } });
    await expect(history).toHaveCount(0);
    await expect(historyTrigger).toBeFocused({ timeout: 3_000 });
  });

  test(`Admin partner, user and shop modals ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'ADMIN');
    await page.goto('/admin/partners', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Ajouter un partenaire' }).click();
    const partner = page.getByRole('dialog', { name: 'Ajouter un partenaire' });
    await expectDialogKeyboardContainment(page, partner, 'création partenaire Admin');
    await expect(partner.getByRole('textbox', { name: 'Nom du partenaire' })).toBeVisible();
    await screenshotDialog(page, partner, `${viewport.name}-admin-partner-create`, testInfo);
    const partnerTrigger = page.getByRole('button', { name: 'Ajouter un partenaire' });
    await page.keyboard.press('Escape');
    await expect(partner).toHaveCount(0);
    await expect(partnerTrigger).toBeFocused();

    const editTrigger = page.getByRole('button', { name: 'Modifier' });
    await editTrigger.click();
    const editPartner = page.getByRole('dialog', { name: 'Modifier' });
    await expectDialogKeyboardContainment(page, editPartner, 'édition partenaire Admin');
    const partnerName = editPartner.getByRole('textbox', { name: 'Nom du partenaire' });
    await expect(partnerName).toHaveValue(partnerFixture.nom);
    await screenshotDialog(page, editPartner, `${viewport.name}-admin-partner-edit`, testInfo);
    await partnerName.fill('Partenaire modifié QA');
    await editPartner.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(editPartner).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Partenaire modifié QA' })).toBeVisible();
    await expect(editTrigger).toBeFocused();

    const deleteTrigger = page.getByRole('button', { name: 'Supprimer' });
    await deleteTrigger.click();
    const deletePartner = page.getByRole('dialog', { name: 'Supprimer ce partenaire ?' });
    await expectDialogKeyboardContainment(page, deletePartner, 'confirmation suppression partenaire Admin');
    await expect(deletePartner).toContainText('Les 2 lots associés seront conservés et dissociés du partenaire');
    await screenshotDialog(page, deletePartner, `${viewport.name}-admin-partner-delete`, testInfo);
    await deletePartner.getByRole('button', { name: 'Annuler' }).click();
    await expect(deletePartner).toHaveCount(0);
    await expect(deleteTrigger).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Partenaire modifié QA' })).toBeVisible();
    await deleteTrigger.click();
    const confirmedDelete = page.getByRole('dialog', { name: 'Supprimer ce partenaire ?' });
    await confirmedDelete.getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(confirmedDelete).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Partenaire modifié QA' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ajouter un partenaire' })).toBeFocused();
    await expect(page.locator('.skuup-viewer-notification-toast[role="status"]')).toContainText('Partenaire supprimé.');

    await page.goto('/admin/users', { waitUntil: 'domcontentloaded' });
    const statusTrigger = page.getByRole('button', { name: 'Désactiver le compte' });
    await statusTrigger.click();
    const status = page.getByRole('dialog', { name: 'Confirmer le statut du compte' });
    await expectDialogKeyboardContainment(page, status, 'confirmation statut utilisateur Admin');
    await screenshotDialog(page, status, `${viewport.name}-admin-user-status`, testInfo);
    await status.getByRole('button', { name: 'Annuler' }).click();
    await expect(status).toHaveCount(0);
    await expect(statusTrigger).toBeFocused();

    await page.goto('/admin/shop', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Ajouter un article' }).click();
    const shopForm = page.getByRole('dialog', { name: 'Créer l’article' });
    await expectDialogKeyboardContainment(page, shopForm, 'création produit Boutique Admin');
    await screenshotDialog(page, shopForm, `${viewport.name}-admin-shop-create`, testInfo);
    const shopCreateTrigger = page.getByRole('button', { name: 'Ajouter un article' });
    await page.keyboard.press('Escape');
    await expect(shopForm).toHaveCount(0);
    await expect(shopCreateTrigger).toBeFocused();
    await page.getByRole('button', { name: 'Importer des codes' }).click();
    const importCodes = page.getByRole('dialog', { name: 'Importer des codes' });
    await expectDialogKeyboardContainment(page, importCodes, 'import codes Boutique Admin');
    await screenshotDialog(page, importCodes, `${viewport.name}-admin-shop-import`, testInfo);
    await importCodes.getByRole('button', { name: 'Annuler', exact: true }).last().click();
    await expect(importCodes).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Importer des codes' })).toBeFocused();
  });

  test(`Admin Raffles focus clavier ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'ADMIN');
    await page.goto('/admin/raffles', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Nouveau tirage' }).click();
    const createRaffle = page.getByRole('dialog', { name: 'Nouveau tirage' });
    const createRaffleTrigger = page.getByRole('button', { name: 'Nouveau tirage' });
    await expectDialogKeyboardContainment(page, createRaffle, 'création tirage Admin');
    await screenshotDialog(page, createRaffle, `${viewport.name}-admin-raffle-create`, testInfo);
    await expectRaffleActionsReachable(page, createRaffle);
    await createRaffle.screenshot({ path: testInfo.outputPath(`${viewport.name}-admin-raffle-create-scrolled.png`), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(createRaffle).toHaveCount(0);
    await expect(createRaffleTrigger).toBeFocused();
    const manageTrigger = page.getByRole('button', { name: 'Gérer' }).first();
    await manageTrigger.click();
    const raffleDetail = page.getByRole('dialog', { name: 'Tirages · Gérer un tirage: Tirage fictif ouvert' });
    await expect(raffleDetail).toBeVisible();
    await expectDialogKeyboardContainment(page, raffleDetail, 'détail tirage Admin');
    const editRaffleTrigger = raffleDetail.getByRole('button', { name: 'Modifier le tirage' });
    await editRaffleTrigger.click();
    const editRaffle = page.getByRole('dialog', { name: 'Modifier le tirage' });
    await expectDialogKeyboardContainment(page, editRaffle, 'édition tirage Admin');
    await screenshotDialog(page, editRaffle, `${viewport.name}-admin-raffle-edit`, testInfo);
    await expectRaffleActionsReachable(page, editRaffle);
    await editRaffle.screenshot({ path: testInfo.outputPath(`${viewport.name}-admin-raffle-edit-scrolled.png`), animations: 'disabled' });
    await editRaffle.getByRole('button', { name: 'Annuler' }).click();
    await expect(editRaffle).toHaveCount(0);
    await expect(manageTrigger).toBeFocused();

    await manageTrigger.click();
    const detailForClose = page.getByRole('dialog', { name: 'Tirages · Gérer un tirage: Tirage fictif ouvert' });
    await expect(detailForClose).toBeVisible();
    await detailForClose.getByRole('button', { name: 'Modifier le tirage' }).click();
    const editForClose = page.getByRole('dialog', { name: 'Modifier le tirage' });
    await expectDialogKeyboardContainment(page, editForClose, 'édition tirage Admin fermeture X');
    await editForClose.getByRole('button', { name: 'Fermer la modification du tirage' }).click();
    await expect(editForClose).toHaveCount(0);
    await expect(manageTrigger).toBeFocused();
    await page.goto('/admin/raffles', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Gérer' }).nth(1).click();
    const deliveryTrigger = page.getByRole('button', { name: 'Confirmer la remise' });
    await deliveryTrigger.click();
    const delivery = page.getByRole('dialog', { name: 'Confirmer la remise du lot' });
    await expectDialogKeyboardContainment(page, delivery, 'confirmation remise lot Admin');
    await screenshotDialog(page, delivery, `${viewport.name}-admin-raffle-delivery`, testInfo);
    await delivery.getByRole('button', { name: 'Annuler' }).click();
    await expect(delivery).toHaveCount(0);
    await expect(deliveryTrigger).toBeFocused();
  });

  test(`Admin annonces lecture création édition focus clavier ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installFixtures(page, 'ADMIN');
    await page.goto('/admin/announcements', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Nouvelle annonce' }).click();
    const createAnnouncement = page.getByRole('dialog', { name: 'Créer une annonce' });
    const createAnnouncementTrigger = page.getByRole('button', { name: 'Nouvelle annonce' });
    await expectDialogKeyboardContainment(page, createAnnouncement, 'création annonce Admin');
    await screenshotDialog(page, createAnnouncement, `${viewport.name}-admin-announcement-create`, testInfo);
    await page.keyboard.press('Escape');
    await expect(createAnnouncement).toHaveCount(0);
    await expect(createAnnouncementTrigger).toBeFocused();
    await page.getByRole('button', { name: 'Voir: Annonce fictive QA' }).click();
    const viewAnnouncement = page.getByRole('dialog', { name: 'Annonce fictive QA' });
    await expectDialogKeyboardContainment(page, viewAnnouncement, 'détail annonce Admin');
    await screenshotDialog(page, viewAnnouncement, `${viewport.name}-admin-announcement-view`, testInfo);
    await page.keyboard.press('Escape');
    await expect(viewAnnouncement).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Voir: Annonce fictive QA' })).toBeFocused();
    const editAnnouncementTrigger = page.getByRole('button', { name: 'Modifier: Annonce fictive QA' });
    await editAnnouncementTrigger.click();
    const editAnnouncement = page.getByRole('dialog', { name: 'Modifier l’annonce' });
    await expectDialogKeyboardContainment(page, editAnnouncement, 'édition annonce Admin');
    await screenshotDialog(page, editAnnouncement, `${viewport.name}-admin-announcement-edit`, testInfo);
    await editAnnouncement.getByRole('button', { name: 'Annuler' }).click();
    await expect(editAnnouncement).toHaveCount(0);
    await expect(editAnnouncementTrigger).toBeFocused();
  });
}
