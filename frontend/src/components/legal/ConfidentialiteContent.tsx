"use client";

import Link from "next/link";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { lireContenuPublic, type ContenuPublic } from "@/lib/api";
import { useEffect, useState } from "react";
import { LegalSectionHeading } from "@/components/legal/LegalDocumentContent";

const copy = {
  fr: {
    kicker: "Protection des données", title: "Politique de confidentialité", intro: "Skkup protège les données nécessaires à votre compte, à vos points et à l'équité des tirages.", status: "Politique mise à jour le 23 décembre 2026", updated: "Organisateur : Mr PARIS Thomas, RCS Draguignan 109176792.", rules: "Lire le règlement du jeu", home: "Retour à l'accueil",
    sections: [["1. Responsable du traitement", ["Le service Skkup est organisé par Mr PARIS Thomas, entreprise individuelle, immatriculée au RCS de Draguignan sous le numéro 109176792. Pour toute question relative à vos données, contactez contact@skkup.fr.", "Cette page décrit les traitements nécessaires au fonctionnement du site, du compte utilisateur, de l'extension et des tirages. Les informations d'identification juridique de l'organisateur sont celles indiquées ci-dessus."]], ["2. Données collectées", ["Skkup applique un principe de minimisation. Selon votre utilisation, les catégories suivantes peuvent être traitées :"], ["Compte : adresse email, pseudo, mot de passe sous forme hachée et dates de création ou de mise à jour.", "Activité Skkup : sessions de visionnage, plateforme et identifiant public du contenu, durée validée, points, tickets et historique des opérations.", "Sécurité : journaux techniques, adresse IP et éléments de détection d'utilisation abusive, uniquement pour prévenir la fraude.", "Support et tirages : échanges avec le support et informations nécessaires à la notification ou à la livraison d'un lot.", "Extension : état d'appariement et signaux techniques de lecture. L'extension ne lit pas le contenu de vos pages au-delà des signaux nécessaires à la validation."]], ["3. Finalités et bases juridiques", ["Les données servent à créer et sécuriser votre compte, fournir les fonctionnalités demandées, comptabiliser les points, gérer les tickets et organiser les tirages. Ces traitements sont nécessaires à l'exécution du service demandé.", "Les mesures de sécurité et de lutte contre la fraude reposent sur l'intérêt légitime de protéger Skkup, ses utilisateurs et l'équité des tirages. Lorsque votre consentement est requis, il est recueilli séparément et peut être retiré à tout moment."]], ["4. Extension et services tiers", ["L'extension Skkup fonctionne avec les pages compatibles de Twitch, YouTube et Kick. Elle transmet uniquement les informations nécessaires à l'ouverture, au suivi et à la clôture d'une session validée.", "Skkup ne vend pas vos données et ne les utilise pas pour mesurer ou manipuler les audiences des plateformes tierces. Leurs conditions et politiques s'appliquent également lorsque vous les utilisez."]], ["5. Destinataires et conservation", ["Les données sont accessibles uniquement aux personnes habilitées et aux prestataires techniques nécessaires à l'hébergement, à la base de données, à l'envoi d'emails et à la sécurité.", "Les comptes sont considérés inactifs après 24 mois sans action volontaire; Skkup avertit l'utilisateur avant l'échéance, puis désactive et supprime ou anonymise les données non nécessaires. Ce délai est un choix de conservation de Skkup, pas une durée imposée directement à ce service par la CNIL. Le régime LCEN vise les fournisseurs d'accès et d'hébergement. La baseline ne l'étend pas aux données de compte Skkup : les viewers ne disposent pas de fonction de publication ou d'hébergement de contenu. Si une telle fonction est ajoutée, les durées applicables seront réévaluées. Cette analyse fonctionnelle n'est pas une validation juridique externe. Les jetons temporaires de vérification d'email, de changement d'email et de réinitialisation de mot de passe, ainsi que les états OAuth temporaires, sont supprimés 24 heures après expiration ou consommation. Les sessions d'authentification expirées ou révoquées et les appairages d'appareils expirés ou révoqués sont supprimés après 7 jours. Les détails de visionnage sont supprimés ou agrégés après 90 jours. Les participations non gagnantes sont supprimées ou anonymisées lorsque le tirage est terminé et que la date de tirage enregistrée ainsi que la création du ticket dépassent toutes deux 3 mois. Les détails des résultats et les listes de tickets sont consultables pendant 12 mois après publication; l'API les masque ensuite. Les preuves nécessaires restent conservées en interne. Aucun pseudo n'est publié par défaut. Le ledger de points et les commandes boutique sont détachés à la clôture du compte puis supprimés après 12 mois; les codes numériques suivent la même échéance. Les données nécessaires à la remise d'un lot sont conservées jusqu'à sa clôture effective, confirmée par un administrateur après le tirage. Douze mois après cette confirmation, les liens d'identité et le ticket sont supprimés; seules les empreintes agrégées du tirage sont conservées. Les signaux de fraude clôturés sont supprimés après 12 mois. Les journaux de sécurité sont conservés 12 mois glissants, sauf prolongation documentée pour un incident ou une obligation. Les événements d’administration de contenu et les versions remplacées sont conservés 365 jours, sauf gel requis pour un litige ou une obligation identifiée; les annonces archivées sont conservées 365 jours après leur archivage. Les contenus publiés ou encore nécessaires restent accessibles pendant leur usage. Après 365 jours, le lien entre un audit de tirage et l’administrateur est retiré; les empreintes nécessaires à la vérification du tirage restent conservées. Ces délais sont des choix standards de Skkup, sous réserve des durées imposées à des documents précis. Seuls les documents comptables effectivement soumis à l'obligation légale sont conservés 10 ans; cette durée ne s'étend pas aux points, tickets, sessions ou journaux. Les données faisant l'objet d'une contestation ou nécessaires à une obligation identifiée peuvent être isolées avec accès restreint jusqu'à son échéance."]], ["6. Vos droits", ["Vous pouvez demander l'accès, la rectification, l'effacement, la limitation ou l'opposition au traitement de vos données, ainsi que leur portabilité lorsque ce droit est applicable.", "Pour exercer vos droits, écrivez à contact@skkup.fr depuis l'adresse associée à votre compte. Une vérification proportionnée peut être demandée. Vous pouvez aussi saisir la CNIL."]], ["7. Sécurité et évolutions", ["Skkup met en œuvre des mesures adaptées : sessions protégées, mots de passe hachés, contrôle des accès, limitation des requêtes et journalisation des événements de sécurité. Aucun service en ligne ne peut garantir une sécurité absolue.", "Cette politique peut évoluer pour refléter une modification du service ou de la réglementation. Les changements importants sont signalés sur le site."]]],
  },
  en: {
    kicker: "Data protection", title: "Privacy policy", intro: "Skkup protects the data needed for your account, your points and fair draws.", status: "Privacy policy updated on 23 December 2026", updated: "Operator: Mr PARIS Thomas, RCS Draguignan 109176792.", rules: "Read the game rules", home: "Back to home",
    sections: [["1. Data controller", ["The Skkup service is operated by Mr PARIS Thomas, a sole trader registered with the Draguignan Trade and Companies Register under number 109176792. For questions about your data, contact contact@skkup.fr.", "This page describes the processing required to operate the website, user account, extension and draws. The operator's legal identification is the information shown above."]], ["2. Data we collect", ["Skkup applies data minimisation. Depending on how you use the service, the following categories may be processed:"], ["Account: email address, username, hashed password and creation or update dates.", "Skkup activity: viewing sessions, platform and public content identifier, validated duration, points, tickets and transaction history.", "Security: technical logs, IP address and abuse-detection signals, only to prevent fraud.", "Support and draws: support exchanges and information needed to notify a winner or deliver a prize.", "Extension: pairing status and technical viewing signals. The extension does not read page content beyond the signals needed for validation."]], ["3. Purposes and legal bases", ["Data is used to create and secure your account, provide requested features, count points, manage tickets and organise draws. This processing is necessary to provide the service you requested.", "Security and fraud-prevention measures rely on the legitimate interest of protecting Skkup, its users and fair draws. Where consent is required, it is collected separately and can be withdrawn at any time."]], ["4. Extension and third-party services", ["The Skkup extension works with compatible Twitch, YouTube and Kick pages. It transmits only the information needed to start, track and close a validated session.", "Skkup does not sell your data or use it to measure or manipulate third-party audiences. Their terms and policies also apply when you use those services."]], ["5. Recipients and retention", ["Data is accessible only to authorised people and technical providers needed for hosting, the database, email delivery and security.", "Accounts are considered inactive after 24 months without a voluntary action. Skkup notifies users before the deadline, then disables the account and deletes or anonymises data that is no longer needed. This is a Skkup retention choice, not a duration directly imposed on this service by the CNIL. The LCEN retention rules apply to internet-access and hosting service providers. The current baseline does not extend them to Skkup account data: viewers cannot publish or host content through the service. If such a feature is added, applicable periods will be reassessed. This functional assessment is not an external legal validation. Temporary email-verification, email-change and password-reset tokens, as well as temporary OAuth states, are deleted 24 hours after expiry or consumption. Expired or revoked authentication sessions and device pairings are deleted after 7 days. Viewing details are deleted or aggregated after 90 days. Non-winning entries are deleted or anonymised once the draw is completed and both the recorded draw date and ticket creation date are more than 3 months old. Draw result details and ticket lists are publicly available for 12 months after publication; the API then hides them. Necessary evidence remains available internally. No username is published by default. The points ledger and shop orders are detached at account closure and deleted after 12 months; digital codes follow the same deadline. Data needed to deliver a prize is kept until effective delivery, explicitly confirmed by an administrator after the draw. Twelve months after that confirmation, identity links and the ticket are removed; only aggregate cryptographic draw evidence remains. Closed fraud signals are deleted after 12 months. Security logs are kept for 12 rolling months, unless a documented incident or legal obligation requires a specific extension. Content administration events and replaced content versions are kept for 365 days, unless a specific dispute or legal obligation requires a hold; archived announcements are kept for 365 days after archiving. Published content or content still needed for the service remains available while in use. After 365 days, the link between a draw audit and its administrator is removed; the hashes needed to verify the draw remain. These are Skkup standard choices, subject to mandatory periods for specific documents. Only accounting documents actually subject to a legal retention duty are kept for 10 years; this does not extend to points, tickets, viewing sessions or logs. Data involved in a dispute or needed for a specific legal obligation may be isolated with restricted access until its applicable deadline."]], ["6. Your rights", ["You may request access, rectification, erasure, restriction or objection to processing, as well as portability where applicable.", "To exercise your rights, email contact@skkup.fr from the address associated with your account. A proportionate verification may be requested. You may also contact the CNIL."]], ["7. Security and updates", ["Skkup applies appropriate measures: protected sessions, hashed passwords, access controls, request limiting and security-event logging. No online service can guarantee absolute security.", "This policy may change to reflect a service or regulatory change. Significant changes are announced on the website."]]],
  },
} as const;

export function ConfidentialiteContent({ presentation = "page" }: { presentation?: "page" | "dialog" }) {
  const { langue } = useLanguage();
  const t = copy[langue];
  const [managed, setManaged] = useState<ContenuPublic | null>(null);
  const contenuComplet = managed?.sections?.length ? managed : null;
  useEffect(() => {
    let annule = false;
    void lireContenuPublic("LEGAL", "politique-confidentialite", langue)
      .catch(() => null)
      .then((contenu) => {
        if (!annule) setManaged(contenu);
      });
    return () => { annule = true; };
  }, [langue]);
  const estDialogue = presentation === "dialog";
  const sections = contenuComplet
    ? contenuComplet.sections?.map((section, index) => (
      <article key={`${section.heading}-${index}`} className={estDialogue ? "" : "mt-8 first:mt-0"}>
        <LegalSectionHeading text={section.heading} className={estDialogue ? "" : "mt-0"} />
        <p className="skuup-reglement-paragraph whitespace-pre-wrap">{section.body}</p>
      </article>
    ))
    : t.sections.map(([title, paragraphs, list]) => (
      <article key={title} className={estDialogue ? "" : "mt-8 first:mt-0"}>
        <LegalSectionHeading text={title} className={estDialogue ? "" : "mt-0"} />
        {paragraphs.map((paragraph) => <p key={paragraph} className="skuup-reglement-paragraph">{paragraph}</p>)}
        {list && <ul className="skuup-reglement-list">{list.map((item) => <li key={item}>{item}</li>)}</ul>}
      </article>
    ));
  return (
    <main className={`skuup-vitrine skuup-public-privacy${estDialogue ? " skuup-public-privacy--dialog" : " min-h-screen"}`}>
      {!estDialogue && <EnteteVitrine actionHref="/inscription" actionLabel="S'inscrire" />}
      <section
        aria-label={estDialogue ? t.title : undefined}
        aria-labelledby={estDialogue ? undefined : "confidentialite-title"}
        className={`mx-auto max-w-4xl px-6 ${estDialogue ? "skuup-privacy-dialog-section" : "pb-20 pt-14"}`}
      >
        {!estDialogue && <>
          <p className="skuup-kicker">{t.kicker}</p>
          <h1 id="confidentialite-title" className="skuup-section-title mt-3 flex items-center gap-3 text-4xl sm:text-6xl"><SkkupIcon name="shield" size={44} />{contenuComplet?.title || t.title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/65">{contenuComplet?.intro || t.intro}</p>
        </>}
        <div className={estDialogue ? "skuup-privacy-dialog-content skuup-violet-scrollbar" : "skuup-reglement-card mt-12"}>
          {estDialogue
            ? <p className="skuup-privacy-dialog-version" role="note">{t.status}</p>
            : <div className="skuup-reglement-status" role="note"><strong>{t.status}</strong><span>{t.updated}</span></div>}
          {sections}
        </div>
        {!estDialogue && <div className="mt-10 flex flex-wrap gap-4"><ReglementPageLink label={t.rules} /><Link href="/" className="skuup-button skuup-button-outline">{t.home}</Link></div>}
      </section>
    </main>
  );
}

function ReglementPageLink({ label }: { label: string }) {
  return (
    // This link must perform a document navigation to clear the intercepted privacy modal.
    // eslint-disable-next-line @next/next/no-html-link-for-pages -- A soft navigation preserves the parallel modal slot.
    <a href="/reglement" className="skuup-button skuup-button-outline">{label}</a>
  );
}
