---
last_updated: 2026-12-28
---

# 04. Contrat API (V1)

API REST exposée par le backend NestJS. Les schémas de requête/réponse détaillés (DTOs) seront affinés par l'agent backend ; ce document fixe le périmètre fonctionnel des endpoints.

## Authentification

### Statistiques publiques

- `GET /public/stats` : retourne `{ nombreUtilisateursInscrits }`, calculé depuis les utilisateurs réellement persistés. Le même compteur est diffusé par l'événement WebSocket public `users:count` après chaque inscription et à chaque connexion. Aucune valeur de démonstration n'est utilisée.

- `POST /auth/register` : création de compte email/mot de passe après acceptation explicite des CGU et du règlement, et attestation distincte de majorité et résidence; les trois booléens `accepteCgu`, `accepteReglement` et `attesteMajoriteResidence` doivent être `true`.
- `POST /auth/login` : connexion
- `POST /auth/logout` : révoque la session du cookie courant et l'efface; les autres connexions restent actives
- `PATCH /auth/password` : change le mot de passe et révoque les sessions et appareils associés
- `POST /auth/email-change/request` : reçoit `{ newEmail, currentPassword }`, exige une session et le mot de passe courant, envoie un lien de confirmation; réponse `202`
- `POST /auth/email-change/confirm` : reçoit `{ token }`, applique atomiquement le nouvel e-mail si le jeton est valide; réponse `204`
- `POST /auth/email-change/resend` : renouvelle le lien de la demande en attente du compte connecté; réponse `204`
- `DELETE /auth/email-change/cancel` : annule la demande en attente du compte connecté; réponse `204`
- `DELETE /auth/account` : réservé à un viewer authentifié; limite de 3 tentatives par heure; réponse `204` après suppression du compte et effacement du cookie courant. La transaction renvoie `409` sans changement si un signalement de fraude est ouvert, si un ticket dépend d'un tirage `OUVERT`, `EN_ATTENTE_BEACON` ou `CLOTURE`, si une remise de gagnant est en attente ou si des références d'administration restreignent la suppression. Les tickets liés à un tirage `RONDE_MANQUEE` ne bloquent pas la suppression, car aucun manifeste ni gagnant n'a été publié. En cas de succès, les sessions de visionnage actives sont invalidées, les liens vers l'historique, tickets tirés, gagnants livrés, achats, transactions et signalements clos sont détachés; les tickets Premium encore en attente, sans tirage, sont supprimés avant anonymisation; `FraudFlag.details` est neutralisé; les cartes à gratter sont supprimées. Les transactions de points et achats sont conservés sans lien au compte jusqu'à l'échéance de 12 mois, après quoi l'achat et son code numérique associé sont supprimés. Les jetons, appareils d'extension et comptes de plateforme attachés sont supprimés avec le compte. Les preuves de tirage et les dossiers de sécurité restent soumis à leur durée propre.

L'authentification est volontairement limitée au formulaire natif du site
(email, mot de passe et, à l'inscription, pseudo). Aucun endpoint de
connexion ou d'inscription via Google, Twitch ou Facebook n'est exposé.
Ces plateformes restent uniquement des sources de streams suivis par
l'extension navigateur.

### Session

`POST /auth/register` (201) et `POST /auth/login` (200) n'exposent jamais
le JWT dans le corps de la réponse : ils le posent dans un cookie de
session `httpOnly`, inaccessible au JavaScript de la page. Le corps ne
contient que `{ pseudo }`, information non sensible qui évite au client
un `GET /me` immédiat pour afficher l'état connecté.

Attributs du cookie : `HttpOnly`, `SameSite=Lax`, `Secure`, `Path=/`,
sans attribut `Domain` (host-only), `Max-Age` aligné sur l'expiration du
JWT (24 heures). Le JWT porte un `sid` opaque associé à une ligne
`auth_sessions`; aucun nom d'appareil, adresse IP ou empreinte n'est
collecté. Le nom est `__Host-vr_session` (préfixe `__Host-`, qui
interdit à un sous-domaine de masquer la session) et retombe sur
`vr_session` en développement local, où l'absence de TLS empêche
`Secure`. La justification de ces choix est détaillée en
[05-security.md](05-security.md#session-et-cookie).

Le client web doit donc émettre ses requêtes avec `credentials:
'include'`, et n'a rien à stocker lui-même. `POST /auth/logout` (204)
révoque uniquement la session désignée par le cookie valide, déconnecte ses
sockets et efface le cookie. Une autre connexion reste valide. Si le cookie
est absent, expiré ou invalide, la route ne révoque aucune session mais
efface toujours le cookie et réussit; les JWT historiques sans `sid` sont
refusés et nécessitent une nouvelle connexion.

`PATCH /auth/password` (204) exige la session courante et reçoit
`{ ancienMotDePasse, nouveauMotDePasse }`. Le nouveau secret comporte au
moins 12 caractères, une minuscule, une majuscule et un chiffre. Une réponse
`401` indique un ancien secret incorrect ; une réponse `400` indique un secret
identique ou invalide. Après succès, le cookie courant est supprimé, toutes
les sessions web antérieures sont révoquées via `sessionVersion`, et tous les
appareils d'extension ainsi que les sessions de visionnage en cours sont
révoqués.

Le CORS n'autorise que les origines exactes déclarées dans
`CORS_ORIGINS`, avec les identifiants activés. Toute requête mutante
(`POST`, `PUT`, `PATCH`, `DELETE`) porteuse du cookie de session doit
présenter un en-tête `Origin` appartenant à cette liste, sinon elle est
refusée en `403` (protection CSRF, voir
[05-security.md](05-security.md#session-et-cookie)).

## Profil et points

- `GET /me` : profil utilisateur, solde de points, série de visite
- `POST /me/daily-checkin` : enregistre le check-in quotidien, attribue la
  carte Classic du jour et les cartes supplémentaires prévues aux paliers de
  série; un second check-in pour la même date du fuseau du compte est refusé.
- `GET /me/points/history` : historique paginé des transactions de points
- `GET /me/rewards-summary` : agrégat authentifié pour le dashboard viewer, réunissant profil de récompenses, cartes à gratter non utilisées, transactions récentes et tickets récents. Le paramètre `limit` est borné côté serveur (1 à 20, défaut 6). Il ne remplace pas l'historique paginé.
- `GET /me/dashboard/summary` : agrégat personnel borné, accessible à tout
  compte authentifié (VIEWER ou ADMIN), puisque le dashboard expose le menu
  personnel aux deux rôles. La requête ne lit que les données de l'identité de
  session. `transactionsRecentes` contient toutes les opérations des 168
  dernières heures, sans plafond fixe d'éléments, conformément à ADR-014. Chaque
  élément contient `id`, `type`, `montant`, `createdAt` et `session`. `session` vaut
  `null` pour les mouvements qui ne proviennent pas d'un visionnage ; sinon
  elle expose uniquement `platform`, `streamExternalId` et
  `dureeValideeSecondes`. Cet historique est conservé indépendamment du
  catalogue public.
- `GET /me/raffle-tickets` : liste paginée des tickets de tirage obtenus par l'utilisateur

`GET /me` retourne `id`, `email`, `pseudo`, `role` (`VIEWER` ou `ADMIN`),
`soldePoints`, `streakActuel`, `streakMax`, `dernierCheckinAt`,
`derniereVisiteAt` et `createdAt`. `dernierCheckinAt` est la dernière date
persistée de récompense quotidienne; elle est distincte de `derniereVisiteAt`,
qui suit l’activité du compte et la rétention. `timeZone` retourne le fuseau IANA mémorisé au premier check-in,
ou `null` avant ce premier check-in. Le hash du mot de passe n'est jamais exposé. `role` permet
au frontend de savoir si le compte connecté a accès au back-office
administrateur ; ce champ n'est jamais accepté en entrée, seule la base
en fait foi.
Le champ `pendingEmail` vaut l’adresse dont la confirmation est en attente ou
`null`. L’adresse courante reste active jusqu’à la confirmation du nouveau lien.
Une demande exige le mot de passe courant; le lien expire après 24 heures,
est utilisable une seule fois et son jeton n’est stocké qu’en hash. Les
collisions renvoient `409`, les identifiants erronés `401`, et les jetons
invalides, expirés ou consommés `400`. Les routes de demande, renvoi et
annulation sont limitées en fréquence. L’unicité des adresses est également
imposée sans tenir compte de la casse par un index PostgreSQL fonctionnel sur
`lower(email)`, en plus de l’index exact géré par Prisma. La migration vérifie
avant la création de l’index l’absence de doublons historiques après
normalisation; en présence de doublons elle échoue avec un message générique,
sans afficher les adresses. Ces doublons doivent être résolus avant de relancer
la migration.

`GET /me/account-summary` renvoie les compteurs cumulés du compte courant:
`validatedWatchSeconds` et `validatedWatchSessions` (sessions dont la durée
validée est supérieure à zéro), `bestStreak`, `raffleTickets`,
`scratchCardsTotal`, `scratchCardsScratched`, `purchases` et `referrals`. Les
agrégats de visionnage, tickets, cartes, achats et filleuls sont filtrés par
l’identité authentifiée; la route n’accepte aucun identifiant de compte en
paramètre. Aucun cumul de points n’est inclus.

`GET /me/points/history` utilise une pagination par offset via les query
params `page` (entier >= 1, défaut 1) et `limit` (entier entre 1 et 100,
défaut 20). La réponse contient `transactions` (les plus récentes
d'abord), `page`, `limit`, `total` et `totalPages`. L'historique est
toujours limité à l'utilisateur authentifié : aucun identifiant
d'utilisateur n'est accepté en paramètre.

`GET /me/raffle-tickets` utilise la même pagination par offset (`page`,
`limit`, mêmes bornes que `GET /me/points/history`). La réponse contient
`tickets` (les plus récents d'abord), `page`, `limit`, `total` et
`totalPages`. Chaque ticket expose `ticketId`, `raffleId`, `raffleTitre`,
`raffleStatut` (`OUVERT`, `EN_ATTENTE_BEACON`, `CLOTURE`, `TIRE` ou
`RONDE_MANQUEE`), `enAttente`, `obtenuLe` et
`gagnant` (booléen). Pour un ticket en attente, les trois champs liés au
tirage sont `null` et `enAttente` vaut `true`. Si `gagnant` vaut `true`,
`lot` contient `{ id, nom }` du lot
remporté, sinon `lot` vaut `null`. Comme pour l'historique de points, le
filtre porte toujours sur l'utilisateur authentifié.

`POST /me/raffle-tickets/:ticketId/assign` accepte `{ raffleId }` pour
affecter un ticket Premium en attente à un tirage ouvert. Le ticket doit
appartenir au compte authentifié et ne pas être déjà assigné. L'opération
vérifie l'ouverture du tirage et l'absence de double affectation dans une
transaction; elle ajoute une entrée au tirage, même si le compte y possède
déjà son inscription ordinaire. Une répétition après affectation ne crée pas
une nouvelle entrée. Sans tirage ouvert, le grattage reste validé et le ticket
reste en attente; aucun point n'est crédité à sa place. Les tickets liés à la
boutique restent assignés au tirage choisi lors de l'achat.

## Visionnage

- `POST /watch-sessions` : ouvre une session de visionnage
- `POST /watch-sessions/:id/heartbeat` : envoie l'état de lecture et la
  position observée ; l'authentification vient de la session et le serveur
  calcule lui-même l'intervalle depuis son horloge
- `POST /watch-sessions/:id/close` : clôture la session

Le catalogue public `GET /streams`, la gestion des récompenses
`PATCH /streams/admin/:id/reward` et le compteur `activeStreams` du résumé
Admin sont retirés avec les affichages catalogue. Cette suppression ne retire
ni les routes `/watch-sessions`, ni l'appariement de l'extension, ni les
crédits de visionnage admissibles. Les lignes `Stream` et les paramètres de
récompense utilisés par les sessions restent conservés dans le schéma et en
base, sans modification de données. Aucune migration ni modification de données en
production ou publication Chrome Web Store n'est incluse.

Les trois routes `POST /watch-sessions*` acceptent indifféremment la
session web (cookie) ou le jeton d'une extension appariée (en-tête
`Authorization: Bearer vrx_...`), via une garde combinée. La source
(`LECTEUR_EMBARQUE` ou `EXTENSION`) n'est jamais acceptée depuis le
payload : le serveur la déduit du credential qui a authentifié la
requête, et la fige à l'ouverture de la session. Toute paire
plateforme/identifiant valide peut être suivie, même hors catalogue
partenaire. Les ouvertures et heartbeats sont limités par utilisateur et IP.

En V1, l'extension ouvre la session et envoie les heartbeats pendant le
visionnage actif sur la plateforme choisie. Une pause ou un onglet masqué
suspend le suivi. Les anciennes sessions de lecteur embarqué peuvent encore
être clôturées, mais ne créditent aucun point.

L'extension peut créditer des points lorsque les contrôles anti-fraude
serveur sont satisfaits. Les paramètres de base et bonus partenaire déjà
enregistrés continuent de s'appliquer côté serveur; le plafond quotidien reste
commun à l'utilisateur et indépendant du nombre de sessions.

## Extension navigateur

- `POST /extension/pairing-token` : génère un token d'appariement à usage unique depuis le site, à saisir dans l'extension pour l'associer au compte
- `POST /extension/pair` : échange le token d'appariement contre les identifiants de session utilisés ensuite par l'extension pour authentifier ses heartbeats

### Génération du code d'appariement

`POST /extension/pairing-token` (201) exige la session web (cookie), sans
corps de requête. Elle répond :

```json
{ "code": "H4T7-K9MP-2XQZ", "expireAt": "2026-08-17T09:05:00.000Z" }
```

Le `code` fait 12 caractères en alphabet Crockford base32 (ni I, ni L, ni
O, ni U), affichés par groupes de 4, et vit **5 minutes**. Il est à usage
unique et n'est jamais réaffichable : seule son empreinte est conservée
côté serveur. Générer un nouveau code invalide immédiatement le
précédent s'il n'a pas été consommé. Limite : 5 appels par heure et par
compte.

### Échange contre les identifiants de l'extension

`POST /extension/pair` (200) n'est pas authentifiée : le code est le seul
secret présenté. Si le compte possède déjà un appareil associé non expiré,
l'API répond `409 Conflict` sans consommer le code; l'utilisateur doit
d'abord révoquer l'appareil courant depuis le site. Corps de requête :

```json
{ "code": "h4t7 k9mp 2xqz" }
```

La saisie est normalisée avant vérification (casse, espaces et tirets
ignorés, `O` lu comme `0`, `I` et `L` comme `1`). Réponse :

```json
{
  "jetonExtension": "vrx_...",
  "expireAt": "2026-09-16T09:00:00.000Z",
  "pseudo": "Kra"
}
```

`jetonExtension` est un jeton **opaque** (256 bits d'aléa, préfixe
`vrx_`), pas un JWT : il est enregistré côté serveur sous forme
d'empreinte et reste donc révocable, ce qu'un JWT signé ne permettrait
pas avant son expiration. Durée de vie : 30 jours. Il n'est renvoyé
qu'une fois, l'extension le conserve dans son propre stockage et le
présente ensuite en `Authorization: Bearer <jetonExtension>`.

Un compte possède au plus un appareil associé non expiré. Deux tentatives
simultanées sont sérialisées côté serveur et la base impose aussi cette
unicité. Un code valide refusé parce qu'un appareil est déjà actif reste
utilisable après la révocation explicite de cet appareil. Un code inconnu,
expiré ou déjà consommé donne la même réponse `401` avec le même message,
pour ne pas transformer l'endpoint en oracle. Limite : 10 appels par heure
et par adresse IP.

Ce jeton est cloisonné du JWT de session web : il n'ouvre que les routes
gardées par l'authentification d'extension ou par la garde combinée des
sessions de visionnage (voir section Visionnage), et un JWT de session
ne peut pas s'y substituer. L'extension navigateur livrée (`extension/`)
ouvre une session et envoie ses heartbeats avec l'en-tête
`Authorization: Bearer <jetonExtension>` et les payloads décrits dans la
section Visionnage ; ces appels créditent des points, contrairement au
lecteur embarqué.

### Gestion des appareils appariés

- `GET /extension/pairings` : liste les appareils appariés au compte authentifié
- `DELETE /extension/pairings/:id` : révoque un appareil apparié (désappariement)

Ces deux routes exigent la session web (cookie), comme
`POST /extension/pairing-token` : c'est depuis le site, pas depuis
l'extension elle-même, qu'un utilisateur consulte et coupe ses appareils.

`GET /extension/pairings` (200) répond avec zéro ou un appareil : seul
l'appareil courant, non révoqué et non expiré, est exposé. Les anciennes
associations et les appareils expirés sont conservés en base pour la sécurité,
mais ne constituent pas un historique accessible par cette API.

```json
{
  "appareils": [
    {
      "id": "clx...",
      "pairedAt": "2026-08-01T09:00:00.000Z",
      "expireAt": "2026-08-31T09:00:00.000Z",
      "statut": "ACTIF"
    }
  ]
}
```

`statut` vaut `ACTIF`. Aucune métadonnée d'appareil (nom, agent utilisateur,
dernière activité) n'est conservée : voir docs/05-security.md. L'identifiant
et la date d'appariement servent uniquement à afficher et révoquer l'appareil
courant.

`DELETE /extension/pairings/:id` (204) révoque l'appareil correspondant
à `revoqueAt` s'il appartient au compte authentifié ; `404` s'il
n'existe pas, `403` s'il appartient à un autre compte. Révoquer un
appareil déjà révoqué est sans effet (idempotent). Le jeton révoqué est
immédiatement refusé par `ExtensionAuthGuard` sur toutes les routes
qu'il ouvre.

## Cartes à gratter et tickets concours

- ADR-029 retire le gate `SKKUP_LEGAL_RAFFLE_APPROVED`: cartes Classic et Premium, leurs gains, achats/tickets, participations, tirages admin et worker planifié suivent les autres conditions métier, quelle que soit la valeur historique de cette variable. Cette décision technique ne constitue pas une validation juridique.
- `GET /me/scratch-cards` : liste les cartes non utilisées du compte courant, Classic et Premium. Chaque carte expose `classe` (`CLASSIC` ou `PREMIUM`), `streakPalier`, `grattee` et ses dates. Un résultat réservé reste masqué dans la liste.
- `POST /me/scratch-cards/:id/prepare` : réserve idempotemment le résultat pour la classe et le barème de `docs/01-features.md`. Classic: perdu 30 %, +5 15 %, +10 10 %, +15 5 %, carte Classic 40 %. Premium: +30 90 %, +40 5 %, +50 4 %, accès concours 1 %.
- `POST /me/scratch-cards/:id/scratch` : valide atomiquement le résultat préparé et crédite les points, crée une carte Classic supplémentaire pour le gain Classic à 40 %, ou conserve une entrée de tirage Premium. Si un tirage est ouvert, l'entrée garde l'affectation immédiate actuelle; sinon, l'entrée reste en attente et peut être affectée explicitement depuis l'inventaire. Le grattage est validé dans les deux cas, sans conversion en points.
- `POST /me/daily-checkin` accepte `timeZone` (fuseau IANA du navigateur). Le premier check-in mémorise ce fuseau sur le compte; les suivants le réutilisent, même depuis un autre appareil. La valeur de repli est `Europe/Paris`. Le profil `/me` expose `timeZone` ou `null` avant le premier check-in.
- Chaque check-in valide attribue une carte à gratter Classic. Le 3e jour consécutif ajoute 1 Classic; le 7e ajoute 2 Classic; le 14e ajoute 2 Classic et 1 Premium. Le dernier jour civil du mois ajoute 2 Classic et 2 Premium si chaque jour du mois a été validé sans interruption. Le total de fin de mois est 3 Classic et 2 Premium, carte quotidienne incluse. Ce jalon remplace l'ancien palier autonome du 30e jour. Les lignes sont créées dans la transaction du check-in; aucune ne crée de `RaffleTicket`.

Le parrainage crédite dans la transaction d'inscription 15 points au parrain
et 15 points au filleul. La relation unique du filleul et l'unicité de compte
empêchent le rejeu de crédit; code inconnu et auto-parrainage sont refusés.
Cette demande du propriétaire supersède la décision de non-récompense
d'ADR-022.

### Limites du modèle courant et contrat ADR-022

ADR-029 supprime la dépendance d'exécution à l'ancien gate juridique; les tests
vérifient les états absent, `false` et `true`. Cette suppression ne constitue
pas une validation juridique. La table d'accès générique non expirant d'ADR-022 et la route
`POST /me/contest-access/:id/redeem` ne sont pas implémentées. Le code courant
associe encore un `RaffleTicket` au tirage ouvert lors du gain/achat; cette
limite est à résoudre avant d'affirmer que le droit générique d'ADR-022 est
livré.

- Préserver les routes de préparation et de grattage existantes; leurs DTO
  exposent explicitement `classe`, `origine`, `streakPalier` et `prepared`,
  sans révéler un résultat réservé dans la liste ordinaire.
- Le check-in répond avec `cartesDebloquees[]` (identifiant, classe, origine,
  palier) et reste idempotent par utilisateur et jour métier; une propriété
  `carteDebloquee` peut être maintenue temporairement pour les anciens clients.
- Décision owner du 2026-11-23: le gain Premium « accès au concours » et
  l'article boutique à 2 500 points créent le même droit d'accès, non expirant
  et à usage unique. Il n'est pas rattaché à un tirage à l'émission/achat;
  `POST /me/contest-access/:id/redeem` vérifie un tirage ouvert, consomme le
  droit et crée atomiquement un `RaffleTicket` avec son `raffleId`. La route
  de droit générique n'est pas implémentée; le modèle courant rattache le
  ticket au tirage ouvert lors du gain ou de l'achat.
- La décision du propriétaire du 2026-12-21 remplace ADR-022 pour le bonus de
  parrainage: +15 points chacun dans la transaction de création du filleul;
  code unique, code inconnu et auto-parrainage refusés. La vérification
  d'adresse reste distincte et ne retarde pas ce crédit.
- Fuseau métier retenu comme baseline réversible: `Europe/Paris`; la clé du
  jour est la date locale, avec fenêtres minuit-à-minuit et gestion DST,
  indépendante du fuseau du processus. Aucun bonus rétroactif n'est accordé
  aux comptes existants. La migration doit préserver le streak historique et
  être revue avant exécution.
- Vérification e-mail cible: `emailVerifiedAt` est la source de vérité;
  une future intégration OAuth ne le renseigne que si le fournisseur affirme
  `email_verified=true`.
  Pour mot de passe, jeton aléatoire à usage unique stocké hashé, expirant,
  lié au compte/adresse et soumis à limitation de débit. Baseline proposée:
  32 octets CSPRNG, expiration à 24 h, invalidation au renvoi/changement
  d'adresse, suppression du hash après consommation et purge quotidienne des
  expirés. Quotas proposés: 3 renvois/heure et 10/jour par compte, 5 demandes
  de vérification/heure par compte et 10/minute par IP, 10 confirmations/minute
  par IP; réponse de renvoi générique (202). Ces seuils et durées restent à
  valider selon la rétention et les risques d'abus. Sans fournisseur d'envoi,
  vérification et parrainage restent fermés. Le `409` actuel de
  `/auth/register` demeure un risque distinct d'énumération; le présent work
  item ne le modifie pas.
- La disponibilité des cartes, du grattage, des droits concours et des tirages
  suit les autres règles métier; elle ne dépend pas de
  `SKKUP_LEGAL_RAFFLE_APPROVED`. Le check-in continue de créditer les points et
  le streak selon son contrat.
- Les cartes et résultats existants sont `LEGACY` sans conversion; chaque
  attribution nouvelle porte une clé unique et une version de règles. Solde,
  ledger, carte enfant ou droit concours sont persistés dans la même
  transaction.

## Boutique

La boutique échange les points acquis sur Skkup contre des codes promo, bons
d'achat numériques ou tickets liés à un tirage ouvert. Il n'existe ni achat de
points en argent, ni cash-out, ni conversion points → valeur monétaire. Les
prix et limites éventuelles sont configurés par article dans l'administration.
Le prix produit du ticket d'accès au concours est fixé à 2 500 points par
ADR-022 et imposé par le backend pour un article `RAFFLE_TICKET`. Son achat
public est disponible quand l'article est actif, en stock et lié à un tirage
ouvert. Le type actuel débite pour attribuer directement un ticket au
tirage de l'article; le droit générique non expirant d'ADR-022 reste à
implémenter.

Routes Viewer authentifiées par session web et `ViewerGuard` :

- `GET /shop/items?page=&limit=` : catalogue paginé des articles actifs et
  disponibles. La réponse comprend `items`, `total`, `page`, `limit`, chaque
  article exposant `id`, `type`, `nom`, `description`, `imageUrl`, `costPoints`,
  `maxPerUser`, `raffleId`, `availableQuantity` et `remainingForUser`. Les
  offres de ticket ne sont visibles que pendant la période ouverte du tirage.
  Aucun code clair, détail d'achat ou stock interne n'est renvoyé.
- `POST /shop/purchase` avec `{ "itemId": string, "idempotencyKey": string }` :
  achète une unité au prix et au type relus en base. La réponse contient
  `purchase` (instantané du nom/type/prix, statut, date et identifiant du ticket
  éventuel), `costPoints` et `soldePoints`. Le débit, l'achat et l'attribution
  d'un code ou ticket sont atomiques. Répéter la même clé pour le même article
  renvoie le même achat sans nouveau débit; la réutiliser pour un autre article
  répond `409`. Un solde insuffisant répond `422`; stock épuisé, limite atteinte
  ou tirage fermé répond `409`.
- `GET /me/shop/purchases?page=&limit=` : historique paginé du compte courant,
  avec `purchases`, `total`, `page`, `limit` et instantanés de commande. Aucun
  code clair n'est inclus dans cette réponse.
- `GET /me/shop/purchases/:id/code` : révèle un code numérique uniquement si la
  commande appartient au compte courant. Une autre commande ou un achat sans
  code répond `404`; la réponse utilise `Cache-Control: no-store`.

Routes exclusivement protégées par `AdminGuard` et soumises au rate limit :

- `GET /admin/shop/items?page=&limit=` : catalogue administrable, avec
  `availableCodeCount` et `assignedCodeCount`; aucun code n'est révélé.
- `POST /admin/shop/items` : crée un article (`type`, `nom`, `description`,
  `imageUrl?`, `costPoints`, `active?`, `maxPerUser?`, `raffleId?`). Les prix
  doivent être strictement positifs. Un type `RAFFLE_TICKET` exige un tirage;
  un autre type ne peut pas en référencer.
- `PATCH /admin/shop/items/:id` : modifie les champs de catalogue; type et
  tirage sont immuables après import de codes ou achat.
- `DELETE /admin/shop/items/:id` : désactive l'article sans supprimer son
  historique ni les codes associés.
- `POST /admin/shop/items/:id/codes` avec `{ "codes": string[] }` : importe
  jusqu'à 500 codes pour un article numérique. La réponse `{accepted,rejected}`
  ne contient aucune valeur de code.
- `GET /admin/shop/purchases?page=&limit=` : commandes paginées pour le suivi
  administratif, sans code numérique ni adresse email.

Les codes stockés sont chiffrés avec AES-256-GCM. L'import et la révélation
nécessitent la variable secrète `SHOP_CODE_ENCRYPTION_KEY_V1` (64 caractères
hexadécimaux, soit 32 octets). Cette clé doit provenir du gestionnaire de
secrets et être sauvegardée/rotatable; elle ne doit jamais être commitée,
stockée dans la base ou journalisée. Aucun adaptateur d'email n'est utilisé
dans cette version: l'acheteur consulte le code dans Mes achats; l'envoi email
est une évolution ultérieure.

## Tirages au sort

- `GET /raffles` : liste des tirages ouverts et passés, avec lots, dates et
  leur statut (`OUVERT`, `EN_ATTENTE_BEACON`, `TIRE`, `RONDE_MANQUEE`, ou
  `CLOTURE` pour les historiques).
- `GET /raffles/:id` : détail d'un tirage, lots, volume et statut, avec les
  métadonnées publiques de préengagement drand. Après le gel, la réponse
  expose également l'empreinte et le nombre des participants, mais pas leur
  liste ordonnée ni le seed.
- `GET /raffles/:id/result` : résultat seulement après `TIRE` (`404` avant).
  Pour `drand-quicknet-v1`, pendant les 365 jours de publication, la réponse
  contient les gagnants, le seed révélé, l'engagement initial, la preuve drand
  vérifiée, la version de l'algorithme et l'empreinte/le nombre du manifeste.
  Les résultats legacy restent identifiés par leur version et ne reçoivent pas
  de preuve drand rétroactive.
- `GET /raffles/:id/participants?page=&taille=` : manifeste ordonné des IDs
  de tickets. Il est disponible après le passage à `EN_ATTENTE_BEACON` et le gel des
  participants, avant le beacon, puis reste consultable durant 365 jours après
  publication du résultat. Taille
  par défaut 500, maximum 2000. Le seed secret n'est jamais retourné ici.
  Avant le gel ou après un état `RONDE_MANQUEE`, l'endpoint répond `404`.

Ces quatre endpoints sont **publics** (pas de JWT) : les tirages, leurs
lots et leurs résultats sont affichés sur les pages vitrine, référencées
par les moteurs de recherche. `pseudo` vaut actuellement toujours `null` et
l'email ou l'identifiant utilisateur ne sont jamais exposés. En revanche,
l'identifiant public d'un ticket est le même que celui retourné à son
propriétaire par `GET /me/raffle-tickets`. Une personne ayant accès à cette
réponse authentifiée peut donc corréler un ticket public à une participation.
Ces identifiants sont pseudonymes et ne garantissent pas l'absence de données
personnelles. Aucun parcours de consentement à la publication du pseudo n'est
implémenté.
`GET /raffles/:id/result` répond `404` tant que le tirage n'est pas en statut
`TIRE`, afin que le seed et les gagnants restent secrets. La liste publique
des participants est distincte : elle n'est servie qu'après le passage à
`EN_ATTENTE_BEACON` et le gel persistant du manifeste, avant la ronde drand. Les
métadonnées de commitment, chaîne,
ronde planifiée, empreinte et compte sont publiques afin que l'engagement soit
observable avant la révélation. Le seed, la randomness et la signature du
beacon figurent dans le résultat publié après `TIRE`. La preuve du snapshot et
la liste ordonnée restent accessibles pendant 365 jours après
`resultatPublieAt`; après cette échéance, le résultat masque seed et détails
des tickets et l'endpoint participants retourne une liste vide.
La maintenance supprime aussi le seed serveur brut dans la même fenêtre. Le
commitment SHA-256 et la graine finale restent dans l'historique, mais ne
remplacent pas le seed initial pour une vérification indépendante.

Vérifier un tirage soi-même : récupérer le seed révélé et la preuve du beacon
sur `GET /raffles/:id/result`, la liste complète des tickets sur
`GET /raffles/:id/participants`, contrôler que le condensé SHA-256 du manifeste
canonique correspond à `empreinteParticipants`, vérifier la signature drand
et le numéro exact de ronde, puis rejouer l'algorithme décrit dans
[02-architecture.md](02-architecture.md#modèle-de-tirage-au-sort). Le
résultat obtenu doit être identique aux gagnants publiés.

La spécification bit-à-bit du rejeu, son encodage, le flux pseudo-aléatoire et
un vecteur d'entrée/sortie fixe sont publiés dans
[05-security.md](05-security.md#6-intégrité-du-tirage-au-sort). Le vecteur a
été calculé avec Python `hashlib`/`struct` puis comparé au module TypeScript
compilé; il donne la même empreinte, graine finale et séquence de gagnants.
Le dépôt ne fournit pas de script CLI autonome: le rejeu hors du code de
production demande une implémentation conforme à cette spécification.

Le mécanisme technique de grattage V1.0 peut attribuer un ticket; ses
probabilités et règles d'octroi restent à valider comme règle produit. En
V1.1, un ticket peut être acheté dans la boutique via une offre liée à un
tirage ouvert. Son prix est configuré par article dans le catalogue en points
gagnés; aucune valeur fixe ni taux de conversion monétaire n'est présumé. Un
achat de ticket crée un `RaffleTicket` rattaché
au tirage et au compte, dans la transaction de débit des points. Les règles
juridiques et le règlement associé restent une validation séparée; ce contrat
technique ne vaut pas conformité juridique.

## Administration (accès restreint, à sécuriser en priorité avec l'agent cybersécurité)

Tous les endpoints `/admin/*` sont protégés par `AdminGuard`
(`backend/src/auth/guards/admin.guard.ts`), qui exige un rôle `ADMIN` sur
le compte authentifié par le JWT de session web (cookie ou en-tête
`Authorization`). Le jeton d'extension navigateur n'est jamais accepté
sur ces routes : un accès admin ne peut jamais se faire via ce
credential distinct. Un appel sans session valide échoue en `401`, un
appel authentifié mais sans rôle `ADMIN` échoue en `403`. Voir
docs/05-security.md pour le mécanisme de désignation du premier compte
administrateur.

`GET /admin/users/summary` renvoie les agrégats non identifiants
`{ "total": number, "actifs": number, "desactives": number,
"nouveaux7Jours": number }`. Les trois premiers portent sur l'ensemble des
comptes; `nouveaux7Jours` compte les créations des 168 dernières heures selon
l'horloge UTC du serveur. L'endpoint est couvert par le même `AdminGuard` et
reste séparé de `GET /admin/users`, qui ne renvoie qu'une liste limitée à 100.

`GET /admin/users?search=...` renvoie au plus 100 comptes avec le solde de
points `soldePoints` et les compteurs agrégés `_count.raffleTickets` et
`_count.scratchCards`. La réponse ne contient pas le détail des cartes à
gratter.

- `POST /admin/raffles` : crée un tirage et ses lots. Le corps n'accepte ni
  seed, ni commitment fourni par l'admin, ni entropie ou ronde drand. Le
  serveur crée le seed de 32 octets, son commitment et la ronde prévue.
- `PATCH /admin/raffles/:id` : modification du titre et de la description d'un tirage `OUVERT`; les lots ne peuvent être remplacés qu'avant toute participation et avant le gel. La date de tirage est immuable dès qu'elle est engagée avec la ronde drand; une tentative de la changer répond `409`. Les tirages gelés, publiés ou autrement non `OUVERT` sont immuables.
- `POST /admin/raffles/:id/draw` : déclenche le même chemin serveur idempotent
  que le worker, sans corps de requête. Si la ronde préengagée est absente,
  indisponible ou invalide, répond `409`; aucun gagnant ni résultat `TIRE`
  n'est publié et aucune ronde/graine de secours n'est choisie. Après le gel,
  le statut `EN_ATTENTE_BEACON` et le snapshot restent persistés pour une
  nouvelle tentative. Si le round préengagé est déjà passé avant le gel, le
  statut terminal `RONDE_MANQUEE` est enregistré; l'API renvoie aussi `409`,
  le seed brut est supprimé, aucun snapshot, gagnant ni audit n'est publié et
  le retry ne remplace pas le round.
- `GET /admin/announcements` : liste les annonces administrables, y compris les annonces désactivées.
- `PATCH /admin/announcements/:id` : modifie une annonce et journalise l'action.
- `DELETE /admin/announcements/:id` : archive une annonce sans supprimer son historique.
- `GET /admin/fraud/flags` : liste des comptes/sessions signalés par les règles anti-fraude
- `GET /admin/dashboard/summary` : agrégat borné du cockpit administrateur. Le
  champ `lots` expose, pour chaque lot actif renvoyé, `id`, `nom`, `quantite`,
  `valeurEstimee`, `imageUrl` (URL HTTPS du média réel ou `null`) et le titre
  du tirage associé. Le client doit afficher un état neutre si `imageUrl` est
  nul ou si la ressource média est indisponible, sans inventer d'image.
- Voir les routes `GET|POST /admin/shop/items`, `PATCH|DELETE
/admin/shop/items/:id`, `POST /admin/shop/items/:id/codes` et
  `GET /admin/shop/purchases` dans la section Boutique.
- `POST /admin/sponsors` : crée un sponsor associé aux lots; accepte
  `{ nom, logoUrl?, siteUrl?, publie? }`; `siteUrl` est une URL HTTPS
  facultative avec protocole explicite.
- `GET /admin/sponsors` : liste des sponsors et le nombre de lots associés
- `PATCH /admin/sponsors/:id` : modifie `nom`, `logoUrl`, `siteUrl`, `actif`
  ou `publie`; `siteUrl` accepte une URL HTTPS facultative.
- `GET /public/partners` : retourne uniquement les partenaires publiés avec
  `{ id, nom, logoUrl, siteUrl }`; `siteUrl` vaut `null` lorsqu'aucun site
  n'est renseigné.
- `POST /admin/announcements` : code observé, création d'un message
  d'actualité (titre, texte, période d'affichage). Cible : création en
  `DRAFT`; publication séparée.
- `PATCH /admin/announcements/:id` : code observé, modification ou
  activation/désactivation. Cible : édition sans changement implicite de
  statut; mutations d'état par actions explicites.
- `POST /admin/announcements/:id/publish` publie explicitement un brouillon;
  `DELETE /admin/announcements/:id` archive; le chemin existant
  `POST /admin/announcements/:id/restore/:eventId` restaure l'instantané
  référencé dans l'historique. Les transitions `DRAFT` / `PUBLISHED` /
  `ARCHIVED`, les réponses idempotentes et les conflits `409` sont détaillés
  dans [la conception du cycle de vie](design/announcement-lifecycle-2026-10-22.md).
- `GET /announcements/active` : annonces publiques actives à afficher dans le dashboard viewer (endpoint public). La réponse contient uniquement `id`, `titre`, `texte`, `debutAt` et `finAt`, triés par date de création puis identifiant décroissants. Le contenu libre n'est pas traduit par l'API.
- `GET /viewer/announcements?cursor=<opaque>` : réservé à un JWT valide; accepte `VIEWER` et `ADMIN` afin que les comptes administrateurs puissent utiliser leur dashboard viewer. Limite de 60 requêtes par minute. Retourne uniquement les annonces `PUBLISHED`, même si la période est future ou expirée, et exclut `DRAFT` et `ARCHIVED`. Pagination, tri décroissant `(createdAt, id)`, limite de 50 éléments et projection de champs publics restent inchangés. L’état lu reste local au profil et au navigateur.
- `POST /viewer/announcements/unread-count` : session authentifiée `VIEWER` ou `ADMIN`, limite de 60 requêtes par minute. Corps `{ "readIds": string[] }`, IDs uniques de 1 à 64 caractères, au plus 1 000 par requête. Retourne `{ publishedCount, readPublishedCount, publishedSetFingerprint }` pour les annonces `PUBLISHED`, y compris futures et expirées. Le serveur ne conserve aucun état de lecture; le navigateur envoie les IDs mémorisés localement et peut répartir les grands ensembles en lots. Le client vérifie que le nombre et l’empreinte de l’ensemble publié restent identiques entre les lots avant d’afficher le compteur.
- `PATCH /admin/fraud/flags/:id` : changement du statut d'un signalement
  (`OUVERTE`, `EXAMINEE`, `IGNOREE`)
- `GET /admin/content` et `POST /admin/content` : consultation et création de brouillons éditoriaux versionnés.
- `PATCH /admin/content/:id`, `POST /admin/content/:id/publish`, `POST /admin/content/:id/unpublish` : nouvelle version, publication et dépublication.
- `GET /content/:type/:slug?locale=fr` : lecture publique du contenu publié uniquement.

## Temps réel (WebSocket)

En complément de l'API REST, le backend expose une Gateway WebSocket
(Socket.io) décrite dans
[02-architecture.md](02-architecture.md#temps-réel-websocket). Événements
poussés côté client, dans la room privée de l'utilisateur authentifié :

- `points:updated` : nouveau solde de points après un gain
  (`{ soldePoints, montant, type }`)
- `streak:updated` : progression du streak, y compris remise à zéro
  (`{ streakActuel, streakMax }`)
- `scratch-card:unlocked` : nouvelle carte à gratter disponible
  (`{ carteId, streakPalier }`)
- `extension:pairings-updated` : état des appareils associés modifié après
  une association ou une révocation (`{ raison: "appariement" | "revocation" }`).
  Le client relit alors `GET /extension/pairings`; aucune donnée d'appareil
  ni aucun secret n'est transporté dans l'événement.
- `raffle:status` (room `raffles`) : changement de statut d'un tirage
  (`{ raffleId, statut }`). Pas encore émis : l'ouverture et la clôture
  manuelles relèvent du back-office administrateur, et le tirage
  automatique clôture et tire dans la même transaction.
- `raffle:result` (room `raffles`) : résultat publié, diffusé à tous les
  clients connectés (`{ raffleId, graineAleatoire, empreinteParticipants,
resultatPublieAt, nombreTickets, gagnants: [{ lotId, ticketId }] }`)

Détails de connexion :

- Le JWT est lu dans le cookie de session envoyé avec la poignée de main
  Socket.io, à défaut dans le champ `auth.token`, à défaut dans l'en-tête
  `Authorization: Bearer` (voies réservées aux clients sans cookie, comme
  l'extension navigateur). Une connexion sans token valide est fermée
  immédiatement.
- Une poignée de main portant le cookie de session doit présenter un
  en-tête `Origin` figurant dans `CORS_ORIGINS`, sinon elle est refusée
  avant même la vérification du token (même règle que les requêtes
  mutantes HTTP). Chromium peut omettre `Origin` sur un handshake
  same-origin : dans ce seul cas, le backend reconstruit exactement
  `protocole://Host` depuis `x-forwarded-proto` ou `encrypted` et l'accepte
  uniquement si cette origine complète figure dans `CORS_ORIGINS`. Un host
  non déclaré, un protocole absent/invalide ou une origine tierce restent
  refusés. Les clients sans cookie ne sont pas concernés.
- La room privée est dérivée du JWT côté serveur (`user:<userId>`) : le
  client ne l'indique jamais lui-même.
- Les événements de tirage sont diffusés sur une room commune `raffles`
  que tout client authentifié rejoint automatiquement (choix V1.0, voir
  [02-architecture.md](02-architecture.md#implémentation-de-la-gateway)).
  Leur contenu est celui déjà exposé publiquement par
  `GET /raffles/:id/result` : aucun identifiant utilisateur n'y figure.

## Conventions

- Authentification par JWT porté par le cookie de session, avec repli sur l'en-tête `Authorization: Bearer` pour les clients qui n'ont pas ce cookie (extension navigateur), sur tous les endpoints hors `/auth/*` et hors endpoints publics explicitement listés (`GET /raffles*`, `GET /announcements/active`), et sur la poignée de main WebSocket.
- Rate limiting systématique sur les endpoints sensibles (`heartbeat`, `extension/pairing-token`, `extension/pair`, `shop/purchase`, `scratch-cards/:id/scratch`) et sur les connexions WebSocket, détaillé en [05-security.md](05-security.md).
- Toutes les réponses d'erreur suivent un format uniforme (code, message, correlation_id) pour faciliter le suivi côté cybersécurité et support.

### Médias des lots

Les lots exposent `imageUrl`, une URL HTTPS fournie par le catalogue réel. Le
champ est nullable quand aucun média n'est disponible. L'API ne génère ni
miniature ni image de remplacement : les clients doivent afficher un état
neutre lorsque `imageUrl` vaut `null` ou que la ressource échoue.

## E-mails transactionnels Hostinger (contrat courant)

Cette section décrit les routes et l'adaptateur actuellement implémentés pour
la récupération du mot de passe, la vérification e-mail et le formulaire de
contact. Le transport est implémenté dans le code. Sa configuration effective dans le
runtime n’a pas été vérifiée.

État constaté dans le code: les routes reset, confirmation,
confirmation d'adresse, renvoi authentifié et contact sont présentes.
`MailModule` injecte `HostingerMailTransport`, qui appelle l'API Mail officielle
uniquement si `HOSTINGER_MAIL_API_TOKEN` et
`HOSTINGER_MAIL_MAILBOX_RESOURCE_ID` sont tous deux configurés côté serveur.
Sans configuration ou si l'API échoue, reset/vérification restent neutres et
contact retourne une erreur générique; les tentatives de vérification non
envoyées ne bloquent pas l'inscription. La confirmation reset change le mot
de passe et révoque les sessions atomiquement. La confirmation e-mail renseigne
`emailVerifiedAt`; le crédit de parrainage a déjà été écrit atomiquement lors
de l'inscription. Aucun `EmailOutbox` n'est
implémenté; les mentions d'outbox ci-dessous désignent une évolution future.
Le token Mail API `skkup-local-dev` a été créé pour la mailbox autorisée. La
lecture seule `GET /api/v1/me` a répondu HTTP 403; le `resourceId` n’est donc
pas confirmé. Le secret n’est pas dans le dépôt, le runtime n’a pas été vérifié
et aucun message réel n’a été envoyé.

- `POST /auth/password-reset/request` reçoit `{ email }` et répond toujours
  `202` avec le même corps neutre, que l'adresse existe ou non. Si elle
  correspond à un compte, créer un jeton distinct de 32 octets CSPRNG et
  stocker uniquement son hash. Le jeton expire après 1 heure. Dans le code
  courant l'envoi est synchrone; si le transport échoue, le jeton est supprimé
  et l'endpoint garde sa réponse générique. La cible de fiabilité peut migrer
  vers l'outbox décrite dans le modèle.
- Le backend génère un lien vers
  `${FRONTEND_PUBLIC_URL}/reinitialiser-mot-de-passe#token=<jeton>`. Le fragment
  est transmis au navigateur dans le lien; le backend ne purge pas ce fragment
  côté client. Le bootstrap frontend le capture puis retire le fragment avant
  l'hydratation et tout chargement de ressource tierce ou d'outil analytique.
  La route redirige ensuite vers `/connexion`, où le formulaire de nouveau mot
  de passe s'ouvre dans une modale et consomme le jeton via l'endpoint de
  confirmation existant.
  Le formulaire envoie ensuite
  `POST /auth/password-reset/confirm` avec `{ token, nouveauMotDePasse }`. La
  confirmation consomme le jeton et change le hash du mot de passe dans une
  seule transaction, incrémente `sessionVersion`, puis invalide les sessions
  par le mécanisme existant. Réponse `204` en succès, `400` pour jeton
  invalide, expiré ou déjà consommé.
- À l'inscription, le service crée un jeton de vérification de 32 octets,
  stocke son hash (jamais le jeton brut) et tente l'envoi. Le jeton expire
  après 24 heures; après échec d'envoi, le code le supprime et laisse
  l'inscription aboutir. Le renvoi exposé est
  `POST /auth/email-verification/resend`, authentifié, réponse `202` neutre.
  Son appel dépend de la configuration Mail API. Aucun endpoint
  `/auth/email-verification/request` n'est défini.
- À la création du compte, le backend associe les empreintes SHA-256 versionnées
  des sources françaises fournies le 26 décembre 2026 aux deux acceptations, puis
  enregistre séparément les horodatages des accords et de l'attestation. Les
  comptes déjà présents n'acquièrent pas de preuve rétroactive. Après
  consommation réussie du jeton de vérification, le mail de bienvenue rappelle
  la date et les références acceptées et fournit les deux liens datés
  `/conditions-generales/2026-12-26` et `/reglement/2026-12-26`, qui redirigent
  vers les modales correspondantes sans rendre de pages autonomes.
- Le payload `POST /auth/register` accepte le champ facultatif
  `codeParrainage`, composé de 12 caractères hexadécimaux. Tout compte possède
  un code unique, disponible à son titulaire via `GET /auth/referral-code`
  (session requise) et renvoyé après inscription. Un code absent n'ajoute pas
  de relation; un code inconnu ou l'auto-parrainage est refusé avant la
  création du compte. La relation filleul-parrain est fixée à la création et
  ne peut pas être remplacée. Le backend envoie une notification au filleul et
  une au parrain, si Mail API est configurée. Le message au parrain ne révèle
  pas l'adresse e-mail du filleul. La transaction d'inscription crédite +15
  points à chaque partie avec deux écritures `REFERRAL_BONUS`; l'unicité de
  l'inscription empêche le rejeu de crédit. Envoi best-effort synchrone, sans
  reprise/outbox après erreur.
- Le backend génère un lien vers
  `${FRONTEND_PUBLIC_URL}/verifier-email#token=<jeton>`. Le fragment est
  transmis au navigateur; le backend ne purge pas ce fragment côté client. Le
  frontend doit le lire puis le retirer de l'URL avant tout chargement de
  ressource tierce ou d'outil analytique. Cette protection frontend n'est pas
  attestée par l'implémentation backend. La page envoie ensuite
  `POST /auth/email-verification/confirm` avec
  `{ token }`. En transaction, le serveur valide et consomme le jeton et
  renseigne `emailVerifiedAt`. La relation de parrainage et les points associés
  sont créés dès l'inscription et n'attendent pas cette vérification.
- `POST /contact` reçoit `{ name, email, subject, message }`. Le DTO limite le
  nom à 100 caractères, l'adresse e-mail à 254, le sujet à 120 et le message à
  5 000; les minima sont respectivement 2, 3 et 10 caractères pour le nom, le
  sujet et le message. Destinataire fixe `contact@skkup.fr`. L'expéditeur
  effectif est l'adresse principale de la mailbox Hostinger autorisée (l'API ne permet pas
  de définir `from` ni `reply_to`); l'adresse validée fournie par le visiteur
  figure dans le contenu du message. Le client ne choisit pas le destinataire.
  Le contrôleur retourne `202` lorsque l'API accepte l'envoi (`204` Hostinger)
  et une erreur générique si la configuration manque ou si l'API échoue. Cette
  acceptation ne prouve pas la remise finale au destinataire. Ne pas conserver
  le corps du message.
- Les URL sont construites uniquement depuis `FRONTEND_PUBLIC_URL`, HTTPS
  obligatoire en production. Le backend place le jeton dans le fragment URL,
  mais ne contrôle pas le comportement de la page frontend. Le retrait du
  fragment avant toute navigation, ressource tierce ou analytique, ainsi que
  `Referrer-Policy: no-referrer`, doivent être vérifiés dans le frontend avant
  d'être considérés comme des protections effectives.
- Quotas du contrôleur courant: reset/request 3/heure par clé d'anonymat/IP;
  reset/confirm et verification/confirm 5/heure par clé de suivi; verification/resend
  3/heure par compte et IP. Le guard contact est actif à 3/heure par clé de
  suivi, en plus du préfiltre global 120/minute/IP. Cible réversible:
  reset 3/heure par adresse, 10/15 min/IP et 10 confirmations/min/IP;
  vérification 3/heure + 10/jour/compte et 10/min/IP; contact 5/heure +
  10/jour/IP. Les ajustements doivent se refléter dans le guard effectif.
- Les quotas de demande reset/vérification gardent un corps générique pour
  compte absent/existant. Le guard peut néanmoins répondre `429` lorsque la
  limite est atteinte. Les compteurs NestJS sont conservés en mémoire par
  processus: ils sont réinitialisés au redémarrage et ne sont pas partagés entre
  plusieurs instances. La latence de la demande reset peut varier selon
  l’existence du compte, car l’envoi est synchrone; le statut et le corps neutres
  ne masquent donc pas complètement ce canal temporel.
- Le port applicatif utilise `HostingerMailTransport` côté backend. Le transport
  est optionnel/config-driven: il appelle `POST
/api/v1/mailboxes/{mailboxResourceId}/send` seulement si le jeton Mail API et
  le resource ID sont configurés. Le payload utilise `display_name: "Skkup"`;
  l'API impose l'adresse principale de la mailbox comme From et ne propose ni
  `from` ni `reply_to`. Le propriétaire autorise ce From principal, y compris
  pour les automatismes. `contact@skkup.fr` est le destinataire fixe des
  formulaires, jamais leur expéditeur. Aucun SMTP ni repli SMTP. La réponse
  `204` signifie accepté pour distribution, sans garantie de remise finale.
  Cible d'évolution: enregistrer reset/vérification et outbox dans la
  transaction, chiffrer sa charge utile, envoyer après commit et limiter à
  trois tentatives. Le compte demeure créé si la vérification ne peut être
  envoyée.
- Les logs ne contiennent ni jeton, ni contenu, ni adresse complète. Ils
  contiennent le type de modèle, l'identifiant de requête, le résultat et le
  code fournisseur expurgé. Les payloads ne sont jamais retournés par l'API.
