import { expect, test } from '@playwright/test';

test.use({ locale: 'fr-FR', timezoneId: 'Europe/Paris' });

const profile = {
  id: 'modal-admin-history-qa',
  email: 'admin@example.test',
  pseudo: 'Admin modal QA',
  role: 'ADMIN',
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  derniereVisiteAt: null,
  createdAt: '2026-01-15T10:00:00.000Z',
};

const archivedAnnouncement = {
  id: 'announcement-history-qa',
  titre: 'Annonce archivée de test',
  texte: 'Contenu de fixture pour vérifier l’historique.',
  status: 'ARCHIVED',
  actif: false,
  debutAt: null,
  finAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
};

type HistoryEvent = {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  actorId: string;
  createdAt: string;
};

async function openArchivedAnnouncement(
  page: import('@playwright/test').Page,
  events: HistoryEvent[],
  language: 'fr' | 'en' = 'fr',
) {
  const restoreCalls: string[] = [];
  let announcement = archivedAnnouncement;
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
      await route.abort();
      return;
    }
    if (url.port === '3001' || url.pathname.startsWith('/api/')) {
      const path = url.pathname.replace(/^\/api/, '');
      let body: unknown = [];
      if (path === '/auth/session') body = { authentifie: true, profil: profile };
      else if (path === '/me') body = profile;
      else if (path === '/viewer/announcements/unread-count') body = { publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: '0'.repeat(64) };
      else if (path === '/viewer/announcements') body = { items: [], nextCursor: null };
      else if (path === '/admin/announcements') body = [announcement];
      else if (path.endsWith('/history')) body = events;
      else if (request.method() === 'POST' && path.includes('/restore/')) {
        restoreCalls.push(`${request.method()} ${path}`);
        announcement = { ...announcement, status: 'PUBLISHED', actif: true };
        body = announcement;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      return;
    }
    await route.continue();
  });
  await page.addInitScript((selectedLanguage) => localStorage.setItem('skkup-language', selectedLanguage), language);
  await page.goto('/admin/announcements', { waitUntil: 'domcontentloaded' });
  await page.getByRole('tab', { name: language === 'fr' ? /Archivées/ : /Archived/ }).click();
  await page.getByRole('button', {
    name: language === 'fr' ? 'Ouvrir l’annonce Annonce archivée de test' : 'Open announcement Annonce archivée de test',
  }).click();
  return restoreCalls;
}

test('la modale propose seulement Édition et Historique avec journal vide puis peuplé', async ({ page }) => {
  const events: HistoryEvent[] = [];
  await openArchivedAnnouncement(page, events);
  const tabs = page.getByRole('tablist', { name: 'Détail de l’annonce' }).getByRole('tab');
  await expect(tabs).toHaveCount(2);
  await expect(tabs.nth(0)).toHaveAccessibleName('Édition');
  await expect(tabs.nth(1)).toHaveAccessibleName('Historique');
  await expect(page.getByRole('tab', { name: /Révisions/ })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Historique' }).click();
  await expect(page.getByRole('heading', { name: 'Historique de publication' })).toBeVisible();
  await expect(page.getByText('Aucun événement renvoyé par le contrat.')).toBeVisible();

  events.push({
    id: 'history-archive-qa',
    action: 'ANNOUNCEMENT_ARCHIVED',
    metadata: {},
    actorId: 'admin-fixture',
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Ouvrir l’annonce Annonce archivée de test' }).click();
  await page.getByRole('tab', { name: 'Historique' }).click();
  await expect(page.getByText('Annonce archivée', { exact: true })).toBeVisible();
});

test('le journal affiche le libellé anglais selon la langue du site', async ({ page }) => {
  const events: HistoryEvent[] = [
    {
      id: 'history-archive-en-qa',
      action: 'ANNOUNCEMENT_ARCHIVED',
      metadata: {},
      actorId: 'admin-fixture',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ];
  await openArchivedAnnouncement(page, events, 'en');
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.getByText('Announcement archived')).toBeVisible();
});

for (const language of ['fr', 'en'] as const) {
  test(`le journal détaille les seules modifications enregistrées (${language})`, async ({ page }, testInfo) => {
    const events: HistoryEvent[] = [{
      id: `history-update-${language}`,
      action: 'ANNOUNCEMENT_UPDATED',
      metadata: {
        previous: {
          titre: 'Ancien titre',
          texte: 'Message avant de la fixture QA.',
          debutAt: '2026-10-01T08:00:00.000Z',
          finAt: '2026-10-10T08:00:00.000Z',
          status: 'LEGACY_INTERNAL_STATUS',
        },
        current: {
          titre: 'Nouveau titre',
          texte: 'Message après de la fixture QA.',
          debutAt: null,
          finAt: null,
          status: 'PUBLISHED',
        },
      },
      actorId: 'private-actor-id-fixture',
      createdAt: '2026-10-02T08:01:00.000Z',
    }];
    await openArchivedAnnouncement(page, events, language);
    await page.getByRole('tab', { name: language === 'fr' ? 'Historique' : 'History' }).click();

    const event = page.locator('.skuup-admin-timeline > ol > li').filter({ hasText: language === 'fr' ? 'Annonce modifiée' : 'Announcement updated' });
    await expect(page.getByText(language === 'fr' ? 'Activité de l’annonce' : 'Announcement activity')).toBeVisible();
    await expect(event).toContainText(language === 'fr' ? 'Administrateur' : 'Administrator');
    await expect(event).not.toContainText('private-actor-id-fixture');
    await expect(event).toContainText('Ancien titre');
    await expect(event).toContainText('Nouveau titre');
    await expect(event).toContainText(language === 'fr' ? 'Autre statut' : 'Other status');
    await expect(event).toContainText(language === 'fr' ? 'Publiée' : 'Published');
    await expect(event).toContainText(language === 'fr' ? 'Non planifiée' : 'Not scheduled');
    await expect(event).toContainText(language === 'fr' ? 'Aucune date de fin' : 'No end date');
    await expect(event).not.toContainText('LEGACY_INTERNAL_STATUS');
    await expect(event).toContainText(language === 'fr' ? '1 oct. 2026' : 'Oct 1, 2026');
    await expect(event).toContainText(language === 'fr' ? 'Fin de publication' : 'Publication ends');
    await expect(event.getByText('Message avant de la fixture QA.')).not.toBeVisible();
    await event.getByText(language === 'fr' ? 'Afficher le texte avant et après' : 'Show text before and after').click();
    await expect(event.getByText('Message avant de la fixture QA.')).toBeVisible();
    await expect(event.getByText('Message après de la fixture QA.')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`announcement-history-${language}.png`), fullPage: false });
    if (testInfo.project.name === 'mobile') {
      const panel = page.locator('.skuup-announcement-editor-panel');
      const scrollTop = await panel.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
        return element.scrollTop;
      });
      expect(scrollTop).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)).toBe(0);
      await expect(event.getByText(language === 'fr' ? 'Aucune date de fin' : 'No end date')).toBeInViewport();
      await page.screenshot({ path: testInfo.outputPath(`announcement-history-${language}-bottom.png`), fullPage: false });
    }
  });
}

test('un événement historique de création ne montre que ses faits stockés', async ({ page }) => {
  const events: HistoryEvent[] = [{
    id: 'legacy-create-fixture',
    action: 'ANNOUNCEMENT_CREATED',
    metadata: { titre: 'Titre historique', status: 'DRAFT', actif: false },
    actorId: 'private-actor-id-fixture',
    createdAt: '2026-12-01T10:00:00.000Z',
  }];
  await openArchivedAnnouncement(page, events);
  await page.getByRole('tab', { name: 'Historique' }).click();

  const event = page.locator('.skuup-admin-timeline > ol > li').filter({ hasText: 'Annonce créée' });
  await expect(event).toContainText('Informations enregistrées');
  await expect(event).toContainText('Titre historique');
  await expect(event).toContainText('Brouillon');
  await expect(event).toContainText('Non');
  await expect(event).toContainText('Administrateur');
  await expect(event).not.toContainText('private-actor-id-fixture');
  await expect(event).not.toContainText('Message');
  await expect(event).not.toContainText('Début de publication');
});

test('la restauration utilise le dernier événement d’archive du journal mocké', async ({ page }) => {
  const events: HistoryEvent[] = [
    {
      id: 'history-archive-qa',
      action: 'ANNOUNCEMENT_ARCHIVED',
      metadata: {},
      actorId: 'admin-fixture',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ];
  const restoreCalls = await openArchivedAnnouncement(page, events);
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();
  await page.getByRole('tab', { name: 'Historique' }).click();
  await expect(page.getByText('Annonce archivée', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Édition' }).click();
  await page.getByRole('button', { name: 'Restaurer' }).click();
  await expect.poll(() => restoreCalls.length).toBe(1);
  expect(restoreCalls).toEqual(['POST /admin/announcements/announcement-history-qa/restore/history-archive-qa']);
  await expect(page.getByRole('button', { name: 'Archiver' })).toBeVisible();
});
