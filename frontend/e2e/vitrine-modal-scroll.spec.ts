import { expect, test } from '@playwright/test';

const viewports = [
  { name: 'desktop-short', width: 1920, height: 953 },
  { name: 'mobile-short', width: 390, height: 640 },
];

for (const viewport of viewports) {
  test(`les modales de la vitrine défilent au viewport ${viewport.name}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Ce parcours valide la molette Chrome aux tailles de viewport ciblées.');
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
    await page.mouse.wheel(0, 700);
    await expect.poll(() => rulesContent.evaluate((content) => content.scrollTop)).toBeGreaterThan(0);
    expect(await rulesDialog.boundingBox()).toEqual(rulesFrameBefore);
    await expect(rulesDialog.getByRole('button', { name: 'Fermer le règlement' })).toBeVisible();
    await expect(rulesDialog.locator('footer').getByRole('button', { name: 'Fermer' })).toBeVisible();

    const maxScroll = await rulesContent.evaluate((content) => content.scrollHeight - content.clientHeight);
    for (let index = 0; index < 32; index += 1) {
      if (await rulesContent.evaluate((content) => content.scrollTop >= content.scrollHeight - content.clientHeight - 2)) break;
      await page.mouse.wheel(0, 1000);
    }
    await expect.poll(() => rulesContent.evaluate((content) => content.scrollTop)).toBeGreaterThanOrEqual(maxScroll - 2);
    expect(await rulesDialog.boundingBox()).toEqual(rulesFrameBefore);
  });
}
