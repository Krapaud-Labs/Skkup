import type { TransactionalMailMessage } from './transactional-mail.port';
import { DOCUMENTS_LEGAUX_INSCRIPTION } from '../auth/legal-documents';

const LOGO_URL =
  'https://skkup.fr/assets/brand/logos/skkup-wordmark-transparent.png';
const CHROME_WEB_STORE_URL =
  'https://chromewebstore.google.com/detail/skkup/ajececidgjfpacommefhibbcfoakopil?hl=fr&utm_source=ext_sidebar';
const ORIGINE_PUBLIQUE = 'https://skkup.fr';
const LEGAL_DOCUMENT_URLS = {
  cgu: `${ORIGINE_PUBLIQUE}${DOCUMENTS_LEGAUX_INSCRIPTION.cgu.path}`,
  reglement: `${ORIGINE_PUBLIQUE}${DOCUMENTS_LEGAUX_INSCRIPTION.reglement.path}`,
} as const;

export interface ConfirmationDocumentsLegaux {
  cguVersion: string | null;
  cguAcceptedAt: Date | null;
  reglementVersion: string | null;
  reglementAcceptedAt: Date | null;
}

function echapperHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!,
  );
}

export function creerEmailBienvenue(
  to: string,
  pseudo: string,
  documentsLegaux?: ConfirmationDocumentsLegaux,
): TransactionalMailMessage {
  const pseudoSecurise = pseudo.trim() || 'membre';
  const pseudoHtml = echapperHtml(pseudoSecurise);
  const acceptationComplete = Boolean(
    documentsLegaux?.cguVersion &&
    documentsLegaux.cguAcceptedAt &&
    documentsLegaux.reglementVersion &&
    documentsLegaux.reglementAcceptedAt,
  );
  const dateAcceptation =
    acceptationComplete && documentsLegaux?.cguAcceptedAt
      ? new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Europe/Paris',
        }).format(documentsLegaux.cguAcceptedAt)
      : null;
  const confirmationLegaleTexte = dateAcceptation
    ? `
Documents acceptés à l’inscription le ${dateAcceptation} :
Conditions générales d’utilisation, version du 26 décembre 2026 : ${LEGAL_DOCUMENT_URLS.cgu}
Règlement des récompenses, version du 26 décembre 2026 : ${LEGAL_DOCUMENT_URLS.reglement}`
    : '';
  const confirmationLegaleHtml = dateAcceptation
    ? `<p style="margin:20px 0 6px;font-weight:bold;">Confirmation des documents acceptés</p><p style="margin:0 0 6px;">Les conditions générales d’utilisation et le règlement des récompenses ont été acceptés à l’inscription le ${echapperHtml(dateAcceptation)}.</p><p style="margin:0 0 4px;"><a href="${LEGAL_DOCUMENT_URLS.cgu}" style="color:#6428a8;">Conditions générales d’utilisation, version du 26 décembre 2026</a></p><p style="margin:0 0 14px;"><a href="${LEGAL_DOCUMENT_URLS.reglement}" style="color:#6428a8;">Règlement des récompenses, version du 26 décembre 2026</a></p>`
    : '';
  const text = `Bonjour ${pseudoSecurise},
Ton inscription est confirmée !

Toute l’équipe SKKUP est ravie de t’accueillir au sein de sa communauté et de partager avec toi une nouvelle façon de profiter du streaming.

Ton temps de visionnage est désormais récompensé.

Pour commencer à cumuler tes premiers points, quelques étapes suffisent :
01 Installe gratuitement l’extension SKKUP depuis le Chrome Web Store. ${CHROME_WEB_STORE_URL}
02 Associe l’extension à ton compte SKKUP sur https://skkup.fr
03 Profite de tes streams préférés sur Twitch ou Kick en conservant l’onglet de visionnage actif.

Pense également à te connecter chaque jour pour bénéficier de tes bonus quotidiens, entretenir ta série de connexions et profiter de tes cartes à gratter.

Au fil de tes visionnages, accumule des points pour accéder aux récompenses de notre boutique et tenter ta chance lors de nos futurs tirages au sort.

L’aventure ne fait que commencer !
Toute l’équipe SKKUP te souhaite bonne chance et un excellent visionnage.

À très vite sur skkup.fr

L’équipe SKKUP
Regarder, c’est déjà gagné.

100 % gratuit • Sans achat • Simple et transparent`;
  const textWithLegalConfirmation = `${text}${confirmationLegaleTexte}`;
  const html = `<!doctype html>
<html lang="fr"><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#ffffff;color:#292333;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#ffffff;"><tr><td align="center">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;">
<tr><td align="left" style="padding:18px 32px 8px;"><a href="https://skkup.fr"><img src="${LOGO_URL}" width="123" height="45" alt="Logo SKKUP" style="display:block;width:123px;max-width:100%;height:auto;border:0;"></a></td></tr>
<tr><td style="padding:12px 32px 28px;font-size:14px;line-height:1.65;">
<p style="margin:0 0 8px;">Bonjour ${pseudoHtml},</p><h2 style="margin:0 0 12px;color:#6428a8;font-size:20px;">Ton inscription est confirmée !</h2>
<p style="margin:0 0 20px;">Toute l’équipe SKKUP est ravie de t’accueillir au sein de sa communauté et de partager avec toi une nouvelle façon de profiter du streaming.</p>
<p style="margin:0 0 8px;color:#6428a8;"><strong>Ton temps de visionnage est désormais récompensé.</strong></p><p style="margin:0 0 12px;">Pour commencer à cumuler tes premiers points, quelques étapes suffisent :</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px;">
<tr><td valign="top" width="24" style="padding:5px 4px 5px 0;color:#6428a8;font-size:16px;font-weight:bold;">01</td><td style="padding:5px 0;"><a href="${CHROME_WEB_STORE_URL}" style="color:#6428a8;">Installe gratuitement l’extension SKKUP depuis le Chrome Web Store.</a></td></tr>
<tr><td valign="top" width="24" style="padding:5px 4px 5px 0;color:#6428a8;font-size:16px;font-weight:bold;">02</td><td style="padding:5px 0;">Associe l’extension à ton compte SKKUP sur <a href="https://skkup.fr" style="color:#6428a8;">skkup.fr</a>.</td></tr>
<tr><td valign="top" width="24" style="padding:5px 4px 5px 0;color:#6428a8;font-size:16px;font-weight:bold;">03</td><td style="padding:5px 0;">Profite de tes streams préférés sur Twitch ou Kick en conservant l’onglet de visionnage actif.</td></tr></table>
<p style="margin:0 0 10px;">Pense également à te connecter chaque jour pour bénéficier de tes bonus quotidiens, entretenir ta série de connexions et profiter de tes cartes à gratter.</p>
<p style="margin:0 0 12px;">Au fil de tes visionnages, accumule des points pour accéder aux récompenses de notre boutique et tenter ta chance lors de nos futurs tirages au sort.</p>
<h2 style="margin:0 0 6px;color:#6428a8;font-size:18px;">L’aventure ne fait que commencer&nbsp;!</h2><p style="margin:0 0 12px;">Toute l’équipe SKKUP te souhaite bonne chance et un excellent visionnage.</p>
<p style="margin:0 0 12px;">À très vite sur <a href="https://skkup.fr" style="color:#6428a8;">skkup.fr</a></p><p style="margin:0;font-weight:bold;">L’équipe SKKUP</p><p style="margin:0;color:#6d6675;font-style:italic;">Regarder, c’est déjà gagné.</p>
</td></tr><tr><td style="padding:0 32px 12px;font-size:14px;line-height:1.65;">${confirmationLegaleHtml}</td></tr><tr><td align="center" style="padding:14px 24px;color:#6d6675;font-size:13px;text-align:center;">100 % gratuit &bull; Sans achat &bull; Simple et transparent</td></tr></table></td></tr></table></body></html>`;
  return {
    to,
    subject: 'Bienvenue sur SKKUP : ton aventure commence ici !',
    text: textWithLegalConfirmation,
    html,
  };
}
