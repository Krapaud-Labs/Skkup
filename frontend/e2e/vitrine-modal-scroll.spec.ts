import { expect, test } from '@playwright/test';

const viewports = [
  { name: 'desktop-short', width: 1920, height: 953 },
  { name: 'mobile-short', width: 390, height: 640 },
];

for (const viewport of viewports) {
  test(`les modales de la vitrine défilent au viewport ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => window.localStorage.setItem('skkup-language', 'fr'));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.skkupLanguageReady === 'fr');

    await page.locator('footer').getByRole('link', { name: 'FAQ' }).click();
    const faqDialog = page.getByRole('dialog', { name: 'FAQ' });
    await expect(faqDialog).toBeVisible();
    const questionList = faqDialog.locator('.skuup-faq-questions');
    await questionList.evaluate((list) => {
      for (let index = 0; index < 16; index += 1) {
        const card = document.createElement('article');
        card.className = 'skuup-faq-card';
        const title = document.createElement('h2');
        title.textContent = `Question de test ${index + 1}`;
        const answer = document.createElement('p');
        answer.textContent = 'Réponse de test avec assez de contenu pour vérifier le défilement dans la liste.';
        card.append(title, answer);
        list.append(card);
      }
    });

    const faqFrameBefore = await faqDialog.boundingBox();
    const pageScrollBeforeFaq = await page.evaluate(() => window.scrollY);
    await questionList.evaluate((list) => list.scrollTo(0, 0));
    const questionListBox = await questionList.boundingBox();
    expect(questionListBox).not.toBeNull();
    await page.mouse.move(questionListBox!.x + 30, questionListBox!.y + Math.min(questionListBox!.height / 2, 60));
    await page.mouse.wheel(0, 600);
    await expect.poll(() => questionList.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
    expect(await faqDialog.evaluate((dialog) => dialog.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollBeforeFaq);
    expect(await faqDialog.boundingBox()).toEqual(faqFrameBefore);

    await faqDialog.getByRole('button', { name: 'Fermer' }).click();
    await expect(faqDialog).toHaveCount(0);
    await page.locator('footer').getByRole('button', { name: 'Règlement' }).click();
    const rulesDialog = page.getByRole('dialog', { name: 'Règlement des récompenses' });
    await expect(rulesDialog).toBeVisible();
    const rulesContent = rulesDialog.locator('.skuup-vitrine-rules-content');
    const rulesFrameBefore = await rulesDialog.boundingBox();
    const rulesGeometry = await rulesContent.evaluate((content) => ({
      clientHeight: content.clientHeight,
      scrollHeight: content.scrollHeight,
    }));
    expect(rulesGeometry.scrollHeight).toBeGreaterThan(rulesGeometry.clientHeight);
    const rulesContentBox = await rulesContent.boundingBox();
    expect(rulesContentBox).not.toBeNull();
    await page.mouse.move(rulesContentBox!.x + 30, rulesContentBox!.y + Math.min(rulesContentBox!.height / 2, 60));
    await rulesContent.evaluate((content) => content.scrollTo(0, 0));
    const pageScrollAtRulesTop = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, -700);
    await expect.poll(() => rulesContent.evaluate((content) => content.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollAtRulesTop);
    expect(await rulesDialog.evaluate((dialog) => dialog.scrollTop)).toBe(0);
    await page.mouse.wheel(0, 700);
    await expect.poll(() => rulesContent.evaluate((content) => content.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollAtRulesTop);
    expect(await rulesDialog.boundingBox()).toEqual(rulesFrameBefore);
    await expect(rulesDialog.getByRole('button', { name: 'Fermer le règlement' })).toBeVisible();
    await expect(rulesDialog.locator('footer').getByRole('button', { name: 'Fermer' })).toBeVisible();

    const maxScroll = await rulesContent.evaluate((content) => content.scrollHeight - content.clientHeight);
    const pageScrollBeforeRulesBottom = await page.evaluate(() => window.scrollY);
    for (let index = 0; index < 32; index += 1) {
      if (await rulesContent.evaluate((content) => content.scrollTop >= content.scrollHeight - content.clientHeight - 2)) break;
      await page.mouse.wheel(0, 1000);
    }
    await expect.poll(() => rulesContent.evaluate((content) => content.scrollTop)).toBeGreaterThanOrEqual(maxScroll - 2);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollBeforeRulesBottom);
    const pageScrollAtRulesBottom = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 800);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(pageScrollAtRulesBottom);
    await expect.poll(() => rulesContent.evaluate((content) => content.scrollTop)).toBeGreaterThanOrEqual(maxScroll - 2);
    expect(await rulesDialog.evaluate((dialog) => dialog.scrollTop)).toBe(0);
    expect(await rulesDialog.boundingBox()).toEqual(rulesFrameBefore);

    await rulesDialog.getByRole('button', { name: 'Fermer le règlement' }).click();
    await expect(rulesDialog).toHaveCount(0);
    const termsTrigger = page.locator('footer').getByRole('link', { name: 'Conditions générales d’utilisation' });
    await termsTrigger.click();
    await expect(page).toHaveURL(/\/\?modal=conditions-generales$/);
    const termsDialog = page.getByRole('dialog', { name: 'Conditions générales d’utilisation' });
    await expect(termsDialog).toBeVisible();
    const termsHeader = termsDialog.locator('header');
    const termsHeaderTitle = termsHeader.getByRole('heading', { level: 2, name: 'Conditions générales d’utilisation' });
    await expect(termsHeaderTitle).toBeVisible();
    await expect(termsDialog.locator('article h1')).toHaveCount(0);
    const termsHeaderBox = await termsHeader.boundingBox();
    const termsContent = termsDialog.locator('.skuup-violet-scrollbar');
    const termsGeometry = await termsContent.evaluate((content) => ({
      clientHeight: content.clientHeight,
      scrollHeight: content.scrollHeight,
    }));
    expect(termsGeometry.scrollHeight).toBeGreaterThan(termsGeometry.clientHeight);
    const termsContentBox = await termsContent.boundingBox();
    expect(termsContentBox).not.toBeNull();
    await page.mouse.move(termsContentBox!.x + 30, termsContentBox!.y + Math.min(termsContentBox!.height / 2, 60));
    await termsContent.evaluate((content) => content.scrollTo(0, 0));
    const pageScrollAtTermsTop = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, -700);
    await expect.poll(() => termsContent.evaluate((content) => content.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollAtTermsTop);
    expect(await termsDialog.evaluate((dialog) => dialog.scrollTop)).toBe(0);

    await page.mouse.wheel(0, 700);
    await expect.poll(() => termsContent.evaluate((content) => content.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollAtTermsTop);
    const termsMaxScroll = await termsContent.evaluate((content) => content.scrollHeight - content.clientHeight);
    const pageScrollBeforeTermsBottom = await page.evaluate(() => window.scrollY);
    for (let index = 0; index < 32; index += 1) {
      if (await termsContent.evaluate((content) => content.scrollTop >= content.scrollHeight - content.clientHeight - 2)) break;
      await page.mouse.wheel(0, 1000);
    }
    await expect.poll(() => termsContent.evaluate((content) => content.scrollTop)).toBeGreaterThanOrEqual(termsMaxScroll - 2);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollBeforeTermsBottom);
    const pageScrollAtTermsBottom = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 800);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(pageScrollAtTermsBottom);
    await expect.poll(() => termsContent.evaluate((content) => content.scrollTop)).toBeGreaterThanOrEqual(termsMaxScroll - 2);
    expect(await termsHeader.boundingBox()).toEqual(termsHeaderBox);
    expect(await termsDialog.evaluate((dialog) => dialog.scrollTop)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(termsDialog).toHaveCount(0);
    await expect(termsTrigger).toBeFocused();
  });
}
