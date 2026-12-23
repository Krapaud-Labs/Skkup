---
last_updated: 2026-12-23
---

# Intégration de la politique de confidentialité Skkup

## Statut

La page publique est disponible à l’adresse [`/confidentialite`](https://skkup.fr/confidentialite). Elle est accessible en français et en anglais avec le sélecteur de langue de la vitrine. Le contenu effectivement rendu est défini par `frontend/src/components/legal/ConfidentialiteContent.tsx`. Aucune validation juridique externe n’est déclarée acquise. Par décision du propriétaire du 3 novembre 2026, le MVP démarrera sans revue par avocat ou juriste; une vérification du règlement pourra être envisagée si le site prend de l’ampleur. Cette décision de calendrier ne valide pas la politique.

Dernière mise à jour produit : 23 décembre 2026.

## Périmètre documenté

La politique couvre le site, le compte utilisateur, l’extension Skkup, les sessions de visionnage, les points, les tickets, les tirages, la sécurité, le support et la remise des lots. Elle décrit notamment :

- le responsable du traitement et le contact `skkup.pro@gmail.com` ;
- les catégories de données collectées, avec minimisation ;
- les finalités et bases juridiques annoncées ;
- les destinataires et principes de conservation ;
- les droits d’accès, rectification, effacement, limitation, opposition et portabilité lorsque le droit s’applique ;
- les mesures de sécurité et les limites des services tiers utilisés par l’extension.

## Baseline de conservation (ADR-026, 23 décembre 2026)

Le propriétaire a demandé d'appliquer les durées que des textes imposent
réellement et de choisir, pour les autres données, des délais standards
proportionnés par finalité. Ces valeurs sont une baseline Skkup, pas des durées
universellement fixées par la CNIL. Le repère CNIL de deux ans pour certains
comptes commerciaux n'est pas directement obligatoire pour ce service gratuit;
Skkup retient 24 mois comme choix de minimisation, avec avertissement avant
l'échéance.

| Catégorie | Durée et point de départ retenus |
| --- | --- |
| Compte viewer | À partir de 24 mois depuis la dernière activité volontaire connue; préavis par e-mail dès 23 mois et délai minimal de 30 jours après l'envoi; suppression de l'identité et détachement des historiques à échéance |
| États OAuth, codes temporaires d'appairage, vérification/changement d'email et reset de mot de passe | 24 h après expiration, consommation ou révocation; `newEmail` du jeton de changement est supprimé avec le jeton |
| Sessions web d'authentification et credentials persistants d'appairage extension | 7 jours après expiration ou révocation; distincts des codes temporaires de 24 h |
| Détails de visionnage | 90 jours après validation ou clôture; suppression ou agrégation réellement anonyme |
| Transactions de points | 12 mois après clôture du compte ou fin de relation; le compte est détaché à la clôture puis les lignes sont purgées à échéance |
| Tickets non gagnants | 3 mois après la date du tirage réalisé; préserver les preuves nécessaires au tirage |
| Gagnants et remise du lot | 12 mois après clôture du dossier; retirer ensuite les coordonnées de livraison |
| Signaux de fraude clôturés | 12 mois après clôture; un dossier litigieux est isolé et reçoit une échéance distincte |
| Résultat public d'un tirage | 12 mois après publication; pseudo seulement avec consentement jusqu'à échéance, puis retrait du lien identifiant |
| Journaux de sécurité | 12 mois glissants, dans la fourchette de 6 à 12 mois généralement recommandée par la CNIL |
| Actions d'administration sur le contenu et ses versions | Événements d'audit et versions remplacées : 365 jours, sauf gel requis pour un litige ou une obligation précise; version publiée/courante gardée tant qu'elle est nécessaire |
| Annonces archivées | 365 jours après archivage; une restauration réinitialise le délai. Une date historique non vérifiable n'est pas inventée |
| Identité d'administration liée à la preuve d'un tirage | Retirée après 365 jours; l'audit et ses empreintes de vérification restent conservés |
| Documents comptables et justificatifs visés | 10 ans selon l'obligation applicable au document, pas à tout le ledger ou aux tickets |
| Langue et annonces lues dans le navigateur | Préférence de langue jusqu'à effacement du stockage; identifiants d'annonces lues jusqu'à 12 mois |
| Sauvegardes VPS | Deux sauvegardes Hostinger ont été observées; la documentation indique un rythme hebdomadaire par défaut et deux points hebdomadaires conservés, mais le réglage de ce VPS et la restauration ne sont pas vérifiés |

La maintenance enregistre l'activité volontaire connue à la connexion et à
l'ouverture d'une session de visionnage. Elle n'envoie le préavis qu'après un
envoi e-mail réussi, l'annule à la prochaine activité et ne traite pas les
comptes avec fraude ouverte, tirage en cours ou dossier gagnant non clôturé.
Un administrateur confirme explicitement la remise effective après le tirage;
la clôture est horodatée et attribuée à l'acteur. Après 12 mois, l'identité et
le lien au ticket sont retirés, tandis que les preuves agrégées non
identifiantes du tirage restent conservées. Aucune date de notification ne
sert de substitut à la clôture du dossier. À l'échéance de compte, les liens
d'identité des historiques sont détachés et le ledger de points reste conservé
12 mois.

## Portée des durées légales de conservation

L'article 6 I de la LCEN réserve le régime concerné aux fournisseurs d'accès
Internet et aux fournisseurs de services d'hébergement. Le décret n° 2021-1362
n'impose donc pas automatiquement ses durées à tous les comptes d'un site.
L'inventaire du dépôt au 23 décembre 2026 ne montre pas de fonction permettant
aux viewers de publier ou d'héberger du contenu; les annonces et les partenaires
sont créés par l'administration. Pour la baseline courante, Skkup utilise donc
les durées standards par finalité définies ci-dessus et n'applique pas les
durées LCEN de cinq ans ou d'un an à toutes les données de compte.

Cette qualification reste prudente et dépend des fonctions réellement offertes.
Si une fonction de publication, de commentaires, de partage ou d'hébergement de
contenu fourni par les utilisateurs est ajoutée, le périmètre juridique devra
être réexaminé avant sa mise en service. Si le régime de l'article 6 s'applique,
le décret prévoit cinq ans après la fin du contrat pour certaines données
d'identité civile, et un an après la clôture du compte pour certaines données
de compte, dont l'identifiant, les pseudonymes et les données de vérification du
mot de passe. Le décret n° 2021-1362, article 6, et le décret n° 2026-920
concernent des catégories de trafic ou de localisation dans leur champ propre;
ils ne fixent pas une durée générique d'un an pour tous les historiques Skkup.
Ces sources et conditions ne constituent pas une validation juridique externe.

Le worker de maintenance reste en mode aperçu par défaut, y compris dans le
Compose Dokploy. Les écritures de purge nécessitent le réglage explicite
`MAINTENANCE_CLEANUP_DRY_RUN=false`; aucun réglage de production n'a été changé.
La présence du code ne prouve pas son exécution sur la production. Le contenu
CMS publié prime sur le texte de repli et n'a pas été modifié. Les sauvegardes
et la rotation effective des logs dans Hostinger/Dokploy restent à vérifier.

## Références officielles sur les durées

- [CNIL, guide pratique sur les durées de conservation](https://www.cnil.fr/sites/cnil/files/atoms/files/guide_durees_de_conservation.pdf) : rechercher les textes applicables par finalité; lorsqu'aucun ne fixe la durée, le responsable la définit selon la finalité.
- [CNIL, gestion des comptes inactifs](https://www.cnil.fr/fr/achat-de-contenus-numeriques-quelle-duree-de-conservation-des-comptes-inactifs) : pour les comptes en ligne concernés par ses référentiels, elle recommande deux ans depuis la dernière action et un avertissement préalable; ce repère n'est pas posé comme obligation générale applicable sans examen à Skkup.
- [CNIL, journalisation des opérations](https://www.cnil.fr/fr/securite-tracer-les-operations) : période glissante recommandée entre six mois et un an, avec exceptions motivées.
- [Code de commerce, article L. 123-22](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006219327/2026-09-01) : dix ans pour les documents comptables et pièces justificatives visés, pas pour toutes les données du service.
- [LCEN, article 6 en vigueur](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000049577522) et [décret n° 2021-1362, articles 1 à 3](https://www.legifrance.gouv.fr/loda/id/JORFTEXT000044228912/2026-02-26) : champ limité aux catégories de fournisseurs et données visées; cinq ans pour certaines données d'identité civile et un an pour certaines données de compte si le régime est applicable.
- [Décret n° 2021-1362, article 6](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000044230065) et [décret n° 2026-920](https://www.legifrance.gouv.fr/loda/id/LEGITEXT000054947704) : conservation d'un an pour des données de trafic ou de localisation dans le champ de l'injonction, pas pour toutes les données utilisateur.
- [Règlement DSA, article 3, point g iii](https://eur-lex.europa.eu/eli/reg/2022/2065) : définition européenne du service d'hébergement par le stockage d'informations fournies par un destinataire à sa demande; qualification à apprécier d'après les fonctions du service.
- [Hostinger, sauvegarde ou restauration d'un VPS](https://www.hostinger.com/support/1583232-how-to-back-up-or-restore-a-vps-at-hostinger/) : sauvegarde hebdomadaire par défaut, deux sauvegardes hebdomadaires au maximum; les sauvegardes VPS ne sont pas chiffrées au repos et une restauration remplace les données du VPS.

## Source du contenu publié

Le contenu CMS public livré par l'API prime sur le texte de repli de
`frontend/src/components/legal/ConfidentialiteContent.tsx`. La présente mise à
jour documente la baseline et le point d'intégration; elle ne modifie pas le
contenu CMS de production et ne prouve pas que les durées ci-dessus y sont
publiées. Une relecture du contenu publié en français et en anglais reste
nécessaire avant de déclarer la notice utilisateur à jour.

## Références d'intégration

- La page est rendue par `frontend/src/app/confidentialite/page.tsx`.
- Ses métadonnées et son canonical sont définis dans `frontend/src/app/confidentialite/layout.tsx`.
- Le lien est présent dans l’en-tête public et le pied de page de la vitrine.
- La route `/confidentialite` est déclarée dans `frontend/src/app/sitemap.ts` et autorisée par `frontend/src/app/robots.ts`.

## Limites et validation humaine

Le contenu ne constitue pas un avis juridique. La qualification des traitements, les durées définitives, les mentions obligatoires et la cohérence avec les CGU, le règlement du jeu et les fiches de l’extension restent sans validation juridique externe. Le propriétaire a décidé de ne pas faire de revue par avocat ou juriste avant le lancement initial du MVP et envisage cette revue si le site prend de l’ampleur. Ne pas présenter la conformité ou une validation juridique comme acquise.
