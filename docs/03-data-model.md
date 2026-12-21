---
last_updated: 2026-12-11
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
  cost_points, status, created_at
- Le nom, le type et le coût sont des instantanés de l'article au moment de
  l'achat. La contrainte unique `(user_id, idempotency_key)` protège contre les
  doubles clics et répétitions réseau. Chaque achat porte une quantité de 1.
- Le débit de `soldePoints`, l'achat, la transaction de points et l'attribution
  d'un code ou d'un ticket sont écrits dans la même transaction PostgreSQL.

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

- id, titre, description, date_ouverture, date_tirage
- statut (ouvert, cloture, tire)
- graine_aleatoire, resultat_publie_at

### RaffleLot (lot)

- id, raffle_id, nom, valeur_estimee, quantite, fournisseur

### RaffleTicket

- id, raffle_id, user_id, shop_purchase_id optionnel unique, created_at
- Un ticket peut provenir d'un gain de `ScratchCard` ou de l'achat d'une offre
  liée au tirage ouvert. Pour un ticket acheté, l'inscription au tirage et le
  débit de points sont atomiques.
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

Pour **chaque catégorie** ci-dessous, la durée de conservation, sa base, son
point de départ et ses exceptions restent **à valider par Conformité/juridique**.
Le règlement publié indique trois ans après la dernière connexion pour `User`;
cette mention n'approuve ni l'applicabilité, ni le point de départ, les
exceptions, une base légale par champ, ni une purge testée.

| Catégorie                                 | Entités et champs effectivement implémentés                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Finalité technique déductible                                                                                                                                                              | Suppression / archivage observé dans le code                                                                                                                                                                                                                                                                                                                                                       | Données liées ou personnelles à vérifier                                                                                                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compte, identité et connexion             | `User`: `id`, `email`, `passwordHash`, `sessionVersion`, `pseudo`, `role`, `actif`, `streakActuel`, `streakMax`, `derniereVisiteAt`, `soldePoints`, `createdAt`, `codeParrainage`, `parrainId`, `emailVerifiedAt`. Le code est unique et la relation `parrainId` est facultative, auto-référente et fixée à l'inscription; un filleul ne peut avoir qu'un parrain. `AuthSession`: `id`, `userId`, `sessionVersion`, `createdAt`, `expiresAt`, `revokedAt`. `LinkedPlatformAccount`: `userId`, `platform`, `externalAccountId`, `oauthTokenEncrypted`, `linkedAt`. `OAuthState`: `nonceHash`, `provider`, `userId?`, `expiresAt`, `consumedAt`, `createdAt`. Aucun modèle générique nommé `Session` n'est défini; `AuthSession` persiste les sessions de connexion. | Compte et profil; authentification native; liaison potentielle aux comptes plateformes; sessions d'authentification, état temporaire OAuth et attribution de parrainage pour notification. | Aucun parcours applicatif de suppression de compte repéré dans les routes/services consultés. La rotation du mot de passe incrémente `sessionVersion` et révoque les appareils, codes non consommés et sessions de visionnage ouvertes; ce n'est pas une suppression de compte. Le `parrainId` est détaché à la suppression du parrain (`SetNull`). Le parrainage ne génère ni crédit ni bonus.    | Email, pseudo, hash de mot de passe, code partageable, identité du parrain, identifiants externes, credential OAuth chiffré, rôle/statut, dates et relations vers activité, gains et signalements. Vérifier les champs et éléments dérivés inclus dans les exports éventuels. |
| Appariement et appareils d'extension      | `ExtensionPairingToken`: `userId`, `tokenHash`, `expireAt`, `consommeAt`, `createdAt`. `ExtensionPairing`: `userId`, `tokenHash`, `expireAt`, `revoqueAt`, `createdAt`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Émission/consommation de codes et authentification/révocation des appareils appariés; seuls des condensats de jetons sont stockés.                                                         | Les codes consommés ou expirés sont supprimés par le nettoyage; les codes non consommés d'un compte peuvent être supprimés lors du changement de mot de passe. Les appareils sont révoqués par horodatage (`revoqueAt`), pas supprimés par ce mécanisme. Le nettoyage applique une fenêtre technique de 24 h après expiration/consommation, sans portée juridique établie.                         | `userId`, horodatages et identifiants d'appareil; vérifier si d'autres journaux d'authentification contiennent des identifiants ou adresses réseau. Le modèle ne montre pas d'adresse IP.                                                                                     |
| Activité de visionnage                    | `WatchSession`: `userId`, `platform`, `streamExternalId`, `source`, `debutAt`, `dernierHeartbeatAt`, `dureeValideeSecondes`, `statut`, `dernierIntervalleSecondes`, `intervallesIdentiquesConsecutifs`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Valider le temps de visionnage, calculer les récompenses et détecter des heartbeats automatisés.                                                                                           | La maintenance clôt les sessions `EN_COURS` inactives par statut et date; elle ne les supprime pas. La relation depuis `User` déclare `onDelete: Cascade`, mais aucun parcours utilisateur de suppression de compte n'est établi.                                                                                                                                                                  | Identifiant de compte, plateforme/chaîne regardée, source d'activité, durée et horodatages; vérifier les liens indirects vers transactions de points et signalements.                                                                                                         |
| Points et cartes à gratter                | `PointsTransaction`: `userId`, `type`, `montant`, `watchSessionId?`, `createdAt`. `ScratchCard`: `userId`, `streakPalier`, `grattee`, `gainType?`, `gainMontant?`, `createdAt`, `gratteeAt`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Tracer les crédits/débits et calculer solde, progression et gains de cartes.                                                                                                               | Aucune purge ou suppression applicative générale observée. Les relations depuis `User` déclarent une cascade en cas de suppression référentielle, mais une suppression de compte applicative n'est pas établie.                                                                                                                                                                                    | `userId`, activité et historique de gains; liens à `WatchSession`, `RaffleTicket` et données de participation. Vérifier les conséquences d'effacement sur l'intégrité et les contestations.                                                                                   |
| Tirages, participations, lots et gagnants | `Raffle`: `titre`, `description`, dates, `statut`, `graineAleatoire`, résultat publié, empreinte/nombre de participants, engagement et entropie. `RaffleLot`: nom, valeur, quantité, fournisseur, `imageUrl`, liens tirage/sponsor. `RaffleTicket`: `raffleId`, `userId`, `createdAt`. `RaffleWinner`: liens tirage/lot/ticket/user et `notifieAt`. `RaffleDrawAudit`: `raffleId`, `adminUserId`, `executedAt`, `resultHash`, `seedCommitment`. `Sponsor`: nom, logo, état, date.                                                                                                                                                                                                                                                                                  | Administrer les lots et participations, produire et auditer le résultat du tirage.                                                                                                         | Pas de suppression générale de tirage observée. Les lots peuvent être supprimés/modifiés seulement sous conditions applicatives avant clôture/gagnant; remplacement de lots d'un tirage ouvert supprime les anciens enregistrements. `RaffleLot.sponsorId` déclare `SetNull`; certaines relations d'audit déclarent `Restrict`. Aucun mécanisme de purge des tickets/gagnants/audits n'est établi. | `userId` des participants/gagnants, pseudo éventuellement exposé, identifiants de tickets, admin acteur, données de fournisseur/sponsor et contenu libre; vérifier si fournisseur désigne une personne physique.                                                              |
| Sécurité et fraude                        | `FraudFlag`: `userId`, `watchSessionId?`, `type`, `details`, `statut`, `createdAt`, `examineeAt`. `ContentAuditEvent`: `actorId`, `action`, `entityType`, `entityId`, `metadata`, `createdAt`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Examiner des signaux anti-fraude et conserver une trace des actions d'administration/contenu.                                                                                              | Un `FraudFlag` peut changer de statut, sans suppression/purge observée. Les événements d'audit sont créés et lus; aucune purge observée et la relation vers l'acteur déclare `Restrict`. Certains liens déclarent `Cascade`/`SetNull`; cela ne prouve pas un effacement complet.                                                                                                                   | `details` et `metadata` sont de contenu libre/JSON et peuvent répliquer des données personnelles; les événements relient acteurs, utilisateurs, sessions et objets. Vérifier minimisation, accès, export, effacement et dépendances.                                          |
| Annonces et contenu administrable         | `Announcement`: titre, texte, `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `actif` de compatibilité, fenêtre de dates, `createdById`, `createdAt`. `ManagedContent`: slug/type/locale/statut, `data`, version, créateur, modificateur, dates. `ContentVersion`: `data`, statut, auteur, date.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Publier les annonces et contenus administrés, conserver leurs versions et tracer les actions associées.                                                                                    | Le cycle d'annonces à trois états est implémenté; `actif` reste un champ de compatibilité. Les événements d'audit permettent une restauration selon les règles du service. Dépublication du contenu remet le statut en brouillon; versions et événements restent. Aucune purge/suppression générale de contenu ou version établie dans le code consulté.                                           | Auteur/modificateur/admin, annonces et JSON libre, historique de contenu, `metadata` d'audit pouvant répéter le texte et les changements. Vérifier présence éventuelle de données de tiers dans le contenu.                                                                   |
| Catalogue et références éditoriales       | `Stream`: plateforme, identifiant de chaîne, nom, `thumbnailUrl`, `actif`, statut partenaire/bonus, date. Les champs `RaffleLot.imageUrl`, `Sponsor.logoUrl` et `fournisseur` figurent dans la catégorie tirages ci-dessus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Afficher le catalogue de chaînes, états de partenariat et références de lots/sponsors.                                                                                                     | `Stream` et `Sponsor` possèdent un indicateur `actif`; le mécanisme de suppression/purge n'est pas établi par les services examinés. Les chemins de médias/provenance relèvent de la cartographie ACT-09, pas d'une décision ACT-03.                                                                                                                                                               | Vérifier si les noms de fournisseurs/sponsors ou contenus de chaînes identifient une personne physique; les URL sont des références, aucun binaire n'a été consulté.                                                                                                          |

### Export, demandes de droits et limites d'implémentation

La politique publiée indique l'adresse `skkup.pro@gmail.com` comme canal de demande de droits. Cela ne prouve pas qu'une procédure opérationnelle de traitement est définie ou exécutée. Le format JSON et le délai de 30 jours restent des propositions à confirmer. Le code textuel des contrôleurs/services utilisateur consultés ne montre aucune route d'export, suppression ou anonymisation; aucune fonctionnalité API n'est présentée comme livrée. La durée, la base, le point de départ, les exceptions et les preuves d'exécution par catégorie restent à valider par Conformité/juridique.

Les opérations d'exploitation propres au staging suivies dans GitHub #422 sont hors ACT-03 et ne sont pas reprises dans cette matrice.
