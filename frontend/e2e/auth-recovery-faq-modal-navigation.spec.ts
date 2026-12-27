import { expect, test, type Page } from '@playwright/test';

async function prepareRoute(page: Page, url: string, locale: 'fr' | 'en' = 'fr') {
  await page.addInitScript((storedLocale) => {
    if (storedLocale) window.localStorage.setItem('skkup-language', storedLocale);
  }, locale);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((expectedLocale) => document.documentElement.dataset.skkupLanguageReady === expectedLocale, locale);
}

test('le dialogue de récupération s’ouvre en place et se ferme sans navigation', async ({ page }, testInfo) => {
  await prepareRoute(page, '/connexion');
  const resetTrigger = page.getByRole('button', { name: 'Mot de passe oublié ?' });
  await resetTrigger.click();
  await expect(page).toHaveURL(/\/connexion$/);
  const resetDialog = page.getByRole('dialog', { name: 'Mot de passe oublié' });
  await expect(resetDialog).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(resetDialog).toHaveClass(/skuup-public-route-modal--compact/);
  await expect(resetDialog.locator('.skuup-reset-dialog-content')).toBeVisible();
  await expect(resetDialog.locator('.skuup-card')).toHaveCount(0);
  await expect(resetDialog.locator('.skuup-vitrine--dialog-reset')).toHaveCSS('min-height', '0px');
  const viewport = page.viewportSize();
  const dimensions = await resetDialog.evaluate((element) => {
    const { x, y, width, height, right, bottom } = element.getBoundingClientRect();
    return { x, y, width, height, right, bottom, documentWidth: document.documentElement.scrollWidth };
  });
  expect(viewport).not.toBeNull();
  expect(dimensions.height).toBeLessThan((viewport?.height ?? 0) * 0.8);
  expect(dimensions.x).toBeGreaterThanOrEqual(0);
  expect(dimensions.right).toBeLessThanOrEqual(viewport?.width ?? 0);
  expect(dimensions.documentWidth).toBeLessThanOrEqual(viewport?.width ?? 0);
  await resetDialog.screenshot({ path: testInfo.outputPath('forgot-password-modal.png') });
  await expect(page.getByRole('main')).toHaveCount(1);
  const resetHeading = page.getByRole('heading', { name: 'Mot de passe oublié', exact: true });
  await expect(resetHeading).toHaveCount(1);
  await expect(resetDialog.getByRole('heading', { name: 'Mot de passe oublié', exact: true })).toHaveCount(1);

  await page.getByRole('link', { name: 'Retour à la connexion' }).click();
  await expect(page).toHaveURL(/\/connexion$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(resetTrigger).toBeFocused();

  await resetTrigger.click();
  await expect(page.getByRole('dialog', { name: 'Mot de passe oublié' })).toBeVisible();

  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(page).toHaveURL(/\/connexion$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(resetTrigger).toBeVisible();
  await expect(resetTrigger).toBeFocused();
});

test('garde le titre du reset visible en viewport court et standard', async ({ page }, testInfo) => {
  for (const viewport of [{ width: 320, height: 360 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await prepareRoute(page, '/connexion');
    await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
    const dialog = page.getByRole('dialog', { name: 'Mot de passe oublié' });
    const heading = dialog.getByRole('heading', { name: 'Mot de passe oublié', exact: true });
    await expect(heading).toBeVisible();
    const geometry = await dialog.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const headingRect = element.querySelector('h1')!.getBoundingClientRect();
      const layout = element.querySelector('.skuup-mail-page--dialog-reset')!;
      return {
        dialogTop: rect.top,
        headingTop: headingRect.top,
        headingBottom: headingRect.bottom,
        dialogBottom: rect.bottom,
        alignItems: getComputedStyle(layout).alignItems,
        dialogScrollHeight: element.scrollHeight,
        dialogClientHeight: element.clientHeight,
      };
    });
    expect(geometry.alignItems).toBe('flex-start');
    expect(geometry.headingTop).toBeGreaterThanOrEqual(geometry.dialogTop + 16);
    expect(geometry.headingBottom).toBeLessThan(geometry.dialogBottom);
    console.log(`RESET_GEOMETRY ${viewport.width}x${viewport.height} ${JSON.stringify(geometry)}`);
    if (viewport.height === 360) {
      expect(geometry.dialogScrollHeight).toBeGreaterThan(geometry.dialogClientHeight);
      const continueButton = dialog.getByRole('button', { name: 'Continuer' });
      await continueButton.scrollIntoViewIfNeeded();
      await expect(continueButton).toBeInViewport();
      expect(await dialog.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await dialog.evaluate((element) => { element.scrollTop = 0; });
    }
    await dialog.screenshot({ path: testInfo.outputPath(`forgot-password-${viewport.width}x${viewport.height}.png`) });
    await page.getByRole('button', { name: 'Fermer' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('PopupAuth reste utilisable à 320×360 au-dessus du reset et Escape ferme seulement le popup', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 360 });
  await page.route('**/auth/password-reset/request', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await prepareRoute(page, '/connexion');
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();

  const resetDialog = page.getByRole('dialog', { name: 'Mot de passe oublié' });
  await expect(resetDialog).toBeVisible();
  await resetDialog.locator('#email').fill('qa-local@example.test');
  const submit = resetDialog.getByRole('button', { name: 'Continuer' });
  await submit.click();

  const popup = page.getByRole('alertdialog', { name: 'Action impossible' });
  await expect(popup).toBeVisible();
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(2);
  const popupGeometry = await popup.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, height: rect.height, viewportHeight: window.innerHeight };
  });
  expect(popupGeometry.top).toBeGreaterThanOrEqual(0);
  expect(popupGeometry.bottom).toBeLessThanOrEqual(popupGeometry.viewportHeight);
  await popup.screenshot({ path: testInfo.outputPath('popup-auth-nested-320x360.png') });

  const popupButton = popup.getByRole('button', { name: 'Compris' });
  await expect(popupButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(popupButton).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(popup).toHaveCount(0);
  await expect(resetDialog).toBeVisible();
  await expect(submit).toBeFocused();
});

test('FAQ se ferme vers l’accueil et suit Précédent/Suivant', async ({ page }) => {
  await prepareRoute(page, '/', 'fr');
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

test('confidentialité ouvre sa modale depuis la vitrine et l’URL directe redirige vers cette modale', async ({ page }) => {
  await prepareRoute(page, '/', 'fr');
  const privacyTrigger = page.locator('footer').getByRole('link', { name: 'Confidentialité' });
  await privacyTrigger.click();
  await expect(page).toHaveURL(/\/confidentialite$/);
  await expect(page.getByRole('dialog', { name: 'Politique de confidentialité' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(privacyTrigger).toBeFocused();
  await page.goForward();
  await expect(page.getByRole('dialog', { name: 'Politique de confidentialité' })).toBeVisible();

  await page.goto('/confidentialite', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/?modal=confidentialite$/);
  await expect(page.getByRole('dialog', { name: 'Politique de confidentialité' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Politique de confidentialité' })).toBeVisible();
});

test('la modale confidentialité ne contient pas de lien vers les pages juridiques masquées', async ({ page }, testInfo) => {
  await prepareRoute(page, '/', 'fr');
  await page.locator('footer').getByRole('link', { name: 'Confidentialité' }).click();
  const privacyDialog = page.getByRole('dialog', { name: 'Politique de confidentialité' });
  await expect(privacyDialog).toBeVisible();
  await expect(privacyDialog.getByRole('heading', { name: 'Politique de confidentialité' })).toBeVisible();
  await expect(privacyDialog.getByRole('link', { name: /règlement|conditions générales/i })).toHaveCount(0);
  await expect(privacyDialog.locator('a[href="/reglement"], a[href="/conditions-generales"]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('privacy-modal.png'), fullPage: true });
});

test('les URL FAQ et récupération redirigent vers leur modale sur la surface hôte', async ({ page }) => {
  await page.goto('/faq', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/?modal=faq$/);
  await expect(page.getByRole('dialog', { name: 'FAQ' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Questions fréquentes' })).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/?modal=faq$/);
  await expect(page.getByRole('dialog', { name: 'FAQ' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);

  await page.goto('/mot-de-passe-oublie', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/connexion\?modal=mot-de-passe-oublie$/);
  await expect(page.getByRole('dialog', { name: 'Mot de passe oublié' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/connexion\?modal=mot-de-passe-oublie$/);
  await expect(page.getByRole('dialog', { name: 'Mot de passe oublié' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
});

test('les modales FAQ et récupération suivent la langue anglaise, y compris à 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await prepareRoute(page, '/', 'en');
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
    questions: dialog.querySelector<HTMLElement>('.skuup-faq-questions') && {
      clientHeight: dialog.querySelector<HTMLElement>('.skuup-faq-questions')!.clientHeight,
      scrollHeight: dialog.querySelector<HTMLElement>('.skuup-faq-questions')!.scrollHeight,
    },
  }));
  expect(geometry.dialogWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight);
  expect(geometry.questions).not.toBeNull();
  expect(geometry.questions!.scrollHeight).toBeGreaterThan(geometry.questions!.clientHeight);
  await faqDialog.locator('.skuup-faq-questions').evaluate((questions) => { questions.scrollTop = 100; });
  expect(await faqDialog.locator('.skuup-faq-questions').evaluate((questions) => questions.scrollTop)).toBeGreaterThan(0);

  await prepareRoute(page, '/connexion', 'en');
  await page.setViewportSize({ width: 320, height: 360 });
  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/connexion$/);
  const resetDialog = page.getByRole('dialog', { name: 'Forgot password' });
  await expect(resetDialog).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
  const resetGeometry = await resetDialog.evaluate((dialog) => ({
    dialogWidth: dialog.getBoundingClientRect().width,
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    clientHeight: dialog.clientHeight,
    scrollHeight: dialog.scrollHeight,
  }));
  expect(resetGeometry.dialogWidth).toBeLessThanOrEqual(resetGeometry.viewportWidth);
  expect(resetGeometry.documentWidth).toBeLessThanOrEqual(resetGeometry.viewportWidth);
  expect(resetGeometry.scrollHeight).toBeGreaterThan(resetGeometry.clientHeight);
  await resetDialog.evaluate((dialog) => { dialog.scrollTop = 40; });
  expect(await resetDialog.evaluate((dialog) => dialog.scrollTop)).toBeGreaterThan(0);
});
