import { expect, test, type Page } from '@playwright/test';

async function prepareHome(page: Page, locale?: 'fr' | 'en') {
  await page.addInitScript((storedLocale) => {
    if (storedLocale) window.localStorage.setItem('skkup-language', storedLocale);
    const target = window as Window & { __skkupLanguageReady?: boolean };
    target.__skkupLanguageReady = false;
    const expectedLocale = storedLocale ?? 'fr';
    const observer = new MutationObserver((records) => {
      if (
        records.some((record) => record.attributeName === 'lang')
        && document.documentElement.lang === expectedLocale
      ) {
        target.__skkupLanguageReady = true;
        observer.disconnect();
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }, locale);
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForFunction(() => (window as Window & { __skkupLanguageReady?: boolean }).__skkupLanguageReady === true);
}

test('le dialogue de récupération se ferme en revenant à la connexion', async ({ page }) => {
  await page.goto('/connexion', { waitUntil: 'domcontentloaded' });
  const resetTrigger = page.getByRole('link', { name: 'Mot de passe oublié ?' });
  await resetTrigger.click();
  await expect(page).toHaveURL(/\/mot-de-passe-oublie$/);
  await expect(page.getByRole('dialog', { name: 'Mot de passe oublié' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);

  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(page).toHaveURL(/\/connexion$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(resetTrigger).toBeVisible();
  await expect(resetTrigger).toBeFocused();
});

test('FAQ se ferme vers l’accueil et suit Précédent/Suivant', async ({ page }) => {
  await prepareHome(page, 'fr');
  const faqTrigger = page.locator('footer').getByRole('link', { name: 'FAQ' });
  await faqTrigger.click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.getByRole('dialog', { name: 'FAQ' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(faqTrigger).toBeFocused();
  await page.goForward();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.getByRole('dialog', { name: 'FAQ' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(faqTrigger).toBeVisible();
  await expect(faqTrigger).toBeFocused();
});

test('les URL FAQ et récupération gardent leurs pages complètes en accès direct et au rechargement', async ({ page }) => {
  await page.goto('/faq', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle('FAQ | Skkup');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Questions fréquentes' })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://skkup.fr/faq');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle('FAQ | Skkup');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://skkup.fr/faq');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

  await page.goto('/mot-de-passe-oublie', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle('Mot de passe oublié | Skkup');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Mot de passe oublié' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle('Mot de passe oublié | Skkup');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('les modales FAQ et récupération suivent la langue anglaise, y compris à 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await prepareHome(page, 'en');
  await page.locator('footer').getByRole('link', { name: 'FAQ' }).click();
  await expect(page).toHaveURL(/\/faq$/);

  const faqDialog = page.getByRole('dialog', { name: 'FAQ' });
  await expect(faqDialog).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frequently asked questions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What is Skkup?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
  const geometry = await faqDialog.evaluate((dialog) => ({
    dialogWidth: dialog.getBoundingClientRect().width,
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    clientHeight: dialog.clientHeight,
    scrollHeight: dialog.scrollHeight,
  }));
  expect(geometry.dialogWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
  await faqDialog.evaluate((dialog) => { dialog.scrollTop = 100; });
  expect(await faqDialog.evaluate((dialog) => dialog.scrollTop)).toBeGreaterThan(0);

  await page.goto('/connexion', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/mot-de-passe-oublie$/);
  await expect(page.getByRole('dialog', { name: 'Forgot password' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
});
