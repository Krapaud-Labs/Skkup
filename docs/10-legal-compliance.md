---
last_updated: 2026-12-10
---

# 10. Conformité juridique : jeu-concours et loterie publicitaire

Ce document recense les sujets de conformité et les points à suivre. Il ne
constitue pas un conseil juridique définitif. Par décision du propriétaire du
2026-11-03, le MVP démarrera sans revue par avocat ou juriste; le propriétaire
envisage de faire vérifier le règlement si le site prend de l'ampleur. Cette
décision de calendrier ne vaut ni avis ni validation juridique.

## Qualification retenue

Le mécanisme choisi (points gagnés en regardant du contenu, puis tickets de
tirage au sort donnant accès à des lots réels) doit être qualifié en France au
regard du régime des **loteries publicitaires**, encadré par les articles
L. 121-1 et L. 121-20 du Code de la consommation. Une loterie publicitaire est
licite lorsqu'elle n'est pas déloyale. Skkup retient en plus une participation
gratuite et sans obligation d'achat : les points et tickets ne peuvent pas être
achetés avec de l'argent réel.

La qualification définitive et l'adéquation du fonctionnement concret n'ont
pas fait l'objet d'une validation juridique externe. Les textes remis par le
propriétaire le 26 décembre 2026 sont référencés dans
[12-reglement-jeu-projet.md](12-reglement-jeu-projet.md) et rendus en HTML à
partir du texte extrait. Les sources PDF ne sont pas exposées par le site.
Cette intégration ne valide ni leur qualification ni leur adéquation aux
opérations réelles. La revue juridique reste à organiser.

Le 14 novembre 2026, le propriétaire a demandé que la boutique permette
d’échanger des points gagnés contre des tickets de tirages ouverts. Cette
évolution ne permet pas de conclure que la participation reste juridiquement
gratuite au sens applicable, même si aucun argent réel ni point acheté n’est
accepté. La conception et la validation en environnement de développement
peuvent avancer; aucune conformité ni activation publique de l’achat de
tickets n’est affirmée. Le règlement et les conditions de participation
doivent être réexaminés avant cette activation.

## Points à suivre, à réexaminer si le site prend de l'ampleur

- Revue par un professionnel du droit des textes désormais publiés, de leur
  qualification et de leur adéquation aux modalités de participation, aux
  dotations, aux dates de tirage, à l'âge minimum et au contact des gagnants.
- Décision documentée sur l'intérêt d'un dépôt volontaire auprès d'un
  commissaire de justice ou d'un contrôle indépendant. Les anciennes
  dispositions imposant systématiquement le dépôt ont été abrogées ; ce dépôt
  ne doit donc pas être présenté comme une obligation légale automatique.
- Transparence du tirage : algorithme et graine aléatoire journalisés et
  consultables, pour permettre un audit indépendant en cas de contestation
  (voir [05-security.md](05-security.md)).
- Gestion fiscale et logistique des lots (achat ou partenariats fournisseurs,
  livraison, éventuelle déclaration fiscale selon la valeur des dotations).
- Politique de confidentialité et mentions légales couvrant la collecte de
  données à des fins anti-fraude (empreinte d'appareil, IP), conformément au
  RGPD.
- Conditions générales d'utilisation précisant explicitement l'absence de
  cash-out et la nature des points (aucune valeur monétaire, non
  transférables, non remboursables).

## Mesure de précaution pour YouTube

Les politiques officielles YouTube interdisent aux API Clients d'offrir ou de
fournir des incitations, récompenses ou compensations en échange d'actions
comme regarder une vidéo. Le lecteur intégré Skkup utilise le lecteur YouTube
embarqué et son protocole IFrame Player API; les sessions de l'extension sont
également créditées par le backend. Les sources consultées décrivent un risque
de politique pour ces parcours.

Le 10 décembre 2026, le propriétaire a décidé de suspendre l'attribution de
points liés au visionnage YouTube sur l'ensemble du site, y compris les sessions
de l'extension, tout en conservant la lecture et la détection. L'extension doit
avertir l'utilisateur que YouTube ne génère pas de points. Cette mesure de
précaution est fondée sur les politiques officielles consultées. Elle ne repose
pas sur une réponse ou un avis direct de YouTube et ne constitue ni un avis
juridique ni une validation globale de conformité. La reprise éventuelle des
crédits YouTube exige une nouvelle décision explicite et une revue de
conformité appropriée.

Les politiques et risques propres à Twitch et Kick restent à examiner
séparément; la décision YouTube ne vaut pas validation pour ces plateformes.

## Références officielles vérifiées

- [Code de la consommation, articles L. 121-1 et
  L. 121-20](https://www.legifrance.gouv.fr/codes/id/LEGISCTA000032227242),
  version en vigueur consultée le 27 août 2026 ;
- [DGCCRF, « Loterie : des pratiques commerciales
  réglementées »](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/loterie-des-pratiques-commerciales-reglementees),
  mise à jour le 11 mars 2026 ;
- [CNIL, « Organisation de jeux-concours : que
  faire ? »](https://www.cnil.fr/fr/cnil-direct/question/organisation-de-jeux-concours-que-faire).
- [YouTube API Services, Developer Policies](https://developers.google.com/youtube/terms/developer-policies), section Playback Integrity, consulté le 10 décembre 2026;
- [YouTube API Services, Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), lecteur embarqué et IFrame Player API, consulté le 10 décembre 2026;
- [YouTube Help, Fake engagement policy](https://support.google.com/youtube/answer/3399767?hl=en-eu), consulté le 10 décembre 2026;
- [YouTube API Services, Complying with Developer Policies](https://developers.google.com/youtube/terms/developer-policies-guide), recommandation de demander un API Compliance Audit si l'application des règles est incertaine, consulté le 10 décembre 2026.

## Suivi décidé par le propriétaire

Le propriétaire prévoit de faire vérifier le règlement si le site prend de
l'ampleur. Les points ci-dessus restent des sujets à suivre; aucune validation
juridique externe n'est déclarée obtenue et cette décision ne constitue pas une
confirmation de conformité.
