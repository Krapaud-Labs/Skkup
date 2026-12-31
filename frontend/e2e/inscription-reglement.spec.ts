import { expect, test } from '@playwright/test';

async function mockSession(page: import('@playwright/test').Page, session: { authentifie: boolean }) {
  await page.route('**/auth/session', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session.authentifie
      ? { authentifie: true, profil: { id: 'qa-inscription', pseudo: 'qa-inscription', email: 'qa-inscription@example.test', role: 'VIEWER', soldePoints: 0, streakActuel: 0, streakMax: 0, derniereVisiteAt: null } }
      : { authentifie: false, profil: null }) });
  });
  await page.route('**/me', async (route) => {
    if (!session.authentifie) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Non authentifié' }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'qa-inscription',
        pseudo: 'qa-inscription',
        email: 'qa-inscription@example.test',
        role: 'VIEWER',
        soldePoints: 0,
        streakActuel: 0,
        streakMax: 0,
        derniereVisiteAt: null,
      }),
    });
  });
}

async function mockRegistration(page: import('@playwright/test').Page, bodies: unknown[], session: { authentifie: boolean }, emailSent: boolean) {
  await page.route('**/auth/register', async (route) => {
    bodies.push(JSON.parse(route.request().postData() ?? '{}'));
    session.authentifie = true;
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ pseudo: 'qa-inscription', emailVerificationSent: emailSent }) });
  });
}

async function fillValidForm(page: import('@playwright/test').Page) {
  await page.getByLabel(/Pseudo|Username/).fill('qa-inscription');
  await page.getByLabel(/Adresse email|Email address/).fill('qa-inscription@example.test');
  await page.getByLabel(/Mot de passe|Password$/).fill('MotDePasseQA2026!');
  await page.getByLabel(/Confirmer le mot de passe|Confirm password/).fill('MotDePasseQA2026!');
}

for (const viewport of [
  { name: 'desktop-1280', width: 1280, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]) {
  for (const locale of ['fr', 'en'] as const) {
    for (const emailSent of [true, false]) test(`inscription avec règlement et modal de vérification ${viewport.name} ${locale} (emailSent=${emailSent})`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript((language) => window.localStorage.setItem('skkup-language', language), locale);
    const session = { authentifie: false };
    await mockSession(page, session);
    const registrationBodies: unknown[] = [];
    await mockRegistration(page, registrationBodies, session, emailSent);
    const resendSent = !emailSent;
    await page.route('**/auth/email-verification/resend', async (route) => {
      await route.fulfill({ status: 202, contentType: 'application/json', body: JSON.stringify({ message: 'La demande a été traitée.', emailSent: resendSent }) });
    });
    await page.goto('/inscription', { waitUntil: 'domcontentloaded' });

    const modal = page.getByRole('dialog', { name: /documents légaux|legal documents/i });
    await expect(modal).toBeVisible();
    await expect(page.locator('form')).toHaveCount(0);

    const cguTab = modal.getByRole('tab', { name: /CGU|terms of use/i });
    const reglementTab = modal.getByRole('tab', { name: /règlement|rewards rules/i });
    await expect(reglementTab).toHaveAttribute('aria-selected', 'true');
    await expect(modal.getByRole('heading', { name: '1. Qui peut participer ?' })).toBeVisible();
    await expect(modal.getByRole('link', { name: /version conservée|preserved version/i })).toHaveCount(0);
    await expect(modal.locator('iframe')).toHaveCount(0);
    await expect.poll(async () => {
      await cguTab.click();
      return cguTab.getAttribute('aria-selected');
    }).toBe('true');
    await expect(modal.getByRole('heading', { name: '13. Réclamations et recours' })).toBeVisible();
    await expect(modal.getByRole('link', { name: /version conservée|preserved version/i })).toHaveCount(0);
    await reglementTab.click();

    const acceptation = page.getByRole('checkbox', { name: /règlement des récompenses|rewards rules/i });
    const acceptationCgu = page.getByRole('checkbox', { name: /conditions générales d’utilisation|terms of use/i });
    const attestation = page.getByRole('checkbox', { name: /18 ans révolus|at least 18 years old/i });
    await expect(modal.getByRole('link', { name: /politique de confidentialité|privacy policy/i })).toHaveAttribute('href', '/confidentialite');
    const privacyLink = modal.getByRole('link', { name: /politique de confidentialité|privacy policy/i });
    await expect(privacyLink).not.toHaveAttribute('target', '_blank');
    await expect(privacyLink).toHaveAttribute('aria-haspopup', 'dialog');
    await privacyLink.click();
    const privacyDialog = page.getByRole('dialog', { name: /politique de confidentialité|privacy policy/i });
    await expect(privacyDialog).toBeVisible();
    await expect(page).toHaveURL(/\/confidentialite$/);
    await privacyDialog.getByRole('button', { name: /^(Fermer|Close)$/ }).click();
    await expect(privacyDialog).toHaveCount(0);
    await expect(modal).toBeVisible();
    await expect(acceptation).toBeVisible();
    await expect(acceptationCgu).toBeVisible();
    await expect(attestation).toBeVisible();
    await expect(modal.getByRole('checkbox')).toHaveCount(3);
    const continuer = page.getByRole('button', { name: /accepte les deux textes|accept both documents/i });
    await expect(continuer).toBeDisabled();

    await acceptation.focus();
    await expect(acceptation).toBeFocused();
    await acceptation.click();
    await expect(acceptation).toBeChecked();
    await expect(attestation).not.toBeChecked();
    await expect(continuer).toBeDisabled();
    await acceptationCgu.focus();
    await acceptationCgu.click();
    await expect(acceptationCgu).toBeChecked();
    await expect(continuer).toBeDisabled();
    await attestation.focus();
    await expect(attestation).toBeFocused();
    await attestation.click();
    await expect(attestation).toBeChecked();
    await expect(continuer).toBeEnabled();
    await continuer.click();
    await expect(modal).toBeHidden();
    await expect(page.locator('form')).toBeVisible();

    await fillValidForm(page);
    await page.getByRole('button', { name: /Je crée mon compte|Create my account/ }).click();
    await expect(page).toHaveURL(/\/inscription$/);
    const verification = page.getByRole('dialog', { name: /Vérifier ton adresse e-mail|Verify your email address/ });
    await expect(verification).toBeVisible();
    await expect(verification.getByRole('heading', { name: /Vérifier l’adresse e-mail|Verify your email address/ })).toBeVisible();
    await expect(verification.getByRole('status')).toContainText(emailSent
      ? /acceptée par le service d’envoi|sending service accepted/i
      : /n’a pas pu être envoyé|could not be sent/i);
    await verification.getByRole('button', { name: /Renvoyer le lien|Resend link/ }).click();
    await expect(verification.getByRole('status')).toContainText(resendSent
      ? /acceptée par le service d’envoi|sending service accepted/i
      : /n’a pas pu être envoyé|could not be sent/i);
    await verification.getByRole('button', { name: /Fermer|Close/ }).click();
    await expect(verification).toBeHidden();
    await expect(page.getByRole('button', { name: /Ouvrir la vérification e-mail|Open email verification/ })).toBeVisible();
    await page.getByRole('button', { name: /Ouvrir la vérification e-mail|Open email verification/ }).click();
    await expect(verification).toBeVisible();
    await expect(verification.getByRole('status')).toContainText(resendSent
      ? /acceptée par le service d’envoi|sending service accepted/i
      : /n’a pas pu être envoyé|could not be sent/i);
    expect(registrationBodies).toEqual([{ email: 'qa-inscription@example.test', motDePasse: 'MotDePasseQA2026!', pseudo: 'qa-inscription', accepteCgu: true, accepteReglement: true, attesteMajoriteResidence: true }]);
    });
  }
}

for (const viewport of [
  { name: 'compact-390x640', width: 390, height: 640, minimumReadingHeight: 150 },
  { name: 'compact-320x360', width: 320, height: 360, minimumReadingHeight: 64 },
]) {
  test(`la modale légale garde une zone de lecture et les contrôles accessibles ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => window.localStorage.setItem('skkup-language', 'fr'));
    await mockSession(page, { authentifie: false });
    await page.goto('/inscription', { waitUntil: 'domcontentloaded' });

    const modal = page.getByRole('dialog', { name: /documents légaux/i });
    const panel = modal.locator('#legal-document-panel');
    await expect(modal).toBeVisible();
    await expect(panel.getByRole('heading', { name: '1. Qui peut participer ?' })).toBeVisible();

    const geometry = await modal.evaluate((dialog) => {
      const panelElement = dialog.querySelector<HTMLElement>('#legal-document-panel');
      return {
        dialogClientHeight: dialog.clientHeight,
        dialogScrollHeight: dialog.scrollHeight,
        dialogScrollTop: dialog.scrollTop,
        panelClientHeight: panelElement?.clientHeight ?? 0,
        panelScrollHeight: panelElement?.scrollHeight ?? 0,
      };
    });
    expect(geometry.dialogScrollHeight - geometry.dialogClientHeight).toBeLessThanOrEqual(1);
    expect(geometry.dialogScrollTop).toBe(0);
    expect(geometry.panelClientHeight).toBeGreaterThanOrEqual(viewport.minimumReadingHeight);
    expect(geometry.panelScrollHeight).toBeGreaterThan(geometry.panelClientHeight);

    const rulesCheckbox = modal.getByRole('checkbox', { name: /règlement des récompenses/i });
    const cguCheckbox = modal.getByRole('checkbox', { name: /conditions générales d’utilisation/i });
    const attestation = modal.getByRole('checkbox', { name: /18 ans révolus/i });
    const continueButton = modal.getByRole('button', { name: /accepte les deux textes et je continue/i });
    const refuseButton = modal.getByRole('button', { name: /refuser et retourner à la vitrine/i });
    await expect(rulesCheckbox, 'The legal modal completes its initial focus before the controls are traversed').toBeFocused();
    for (const control of [rulesCheckbox, cguCheckbox, attestation, refuseButton]) {
      await expect(control).toBeVisible();
      await control.focus();
      await expect(control).toBeFocused();
    }
    await expect(continueButton).toBeVisible();
    await expect(continueButton).toBeDisabled();
    await panel.evaluate((element) => element.scrollTo(0, 0));
    const panelBox = await panel.boundingBox();
    expect(panelBox).not.toBeNull();
    await page.mouse.move(panelBox!.x + 20, panelBox!.y + Math.min(panelBox!.height / 2, 20));
    await page.mouse.wheel(0, 400);
    await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await modal.evaluate((dialog) => dialog.scrollTop)).toBe(0);
  });
}
