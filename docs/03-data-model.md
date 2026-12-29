---
last_updated: 2026-12-23
---

# 03. Modèle de données

Ce document décrit le contrat conceptuel et, dans la matrice ACT-03 ci-dessous, l'état observé du schéma et du code applicatif textuels. Les champs effectivement implémentés sont définis dans `backend/prisma/schema.prisma`; les finalités de la matrice sont des déductions techniques à partir des noms et usages du code, pas des finalités ou règles juridiques approuvées.

## Diagramme entité-relation

```mermaid
erDiagram
    USER ||--o{ LINKED_PLATFORM_ACCOUNT : "lie"
    USER ||--o{ EXTENSION_PAIRING_TOKEN : "demande"
    USER ||--o{ EXTENSION_PAIRING : "apparie"
    USER ||--o{ WATCH_SESSION : "regarde"
    USER ||--o{ POINTS_TRANSACTION : "gagne"
    USER ||--o{ RAFFLE_TICKET : "possede"
    USER ||--o{ SHOP_PURCHASE : "achete"
    USER ||--o{ SCRATCH_CARD : "recoit"
    USER ||--o{ ANNOUNCEMENT : "publie (admin)"

    WATCH_SESSION ||--o{ POINTS_TRANSACTION : "credite"
    SHOP_PURCHASE ||--o| POINTS_TRANSACTION : "debite"
    SHOP_ITEM ||--o{ SHOP_PURCHASE : "vend"
    SHOP_ITEM ||--o{ SHOP_DIGITAL_CODE : "stocke"
    SHOP_PURCHASE ||--o| SHOP_DIGITAL_CODE : "attribue"
    SHOP_PURCHASE ||--o| RAFFLE_TICKET : "cree"
    RAFFLE ||--o{ SHOP_ITEM : "offre des tickets"

    RAFFLE ||--o{ RAFFLE_LOT : "propose"
    RAFFLE ||--o{ RAFFLE_TICKET : "recoit"
    RAFFLE ||--o{ RAFFLE_WINNER : "designe"

    RAFFLE_LOT ||--o| RAFFLE_WINNER : "attribue"
    RAFFLE_TICKET ||--o| RAFFLE_WINNER : "gagne"

    USER {
        string id
        string email
        string role
        int soldePoints
        int streakActuel
    }
    LINKED_PLATFORM_ACCOUNT {
        string id
        string platform
        string externalAccountId
    }
    EXTENSION_PAIRING_TOKEN {
        string id
        string tokenHash
        datetime expireAt
        datetime consommeAt
    }
    EXTENSION_PAIRING {
        string id
        string tokenHash
        datetime expireAt
        datetime revoqueAt
    }
    WATCH_SESSION {
        string id
        string platform
        string source
        int dureeValideeSecondes
        string statut
    }
    POINTS_TRANSACTION {
        string id
        string type
        int montant
    }
    SHOP_ITEM {
        string id
        string type
        string nom
        int costPoints
        boolean active
        int maxPerUser
    }
    SHOP_PURCHASE {
        string id
        string itemType
        string itemName
        int costPoints
        string status
        string idempotencyKey
    }
    SHOP_DIGITAL_CODE {
        string id
        string codeCiphertext
        string codeHash
        string status
    }
    RAFFLE {
        string id
        string titre
        string statut
        string graineAleatoire
    }
    RAFFLE_LOT {
        string id
        string nom
        decimal valeurEstimee
    }
    RAFFLE_TICKET {
        string id
        datetime createdAt
    }
    RAFFLE_WINNER {
        string id
        datetime notifieAt
    }
    SCRATCH_CARD {
        string id
        int streakPalier
        boolean grattee
    }
    ANNOUNCEMENT {
        string id
        string titre
        boolean actif
    }
    STREAM {
        string id
        string plateforme
        string identifiantChaine
        boolean actif
    }
```

## Entités principales

### User

- id, email, mot de passe (hash), pseudo, date de création
- role (`VIEWER` par défaut, `ADMIN`) : conditionne l'accès aux
  endpoints `/admin/*`. Aucun endpoint ne permet à un compte de
  s'auto-élever ; voir docs/05-security.md pour le mécanisme de
  désignation du premier administrateur.
- streak_actuel, streak_max, derniere_visite_at
- solde_points
- Extension proposée ADR-022, non implémentée: `emailVerifiedAt` pour la
  vérification du compte avant crédit de parrainage.

### LinkedPlatformAccount

- id, user_id, plateforme (`TWITCH`, `YOUTUBE`, `FACEBOOK`, `KICK` selon
  l'énumération Prisma), identifiant externe, credential éventuellement
  chiffré, date de liaison.
- Cette entité de liaison n'est pas une méthode d'inscription ou de connexion
  Skkup; l'authentification des comptes Skkup reste native en V1.0.

### ExtensionPairingToken (code d'appariement)

- id, user_id, token_hash (empreinte SHA-256 du code, jamais le code),
  expire_at, consomme_at, created_at
- Code à usage unique généré par `POST /extension/pairing-token` et saisi
  dans l'extension. Durée de vie courte (5 minutes) ; `consomme_at`
  matérialise l'usage unique, la consommation étant conditionnée à
  `consomme_at IS NULL` pour rester atomique face à deux échanges
  simultanés.

### ExtensionPairing (appareil apparié)

- id, user_id, token_hash (empreinte SHA-256 du jeton d'accès),
  expire_at, revoque_at, created_at
- Jeton opaque de longue durée (30 jours) que l'extension présente en
  `Authorization: Bearer`. Volontairement pas un JWT : `revoque_at`
  permet de couper l'accès d'un appareil immédiatement, ce qu'un jeton
  signé ne permettrait qu'à son expiration. Un seul appareil peut être actif
  par compte à la fois; un nouvel appariement devient possible après révocation
  ou expiration de l'appareil courant.

### WatchSession

- id, user_id, plateforme, identifiant du stream
- debut_at, dernier_heartbeat_at, duree_validee_secondes
- statut (en_cours, terminee, invalidee)
- dernier_intervalle_secondes, intervalles_identiques_consecutifs :
  champs anti-fraude, utilisés pour détecter des heartbeats envoyés à un
  intervalle rigoureusement identique (signature d'un script), voir
  [05-security.md](05-security.md).

### Stream

- id, plateforme (`TWITCH`, `YOUTUBE`, `FACEBOOK`, `KICK` selon l'énumération
  Prisma), identifiant de la chaîne,
  nom affiché, actif (booléen), created_at
- Le catalogue public et son endpoint `GET /streams` sont retirés. Les lignes
  `Stream` restent dans le schéma et ne sont pas supprimées; `WatchSessionsService`
  les consulte uniquement pour appliquer le bonus partenaire configuré aux
  sessions de visionnage. L'extension conserve l'ouverture des sessions, les
  heartbeats et les crédits `WATCH_TIME` admissibles. Aucun catalogue public,
  route d'administration de récompense ou affichage de chaînes ne dépend plus
  de cette table.

### PointsTransaction

- id, user_id, type (visite_quotidienne, watch_time, carte_a_gratter,
  ajustement_admin, shop_purchase, referral_bonus), montant, watch_session_id optionnel,
  shop_purchase_id optionnel unique, created_at
- `montant` est positif pour un crédit, négatif pour un achat boutique et nul
  pour une activité sans crédit. Le plafond journalier de visionnage somme
  uniquement les transactions `WATCH_TIME`.
- `REFERRAL_BONUS` crédite +15 points au parrain et au filleul dans la
  transaction d'inscription via code (ADR-025).
- Extension proposée ADR-022: une clé d'idempotence unique nullable assure
  qu'une récompense métier ne peut créer deux crédits lors d'une reprise.
  Les anciens enregistrements gardent une clé nulle.

### ShopItem (article du catalogue)

- id, type (`PROMO_CODE`, `GIFT_CARD`, `RAFFLE_TICKET`), nom, description,
  image_url optionnelle, cost_points positif, active, max_per_user optionnel,
  raffle_id optionnel, created_at, updated_at
- Un ticket boutique doit référencer un tirage; les autres récompenses ne
  peuvent pas être associées à un tirage. Les lots `RaffleLot` des prix de
  tirage restent une entité séparée et ne sont pas déplacés dans ce catalogue.
- Les offres ticket ne sont visibles et achetables que pendant la fenêtre d'un
  tirage ouvert. Les prix sont fixés par article, sans taux de conversion
  monétaire.

### ShopPurchase (commande)

- id, user_id, shop_item_id, idempotency_key, item_type, item_name,
  cost_points, status, created_at, retention_expires_at
- Le nom, le type et le coût sont des instantanés de l'article au moment de
  l'achat. La contrainte unique `(user_id, idempotency_key)` protège contre les
  doubles clics et répétitions réseau. Chaque achat porte une quantité de 1.
- Le débit de `soldePoints`, l'achat, la transaction de points et l'attribution
  d'un code ou d'un ticket sont écrits dans la même transaction PostgreSQL.
- Après clôture du compte, l'achat est détaché et conservé 12 mois. À
  échéance, la commande est supprimée avec son code numérique associé; aucune
  commande encore liée à un compte n'est purgée.

### ShopDigitalCode (unité de stock numérique)

- id, shop_item_id, code_ciphertext, code_hash unique, key_version, status,
  purchase_id unique optionnel, assigned_at, created_at
- Les codes promo et bons sont chiffrés avec AES-256-GCM à l'import; seule
  l'empreinte non réversible est indexée pour empêcher les doublons.
- L'Admin voit uniquement les quantités disponibles/attribuées. Le code clair
  n'est révélé qu'à l'acheteur via `/me/shop/purchases/:id/code`, avec réponse
  `no-store`; la clé `SHOP_CODE_ENCRYPTION_KEY_V1` reste dans le gestionnaire
  de secrets, jamais dans PostgreSQL ou les journaux.
- L'envoi par email est ultérieur et hors de cette version. Une clé de
  chiffrement et sa sauvegarde rotatable sont des prérequis avant d'importer
  des codes réels ou d'activer la boutique en production.

### Raffle (tirage au sort)

- `id`, `titre`, `description`, `dateOuverture`, `dateTirage`, `statut`
- `randomnessProtocolVersion` distingue `drand-quicknet-v1` des protocoles historiques.
- `legacySeedCommitment` garde le commitment de l'ancien flux sans le
  présenter comme une preuve du protocole drand.
- Pour `drand-quicknet-v1`, les métadonnées comprennent le hash de chaîne épinglé, le
  numéro de ronde décimal, son heure prévue, `participantsFrozenAt`, la
  randomness et la signature vérifiées, l'empreinte et le nombre des
  participants, `drawAlgorithmVersion` et `resultatPublieAt`.
- À la fermeture des inscriptions, le statut passe à `EN_ATTENTE_BEACON` dans la même
  transaction que l'enregistrement de `participantsFrozenAt` et du snapshot.
  Les retries gardent cet état et ne créent pas de gagnant ni d'audit tant que
  le beacon attendu n'est pas valide. `TIRE` est réservé à la transaction qui
  publie les gagnants et les preuves.
- Si l'échéance du round fixe est passée avant le gel, le tirage passe à
  `RONDE_MANQUEE`, état terminal sans snapshot, ronde de remplacement, gagnant
  ni audit. Le seed brut est supprimé dans la transaction terminale; restent
  l'engagement, la version et la date. Les tickets liés ne peuvent plus être
  affectés à ce tirage, et aucune preuve publique n'est créée.
- `CLOTURE` reste dans l'enum pour les lignes historiques; le protocole actuel
  suit `OUVERT` → `EN_ATTENTE_BEACON` → `TIRE`, ou `OUVERT` → `RONDE_MANQUEE`
  si la ronde fixe est déjà passée avant le gel. `RONDE_MANQUEE` est terminal
  et ne possède pas de snapshot publié.
- `graineAleatoire` est nullable et n'est renseignée qu'à la publication du
  résultat; le secret préengagé avant le tirage est gardé dans
  `RaffleServerSeed` afin que les lectures ordinaires du modèle `Raffle` ne
  puissent pas l'inclure par inadvertance.
- Les tirages legacy terminés restent historiques. À l'adoption serveur d'un
  tirage legacy encore ouvert, son ancien engagement est conservé comme
  historique, mais un seed serveur et une ronde future sont attribués. Cela
  ne crée pas une preuve drand rétroactive.

### RaffleServerSeed

- `raffleId` est la clé primaire et la référence unique à `Raffle`.
- `seed` contient le secret serveur de 32 octets encodé en hexadécimal avant
  le tirage. Il est lu uniquement par le traitement de tirage et ne doit pas
  être retourné par les vues admin/public ordinaires.
- La suppression du tirage supprime ce secret en cascade; après publication,
  le seed révélé est disponible via le résultat public pendant 365 jours. À
  l'expiration de cette fenêtre, la maintenance supprime la ligne brute
  `RaffleServerSeed`; l'engagement SHA-256 et la graine finale historique du
  tirage restent, sans permettre une nouvelle vérification indépendante du
  seed initial.

### RaffleDrawParticipant

- Une ligne par ticket du manifeste gelé : `raffleId`, `ticketId`, `position`.
- La clé composée (`raffleId`, `ticketId`) interdit un doublon et une
  contrainte unique sur (`raffleId`, `position`) fixe un ordre sans ambiguïté.
- Le modèle n'a volontairement pas de relation vers `User` ou `RaffleTicket`.
  Le snapshot ordonné peut donc survivre à l'anonymisation ou à la purge des
  tickets opérationnels sans garder une relation directe à un compte.
- Le manifeste est conservé 365 jours après `resultatPublieAt`, puis purgé
  avec les autres éléments publics de preuve suivant la politique de
  conservation.
- Le worker de maintenance ne purge pas le seed brut ni le manifeste avant la
  publication du résultat et l'expiration de ces 365 jours.

### RaffleLot (lot)

- id, raffle_id, nom, valeur_estimee, quantite, fournisseur

### RaffleTicket

- id, raffle_id nullable, user_id, shop_purchase_id optionnel unique,
  source_scratch_card_id optionnel unique, created_at
- Un ticket peut provenir d'un gain de `ScratchCard` ou de l'achat d'une offre
  liée au tirage ouvert. Pour un ticket acheté, l'inscription au tirage et le
  débit de points sont atomiques.
- ADR-030: un gain Premium sans tirage ouvert crée un ticket de tirage en
  attente, avec `raffle_id = null` et une source `ScratchCard` unique. Un
  viewer peut ensuite affecter explicitement ce ticket à un tirage ouvert;
  l'affectation est atomique et crée une entrée additionnelle. Une suppression
  du tirage continue de supprimer les entrées qui lui sont affectées, et ne
  transforme jamais celles-ci en récompenses en attente.
- Contrat d'accès ADR-022, baseline réversible: accès Premium gagné ou acquis
  pour 2 500 points enregistré comme droit générique, non expirant et à usage
  unique. Le droit est lié au tirage ouvert au moment de sa consommation, qui
  crée atomiquement le `RaffleTicket`; aucun ticket orphelin. La sémantique
  doit être confirmée avant activation publique.

### RaffleWinner

- id, raffle_id, lot_id, ticket_id, user_id, notifie_at

### ScratchCard (carte à gratter)

- id, user_id, streak_palier (palier de streak ayant débloqué la carte)
- grattee (booléen), gain_type, gain_montant, created_at, grattee_at
- Modèle cible proposé ADR-022: `classe` (`LEGACY`, `CLASSIC`, `PREMIUM`),
  `origine` (`LEGACY`, `DAILY`, `STREAK_BONUS`, `CARD_REWARD`),
  `grantKey` unique nullable, `rulesetVersion`, et `sourceCardId` unique
  nullable pour l'attribution d'une carte Classic gagnée par une autre.
  Les cartes existantes restent `LEGACY`; aucune récompense historique n'est
  requalifiée ni réattribuée.
- Préparation du résultat persistée avant révélation, comme aujourd'hui; les
  appels répétés révèlent le résultat réservé et ne relancent pas le hasard.

### Referral (parrainage, proposition ADR-022)

- Code de parrainage conservé sous forme d'empreinte, relation unique entre le
  compte inscrit et son parrain, date de vérification d'e-mail et date de
  récompense.
- Attribution: un seul parrain choisi lors de l'inscription; +15 points à
  chaque compte uniquement après vérification de l'adresse e-mail du nouveau
  compte; écritures et soldes idempotents dans une transaction.
- Auto-parrainage et attribution à un compte existant refusés. Les abus
  multi-comptes suivent les contrôles anti-fraude existants, avec limitation
  de débit et revue manuelle; aucune empreinte d'appareil/IP n'est collectée.
- Le flux d'envoi/vérification e-mail et la politique anti-abus doivent être
  implémentés/configurés avant activation; sans cela, le referral reste fermé.
- Baseline technique: code vérifié à l'inscription, un seul parrain par
  compte; finaliser les crédits exactement une fois quand le filleul passe à
  `emailVerifiedAt`. Ne pas ajouter de détection multi-comptes sans règle
  approuvée; les protections existantes restent applicables.
- Modèle cible de vérification e-mail, non implémenté: `emailVerifiedAt`
  nullable sur `User`; `EmailVerificationToken` stocke `userId`, l'adresse
  normalisée visée, le hash unique du jeton, `expiresAt`, `consumedAt` et
  `createdAt`. Le jeton brut n'est jamais persisté; il est à usage unique,
  limité dans le temps et lié au compte/adresse. Baseline proposée: 32 octets
  CSPRNG, 24 h, invalidation de l'ancien jeton au renvoi et suppression du hash
  après consommation; purge quotidienne des expirés. Les durées sont à valider
  selon la matrice de conservation avant migration.
- L'inscription et l'usage du compte restent possibles avant vérification;
  aucun crédit de parrainage n'est attribué avant `emailVerifiedAt`.

### Announcement

- Schéma courant : id, titre, texte, `status` (`DRAFT | PUBLISHED | ARCHIVED`),
  `actif` (booléen conservé pour compatibilité), `debut_at`, `fin_at`,
  `created_by` (admin) et `created_at`.
- Le cycle avec brouillon, publication explicite, archivage réversible et
  restauration est implémenté. La migration mappe les anciennes lignes
  `actif=true` vers `PUBLISHED` et `actif=false` vers `ARCHIVED`, sans
  republication automatique. Voir
  [le cycle de vie des annonces](design/announcement-lifecycle-2026-10-22.md)
  et la migration
  [`announcement_lifecycle_and_kick`](../backend/prisma/migrations/20261023000000_announcement_lifecycle_and_kick/migration.sql).

### Sponsors et signalements anti-fraude

- `Sponsor` : id, nom, logo_url optionnelle, actif, created_at. Un lot peut
  référencer un sponsor ; la suppression du sponsor détache le lot sans le
  supprimer.
- `FraudFlag` : id, user_id, watch_session_id optionnel, type, details,
  statut (`OUVERTE`, `EXAMINEE`, `IGNOREE`), created_at et examinee_at.
  Les détails servent à l'analyse interne et ne sont jamais exposés aux
  utilisateurs. Un administrateur peut seulement changer le statut.

## Contraintes clés à respecter

- Toute variation de `solde_points` doit passer par une `PointsTransaction`
  (source de vérité auditable, pas de mise à jour directe du solde).
- Une `WatchSession` ne peut créditer de points qu'après validation serveur
  des heartbeats (cf. [02-architecture.md](02-architecture.md)).
- Un `RaffleTicket` gagné par une `ScratchCard` ou acheté via la boutique doit
  rester lié au tirage correct. L'achat débite le solde et crée le ticket dans
  une transaction atomique; aucun `RaffleLot` n'est modifié.
- Le tirage (`Raffle.graine_aleatoire` et algorithme) doit être journalisé
  pour permettre un audit indépendant, conformément à
  [10-legal-compliance.md](10-legal-compliance.md).

## ACT-03 — Cartographie des catégories et cycle de vie observé

Cette matrice décrit les entités et champs présents dans le schéma Prisma ainsi
que les mécanismes visibles dans le code applicatif textuel. Elle ne repose sur
aucune inspection de base, seed, média ou donnée réelle. Une relation ou une
durée technique ne constitue pas une politique de conservation.

Pour chaque catégorie, la durée, la base, le point de départ et les exceptions
doivent être déterminés selon la finalité et les obligations réellement
applicables. La décision ADR-026 fixe une baseline Skkup pour cette analyse;
elle ne constitue ni une durée universellement imposée par la CNIL ni une
preuve de purge exécutée. Les tests de contenu de repli français et anglais
vérifient que l'ancienne formule de trois ans après la dernière connexion n'y
figure plus. Le contenu CMS publié n'a pas été relu; sa cohérence reste à
vérifier avant de déclarer la notice réglementaire effectivement à jour.

| Catégorie                                 | Entités et champs effectivement implémentés                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Finalité technique déductible                                                                                                                                                                                                         | Suppression / archivage observé dans le code                                                                                                                                                                                                                                                                                                                                                                                                  | Données liées ou personnelles à vérifier                                                                                                                                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Compte, identité et connexion             | `User`: `id`, `email`, `passwordHash`, `sessionVersion`, `pseudo`, `role`, `actif`, `streakActuel`, `streakMax`, `derniereVisiteAt`, `soldePoints`, `createdAt`, `codeParrainage`, `parrainId`, `emailVerifiedAt`. Le code est unique et la relation `parrainId` est facultative, auto-référente et fixée à l'inscription; un filleul ne peut avoir qu'un parrain. `AuthSession`: `id`, `userId`, `sessionVersion`, `createdAt`, `expiresAt`, `revokedAt`. `LinkedPlatformAccount`: `userId`, `platform`, `externalAccountId`, `oauthTokenEncrypted`, `linkedAt`. `EmailVerificationToken`: `tokenHash`, `revoqueAt`, `createdAt`; `EmailChangeToken`: `newEmail`, `tokenHash`, `expiresAt`, `consumedAt`, `createdAt`; `PasswordResetToken`: `tokenHash`, `expiresAt`, `consumedAt`, `createdAt`. `OAuthState`: `nonceHash`, `provider`, `userId?`, `expiresAt`, `consumedAt`, `createdAt`. Aucun modèle générique nommé `Session` n'est défini; `AuthSession` persiste les sessions de connexion. | Compte et profil; authentification native; liaison potentielle aux comptes plateformes; vérification et changement d'adresse; réinitialisation de mot de passe; état temporaire OAuth et attribution de parrainage pour notification. | `DELETE /auth/account` supprime un compte viewer authentifié après contrôles transactionnels. Les sessions, credentials d'extension, jetons email et identifiants plateformes attachés au compte sont supprimés; les historiques personnels sont détachés ou conservés selon leurs fenêtres. Le endpoint refuse les dossiers qui exigent encore l'identité, dont fraude ouverte, ticket d'un tirage non tiré ou remise de gagnant en attente. | Email et `newEmail`, pseudo, hash de mot de passe, code partageable, identité du parrain, identifiants externes, credential OAuth chiffré, rôle/statut, dates et relations vers activité, gains et signalements.                     |
| Appariement et appareils d'extension      | `ExtensionPairingToken`: `userId`, `tokenHash`, `expireAt`, `consommeAt`, `createdAt`. `ExtensionPairing`: `userId`, `tokenHash`, `expireAt`, `revoqueAt`, `createdAt`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Émission/consommation de codes et authentification/révocation des appareils appariés; seuls des condensats de jetons sont stockés.                                                                                                    | Codes temporaires `ExtensionPairingToken` consommés/expirés: purge après 24 h, fenêtre déjà implémentée. Credentials `ExtensionPairing` expirés/révoqués: baseline de purge après 7 jours; non établie dans le job audité. Les sessions web `AuthSession` expirées/révoquées relèvent aussi de 7 jours, mais constituent une catégorie distincte.                                                                                             | `userId`, horodatages et identifiants d'appareil; vérifier si d'autres journaux d'authentification contiennent des identifiants ou adresses réseau. Le modèle ne montre pas d'adresse IP.                                            |
| Activité de visionnage                    | `WatchSession`: `userId`, `platform`, `streamExternalId`, `source`, `debutAt`, `dernierHeartbeatAt`, `dureeValideeSecondes`, `statut`, `dernierIntervalleSecondes`, `intervallesIdentiquesConsecutifs`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Valider le temps de visionnage, calculer les récompenses et détecter des heartbeats automatisés.                                                                                                                                      | La maintenance clôt les sessions `EN_COURS` inactives par statut et date. À la suppression directe du compte, les sessions actives sont invalidées puis toutes les sessions sont détachées; la fenêtre de conservation de 90 jours part de `dernierHeartbeatAt` et peut donc être déjà échue au moment de la suppression.                                                                                                                     | Identifiant de compte, plateforme/chaîne regardée, source d'activité, durée et horodatages; vérifier les liens indirects vers transactions de points et signalements.                                                                |
| Points et cartes à gratter                | `PointsTransaction`: `userId`, `type`, `montant`, `watchSessionId?`, `createdAt`. `ScratchCard`: `userId`, `streakPalier`, `grattee`, `gainType?`, `gainMontant?`, `createdAt`, `gratteeAt`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Tracer les crédits/débits et calculer solde, progression et gains de cartes.                                                                                                                                                          | À la suppression directe du compte, le ledger est détaché et conservé 12 mois via `retentionExpiresAt`; les cartes à gratter sont supprimées immédiatement. Les relations et preuves de tirage suivent leur traitement distinct.                                                                                                                                                                                                              | `userId`, activité et historique de gains; liens à `WatchSession`, `RaffleTicket` et données de participation. Vérifier les conséquences d'effacement sur l'intégrité et les contestations.                                          |
| Tirages, participations, lots et gagnants | `Raffle`: `titre`, `description`, dates, `statut`, `graineAleatoire`, résultat publié, empreinte/nombre de participants, engagement et entropie. `RaffleLot`: nom, valeur, quantité, fournisseur, `imageUrl`, liens tirage/sponsor. `RaffleTicket`: `raffleId`, `userId`, `createdAt`. `RaffleWinner`: liens tirage/lot/ticket/user, `notifieAt`, `remiseClotureeAt` et acteur admin. `RaffleDrawAudit`: `raffleId`, `adminUserId?`, `executedAt`, `resultHash`, `seedCommitment`. `Sponsor`: nom, logo, état, date.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Administrer les lots et participations, produire et auditer le résultat du tirage.                                                                                                                                                    | Après confirmation admin de remise, 12 mois de conservation; maintenance détache user, acteur et ticket, puis supprime le ticket. Les empreintes agrégées de `RaffleDrawAudit` restent; son lien vers l’administrateur est détaché après 365 jours. Aucun hash individuel de ticket n’est conservé.                                                                                                                                           | `userId` des participants/gagnants, pseudo éventuellement exposé, identifiants de tickets, admin acteur, données de fournisseur/sponsor et contenu libre; vérifier si fournisseur désigne une personne physique.                     |
| Sécurité et fraude                        | `FraudFlag`: `userId`, `watchSessionId?`, `type`, `details`, `statut`, `createdAt`, `examineeAt`. `ContentAuditEvent`: `actorId`, `action`, `entityType`, `entityId`, `metadata`, `createdAt`, `legalHoldUntil?`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Examiner des signaux anti-fraude et conserver une trace des actions d'administration/contenu.                                                                                                                                         | Les `FraudFlag` clos sont purgés après 12 mois. À la suppression directe d'un compte, les signalements clos sont détachés et `details` est remplacé par un texte neutre non identifiant. La suppression refuse un signalement ouvert. Les `ContentAuditEvent` restent protégés par le garde-fou des références d'administration et sont purgés après 365 jours sauf gel actif.                                                                | `details` et `metadata` sont de contenu libre/JSON et peuvent répliquer des données personnelles; les événements relient acteurs, utilisateurs, sessions et objets. Vérifier minimisation, accès, export, effacement et dépendances. |
| Annonces et contenu administrable         | `Announcement`: titre, texte, `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `archivedAt?`, `actif` de compatibilité, fenêtre de dates, `createdById`, `createdAt`. `ManagedContent`: slug/type/locale/statut, `data`, version, créateur, modificateur, dates. `ContentVersion`: `data`, statut, auteur, date, `supersededAt?`, `legalHoldUntil?`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Publier les annonces et contenus administrés, conserver leurs versions et tracer les actions associées.                                                                                                                               | Les annonces archivées sont purgées après 365 jours depuis `archivedAt`; une restauration réinitialise ce délai. Les archives héritées reprennent une date uniquement depuis un événement probant. Les versions remplacées et sans gel sont purgées après 365 jours, en protégeant la version courante. `ManagedContent` n’a pas de date d’archivage fiable; cette minuterie n’y est pas appliquée.                                           | Auteur/modificateur/admin, annonces et JSON libre, historique de contenu, `metadata` d'audit pouvant répéter le texte et les changements. Vérifier présence éventuelle de données de tiers dans le contenu.                          |
| Catalogue et références éditoriales       | `Stream`: plateforme, identifiant de chaîne, nom, `thumbnailUrl`, `actif`, statut partenaire/bonus, date. Les champs `RaffleLot.imageUrl`, `Sponsor.logoUrl` et `fournisseur` figurent dans la catégorie tirages ci-dessus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Afficher le catalogue de chaînes, états de partenariat et références de lots/sponsors.                                                                                                                                                | `Stream` n’a pas de cycle de désactivation horodaté. `Sponsor` enregistre une désactivation vérifiée et est purgé après 365 jours uniquement s’il est sans lot associé; les dates historiques non prouvées restent nulles. Les chemins de médias/provenance relèvent de la cartographie ACT-09, pas d'une décision ACT-03.                                                                                                                    | Vérifier si les noms de fournisseurs/sponsors ou contenus de chaînes identifient une personne physique; les URL sont des références, aucun binaire n'a été consulté.                                                                 |

### État complémentaire des purges d'administration

La lecture du code et les contrôles ciblés du 23 décembre 2026 complètent les
lignes historiques de l'inventaire ci-dessus. Les 365 jours ci-dessous sont
des choix standards Skkup, pas des délais universels imposés par la CNIL.

| Catégorie                                        | Départ et durée                                                                                                                                     | Protection                                                                                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Événements `ContentAuditEvent`                   | 365 jours depuis l'événement                                                                                                                        | Gel légal futur ou actif exclu; purge par lots de 500                                                                                     |
| Versions `ContentVersion` remplacées             | 365 jours depuis `supersededAt`                                                                                                                     | Version courante exclue; `legalHoldUntil` respecté; purge par lots de 500                                                                 |
| Annonces archivées                               | 365 jours depuis `archivedAt`                                                                                                                       | Restauration remet le délai à zéro; seuls les éléments encore archivés et échus sont purgés; anciennes dates absentes restent non purgées |
| Identité d'administration dans `RaffleDrawAudit` | Détachement après 365 jours depuis `executedAt`                                                                                                     | Le journal, la date et les empreintes de vérification du tirage restent conservés                                                         |
| Sponsors désactivés sans lot associé             | 365 jours depuis une désactivation vérifiée                                                                                                         | Sponsors actifs ou liés à un lot protégés; dates anciennes reprises d'un événement d'audit uniquement                                     |
| Chaînes `Stream` et lots `RaffleLot`             | Tant qu'ils sont utilisés ou liés à un tirage/gagnant; une fenêtre post-désactivation de 365 jours s'appliquera après ajout d'un déclencheur fiable | Aucun effacement sans date fiable ou tant qu'une preuve de tirage dépend du lot                                                           |

Ces mécanismes sont dans le worker de maintenance avec aperçu par défaut. Le
code et ses tests ne prouvent pas qu'une purge est activée en production.

### Export, demandes de droits et limites d'implémentation

La politique publiée indique l'adresse `skkup.pro@gmail.com` comme canal de demande de droits. Cela ne prouve pas qu'une procédure opérationnelle de traitement est définie ou exécutée. Le format JSON et le délai de 30 jours restent des propositions à confirmer. `DELETE /auth/account` exécute la suppression initiée par un viewer connecté; ce endpoint n'est pas une route d'export ni un workflow de demandes hors session. La durée, la base, le point de départ, les exceptions et les preuves d'exécution par catégorie restent à valider par Conformité/juridique.

Les opérations d'exploitation propres au staging suivies dans GitHub #422 sont hors ACT-03 et ne sont pas reprises dans cette matrice.

### Baseline de conservation décidée (ADR-026)

Les durées suivantes sont des choix opérationnels Skkup lorsque aucun texte
applicable n'impose une durée. Elles doivent être ajustées si le registre des
traitements ou les usages réels établissent un autre besoin. La CNIL ne fixe
pas une durée universelle. Son repère de deux ans pour les comptes en ligne
inactifs de certaines activités commerciales n'est pas directement obligatoire
pour Skkup, service gratuit de récompenses; Skkup retient 24 mois comme choix
de minimisation et non comme obligation CNIL.

| Catégorie                                                                                   | Déclencheur et durée                                                       | Action prévue                                                                                                                                                             | Base et exception                                                                                                                                                |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compte et profil                                                                            | 24 mois depuis la dernière activité volontaire connue                      | Préavis e-mail à 23 mois, puis suppression du compte et détachement des relations au plus tôt après 30 jours et le seuil 24 mois                                          | Choix Skkup inspiré du repère CNIL; exclure fraude ouverte, tirage non tiré, session récente et gagnant sans clôture de remise enregistrée                       |
| États OAuth, codes temporaires d'appairage, vérification/changement email et reset password | 24 heures de grâce après expiration, consommation ou révocation            | Purge automatique implémentée pour les quatre catégories; `EmailChangeToken.newEmail` est supprimé avec son jeton                                                         | Choix opérationnel Skkup                                                                                                                                         |
| Sessions web d'authentification                                                             | 7 jours après expiration ou révocation                                     | Purge automatique; déjà implémentée                                                                                                                                       | Choix opérationnel Skkup                                                                                                                                         |
| Credentials persistants d'appairage extension                                               | 7 jours après expiration ou révocation                                     | Purge automatique implémentée; distincte des codes temporaires d'appairage de 24 h                                                                                        | Choix opérationnel Skkup                                                                                                                                         |
| Détails de visionnage                                                                       | 90 jours après `dernierHeartbeatAt`, dernier signal d'activité observé     | Suppression ou agrégation réellement anonyme                                                                                                                              | Choix Skkup proportionné à la validation et à la contestation; isoler uniquement les éléments nécessaires à un dossier ouvert                                    |
| Transactions de points                                                                      | 12 mois après clôture du compte ou fin de relation                         | Détacher de l'identité à la clôture puis purger à l'échéance                                                                                                              | Aucun délai comptable général; seules les pièces comptables qualifiées suivent la durée légale qui leur est propre                                               |
| Commandes boutique et codes numériques                                                      | 12 mois après clôture du compte                                            | Détacher userId, fixer retentionExpiresAt puis supprimer commande et code numérique à échéance                                                                            | Baseline Skkup; aucun achat encore lié à un compte n'est supprimé                                                                                                |
| Tickets non gagnants                                                                        | 3 mois après clôture du tirage                                             | Suppression ou anonymisation, après retrait des références personnelles et vérification des preuves d'audit                                                               | Choix Skkup pour les réclamations; préserver les dossiers ouverts et les éléments nécessaires à l'intégrité du tirage                                            |
| Gagnants et remise du lot                                                                   | 12 mois après clôture du dossier de remise                                 | Supprimer les coordonnées de livraison et limiter la preuve restante                                                                                                      | Choix Skkup; conserver 10 ans uniquement les pièces comptables ou justificatifs visés par l'article L123-22 du Code de commerce                                  |
| Signaux de fraude clôturés                                                                  | 12 mois après clôture du signal                                            | Purge ou synthèse réellement anonyme                                                                                                                                      | Choix Skkup; dossier contentieux documenté isolé jusqu'à l'échéance applicable                                                                                   |
| Journaux de sécurité                                                                        | 12 mois glissants depuis l'événement                                       | Suppression à échéance                                                                                                                                                    | Dans la fourchette de 6 à 12 mois habituellement recommandée par la CNIL; prolongation bornée et documentée pour incident ou obligation                          |
| Résultat public de tirage                                                                   | 12 mois après publication                                                  | Aucun pseudo publié sans consentement enregistré; le code retourne actuellement le résultat sans identité; le retrait relationnel est appliqué à la suppression du compte | Choix standard Skkup, pas une durée imposée par la CNIL. La durée d'accès public au règlement ne vaut pas durée de publication des données personnelles          |
| Sauvegardes VPS                                                                             | Cycle observé: deux copies Hostinger datées du 12 et du 20 décembre 2026   | Ne déclarer aucun cycle cible comme configuré avant vérification du panneau et d'une restauration isolée                                                                  | L'API n'expose ni planning ni type; le plan visible semble limité à deux sauvegardes hebdomadaires. Ne pas promettre quotidien, mensuel ou restauration vérifiée |
| Préférence de langue et annonces lues                                                       | Langue jusqu'à effacement du stockage; IDs d'annonces lues au plus 12 mois | Expiration locale des IDs d'annonces; la préférence peut être supprimée par l'utilisateur                                                                                 | Choix fonctionnel; vérifier les traceurs réellement injectés en production                                                                                       |

La maintenance met en œuvre le préavis, le retrait du compte et le détachement
des liens vers l'historique, les achats, tickets, gagnants, cartes et
signalements. Les lignes du ledger et les commandes restent anonymisées pendant
12 mois après la clôture avant purge. Les `ContentAuditEvent` sont purgés après
365 jours sauf gel actif. Les versions remplacées de `ContentVersion` sont
purgeables après 365 jours, sauf gel; la version courante est toujours
préservée. Après 365 jours, le lien entre un `RaffleDrawAudit` et son admin est
détaché, tandis que le tirage et les empreintes cryptographiques `resultHash`
et `seedCommitment` restent conservés.

Les annonces archivées et contenus administrables restent des catégories
distinctes: leurs données doivent rester disponibles tant qu'elles sont
publiées ou nécessaires au service. Le délai standard visé après archivage
définitif est de 365 jours. Le modèle `ManagedContent` n'a pas de date
d'archivage fiable; aucune minuterie de purge post-archivage n'est donc
déclenchée pour cette catégorie. Le cycle `Announcement` enregistre un état
`ARCHIVED`; l'implémentation d'une date d'archivage durable et de sa purge
reste à vérifier avant de la déclarer active.

Les signaux litigieux ouverts bloquent la suppression. Un admin confirme
explicitement la remise après le tirage; `remiseClotureeAt` et l'identifiant de
l'acteur attestent cette action. `notifieAt` n'est jamais utilisé comme preuve
de remise. Douze mois après la clôture, la maintenance retire les liens
user/ticket/acteur et supprime le `RaffleTicket`.

Les réglages courants Docker/Dokploy de rotation des logs, le planning réel des
sauvegardes et une restauration de production n'ont pas été vérifiés. Aucune
restauration ni purge de production n'a été exécutée. Ces limites ne doivent
pas être transformées en affirmation de conformité opérationnelle.
