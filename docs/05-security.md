---
last_updated: 2026-12-11
owner: cybersecurite
---

# 05. Sécurité

Ce document liste les menaces identifiées et les mitigations attendues. Il doit être complété et validé par l'agent cybersécurité avant toute implémentation des zones concernées.

## Menaces principales

Le catalogue public `GET /streams` et ses affichages dashboard ne sont plus
exposés. Les contrôles de sécurité du suivi des sessions, de l'appariement de
l'extension et du crédit `WATCH_TIME` restent en vigueur. Le schéma, les
données, les tables et les transactions historiques sont conservés sans
modification; cette livraison n'effectue aucune migration, modification sur la
base de production ni publication sur Chrome Web Store.

### 1. Fraude au watch time

**Scénario** : un utilisateur automatise l'envoi de heartbeats (script, extension navigateur) sans réellement regarder le stream, pour accumuler des points et des tickets de tirage.

**Mitigations attendues** :

- Authentification obligatoire de chaque heartbeat par le cookie de session ou
  un jeton d'extension apparié. Aucun secret embarqué dans le navigateur n'est
  considéré comme une preuve de visionnage, puisqu'il serait récupérable par
  l'utilisateur qui contrôle la machine.
- Vérification de cohérence temporelle stricte côté serveur (un heartbeat ne peut avancer le compteur que d'un intervalle plausible).
- Corrélation avec l'état réel du lecteur (événements play/pause remontés, pas seulement un minuteur côté client).
- Plafond quotidien de points par utilisateur, quel que soit le nombre de sessions ouvertes.
- Une seule session de visionnage créditable active par utilisateur : ouvrir
  une nouvelle session clôt les précédentes. Les ouvertures et heartbeats sont
  sérialisés par un verrou transactionnel PostgreSQL fondé sur l'identifiant
  utilisateur, afin que plusieurs appareils ou plusieurs instances du backend
  ne puissent pas additionner du temps en parallèle.
- Détection de patterns anormaux (heartbeats parfaitement réguliers sur de longues durées, plusieurs comptes partageant les mêmes empreintes d'appareil/IP).

**Lecteur embarqué historique** : il n'est plus exposé en V1 et ne peut plus
créditer de points. Les sessions historiques restent reconnues uniquement
pour permettre une clôture et une migration propres.

Les ouvertures et heartbeats sont limités par utilisateur et IP. Une session
peut être ouverte pour toute paire plateforme/identifiant valide. Le
client ne choisit jamais la source : `WatchSessionCredentialGuard`
(`backend/src/watch-sessions/watch-session-credential.guard.ts`) la déduit
du credential qui a authentifié la requête, `LECTEUR_EMBARQUE` pour la
session web (cookie), `EXTENSION` pour un jeton d'extension apparié
(`Authorization: Bearer vrx_...`). Ce choix se fait sur le préfixe du
jeton porteur, jamais sur une déclaration du client : un jeton `vrx_` ne
peut provenir que d'un appariement d'extension valide (vérifié par
`ExtensionAuthGuard`, en base à chaque requête), et un JWT de session web
ne porte jamais ce préfixe. Un en-tête qui ne correspond exactement à
aucune des deux formes (préfixe mal orthographié, espace surnuméraire)
part vers la stratégie JWT, qui le rejette : la garde n'a pas de chemin
par défaut qui autorise. Une garde déléguée qui autoriserait sans avoir
posé `request.user` est également refusée, plutôt que de laisser le
contrôleur travailler sur une source indéfinie. La source déduite est figée dans la
`WatchSession` à sa création et jamais réévaluée ensuite : `heartbeat` lit
uniquement cette valeur stockée pour décider s'il peut créditer des
points, indépendamment du credential qui authentifie l'appel de
heartbeat lui-même. Un jeton d'extension compromis ne peut donc pas faire
créditer une session `LECTEUR_EMBARQUE` déjà ouverte, ni inversement.

**Exclusivité du visionnage créditable par compte** : la connexion au site
reste possible sur plusieurs appareils, mais l'ouverture d'une nouvelle
`WatchSession` clôt atomiquement toutes les sessions `EN_COURS` du même
utilisateur. `ouvrir` et `heartbeat` prennent le même verrou transactionnel
PostgreSQL, dérivé de `userId`, avant toute lecture ou écriture. Deux appareils
ne peuvent donc pas créditer simultanément des sessions différentes ni courir
sur le calcul du plafond quotidien. Un heartbeat envoyé par l'ancienne session
après la prise de contrôle du nouvel appareil est refusé car son statut est
désormais `TERMINEE`. À chaque heartbeat, les éventuels doublons historiques
encore `EN_COURS` sont également nettoyés sous le verrou : seule la session la
plus récente reste canonique et toutes les autres sont clôturées avant le
calcul du temps validé.

**Cumul quotidien borné aux sources créditables** : le barème est appliqué
à un cumul du jour, pas à la seule session courante. En V1, seule l'extension
est créditable. Elle suit les contrôles temporels, l'exclusivité par compte
et le plafond quotidien. La liste unique `SOURCES_CREDITABLES` empêche
la décision de crédit et le calcul du cumul de diverger lors de l'ajout futur
d'une nouvelle source.

**Credential du heartbeat non contraint à la source de la session** :
une session ouverte avec un credential accepte les heartbeats présentés
avec l'autre (jeton d'extension puis cookie, ou l'inverse), à condition
qu'ils désignent le même utilisateur. C'est sans gain pour un attaquant
(tout ce qu'il obtiendrait ainsi, le jeton d'extension seul le lui donne
déjà, et le crédit suit la source figée à l'ouverture), et aucun client
légitime ne mélange les deux. Exiger la correspondance reste un
durcissement souhaitable si un troisième credential apparaît.

### 2. Comptes multiples

**Scénario** : un même utilisateur crée plusieurs comptes pour multiplier ses tickets de tirage.

**Mitigations attendues** :

- Vérification d'unicité sur les comptes de plateformes liés (un compte Twitch/Google/Facebook ne peut être lié qu'à un seul compte site).
- Empreinte d'appareil et suivi d'IP à des fins anti-fraude uniquement (à documenter dans la politique de confidentialité, conformité RGPD).
- Limitation du nombre de tickets par utilisateur et par tirage si nécessaire.

**Décision V1.0** : les règles internes côté serveur sont retenues, sans
service tiers ni empreinte intrusive. L'unicité en base empêche un même compte
Twitch, Google ou Facebook d'être lié à plusieurs comptes Skkup. Les plafonds
de points restent propres à chaque compte. Un compte local distinct ne peut
pas être attribué avec certitude à la même personne sans vérification
d'identité ou collecte d'empreinte. Cette limite est acceptée en V1.0 : aucune
empreinte persistante n'est ajoutée avant définition d'une durée de conservation
et information des utilisateurs. Les anomalies temporelles certaines créent
des `FraudFlag` revus par l'administrateur.

### 3. Abus des endpoints API

**Mitigations attendues** :

- Rate limiting par utilisateur et par IP sur les endpoints sensibles
  (`/watch-sessions/:id/heartbeat`, `/raffles/:id/tickets`).
- Validation stricte des entrées (DTOs avec règles de validation NestJS) sur tous les endpoints.
- Journalisation structurée des accès non autorisés aux routes `/admin/*`,
  exploitable par l'outil de supervision pour configurer une alerte. L'alerte
  automatique elle-même dépend de l'infrastructure de production.

Les signalements anti-fraude sont persistés dans `FraudFlag` avec le compte
concerné, la session éventuelle, un type et un détail interne. Ils ne sont
accessibles qu'à `GET /admin/fraud/flags` et leur statut ne peut être modifié
que par un administrateur. Le détail n'est jamais renvoyé à l'utilisateur
concerné ni aux endpoints publics.

Le détecteur actuellement actif pour les heartbeats invalides la session au
seuil existant de cinq intervalles consécutifs identiques. Dans la même
transaction que cette invalidation, il crée un signalement ouvert de type
`HEARTBEAT_INTERVAL_IDENTIQUE`, avec le nombre d'intervalles et leur durée
observée en secondes. Aucun autre détecteur n'est activé par ce flux et le
détail ne contient ni adresse IP, ni empreinte d'appareil, ni secret. Une
unicité sur `(watchSessionId, type)` avec `skipDuplicates` empêche les doublons
pour une même session, y compris lors de tentatives concurrentes. Le signalement
reste ouvert jusqu'à décision administrative; le changement de statut passe
par le service existant et son journal d'audit. Le compteur `openFraudFlags` du
résumé du dashboard et `GET /admin/fraud/flags?statut=OUVERTE` le rendent visible.
Le changement de statut et son événement d'audit sont enregistrés dans une
transaction commune afin qu'un échec du journal annule aussi la résolution.
La migration vérifie d'abord les doublons non nuls de cette paire et échoue
avant tout DDL si elle en trouve; elle ne supprime ni ne modifie les signalements
existants. Les fixtures vérifiées omettent `watchSessionId`, donc restent hors
de cette contrainte. Tout doublon historique doit être examiné et résolu avant
de relancer la migration.

**Seuils V1.0** : le plafond pré-authentification global est configuré dans
`backend/src/app.module.ts` à 120 requêtes par minute et par IP par défaut,
avant l'authentification; sa valeur peut être surchargée par configuration.
Un JWT invalide, un
jeton d'extension invalide ou un rôle insuffisant consomme donc ce quota et ne
peut pas provoquer sans limite des vérifications cryptographiques, lectures DB
ou journaux. Après authentification, `PostAuthThrottlerGuard` combine
utilisateur et IP lorsqu'il est déclaré dans le contrôleur; il n'est pas une
garde globale. Les limites ci-dessous décrivent les routes configurées, et ne
signifient pas que chaque route ou action administrative possède un quota
post-authentification. Les contrôleurs `AdminUsersController`,
`AdminLotsController` et `AdminDashboardController` ne déclarent pas ce garde.
Inscription : 5 par heure et par IP. Connexion : 10 par minute. Ouverture et fermeture d'une session
de visionnage : 10 par minute ; heartbeat : 4 par minute. Génération d'un code
d'appariement : 5 par heure ; consommation : 10 par heure. Consultation
publique : 60 par minute, avec la liste paginée des participants limitée à 10
par minute. Actions administrateur : de 5 à 60 par fenêtre selon leur coût,
avec seulement 5 déclenchements de tirage par heure. Les routes authentifiées
combinent l'identifiant utilisateur et l'IP lorsque leur garde d'identité est
exécutée avant le throttler.

**Adresse cliente derrière le reverse proxy** (`backend/src/common/proxy-de-confiance.ts`) :

En production, le backend ne publie aucun port et n'est joignable qu'à
travers Traefik. Sans réglage, Express prend pour adresse cliente celle
de la socket, c'est-à-dire toujours celle du proxy : toute limitation
indexée sur l'IP devient alors un compteur unique partagé par tous les
visiteurs. Sur une route non authentifiée comme `POST /extension/pair`,
dont le tracker retombe précisément sur l'IP, dix requêtes suffiraient à
épuiser le quota horaire de la plateforme entière et à bloquer tout
appariement.

La variable `TRUSTED_PROXY_HOPS` déclare le nombre de proxys de confiance.
Le code utilise `0` par défaut; `docker-compose.prod.yml` déclare `1`. Cette
valeur de configuration ne prouve pas celle du processus actuellement exécuté:
le runtime de déploiement n’a pas été vérifié. Un nombre de sauts, jamais
`true`: faire confiance à l’`X-Forwarded-For` entier laisserait un client se
fabriquer une IP neuve à chaque requête et contourner la limite. Une valeur non
entière ou négative fait échouer le démarrage.

**Limite connue** : les compteurs de débit vivent dans la mémoire du
processus. Ils sont perdus au redémarrage; plusieurs réplicas comptent
indépendamment et la limite effective dépend de l’instance qui reçoit chaque
requête. Redis est déjà dans la pile, mais son usage comme stockage partagé du
throttler reste à implémenter avant une mise à l’échelle. Même dette que les
compteurs de connexions WebSocket.

### 4. Connexions WebSocket non authentifiées ou abusives

**Scénario** : un client se connecte au canal WebSocket sans authentification valide, écoute les notifications d'un autre utilisateur, ou ouvre un nombre excessif de connexions pour saturer le backend.

**Mitigations en place** (Gateway Socket.io, `backend/src/realtime/`) :

- Poignée de main authentifiée par le même JWT que les appels REST, lu dans le cookie de session, à défaut dans le champ `auth.token` ou l'en-tête `Authorization: Bearer`, jamais dans la query string (elle finirait dans les journaux d'accès du reverse proxy). Token absent, expiré, mal signé ou sans `sub` exploitable : `disconnect(true)` immédiat dans `handleConnection`. Algorithme épinglé sur `HS256`, ce qui ferme la substitution d'algorithme (`alg: none`, confusion HMAC/RSA).
- Aucune room n'est rejointe avant la validation du token : une socket non authentifiée n'appartient qu'à sa room implicite `socket.id`, et toutes les émissions passent par `server.to(room)` sur `user:<id>` ou `raffles`. Il n'existe aucune diffusion globale, donc aucune fuite pendant le court intervalle qui précède la déconnexion.
- Le nom de la room privée est dérivé du `sub` du JWT vérifié côté serveur (`roomUtilisateur`), jamais d'un paramètre client. Aucun `@SubscribeMessage` n'est déclaré : le canal est unidirectionnel serveur vers client, un utilisateur ne dispose donc d'aucun message lui permettant de rejoindre une room ou de déclencher une émission. Il n'y a pas d'IDOR de room possible.
- Plafond de 10 connexions simultanées par utilisateur, contrôlé après authentification.
- Plafond de trame entrante ramené à 8 Ko (`maxHttpBufferSize`) au lieu du défaut de 1 Mo, et poignée de main plafonnée à 10 s (`connectTimeout`) au lieu de 45 s. Engine.io v3 refusé (`allowEIO3: false`).
- Origines de la poignée de main restreintes à `CORS_ORIGINS` ; en l'absence de variable, aucune origine tierce n'est déclarée autorisée. Depuis le passage de la session à un cookie `httpOnly`, l'authentification de la poignée de main est partiellement ambiante pour le client web : ce contrôle d'origine cesse d'être une simple défense en profondeur et devient un contrôle porteur.
- Ce contrôle ne peut pas reposer sur l'option `cors` de Socket.io, qui pose ou omet des en-têtes mais ne refuse jamais la connexion, alors que le navigateur n'applique aucune politique d'origine au transport WebSocket (contrairement au transport polling) : une origine non déclarée qui force `transports: ['websocket']` établissait bien la socket. Le refus est donc explicite, dans `allowRequest` (`poigneeDeMainAutorisee`, `backend/src/realtime/realtime.gateway.ts`), avec exactement la règle du garde HTTP : contrôle déclenché par la présence du cookie de session, comparaison sur l'origine complète, refus si l'`Origin` est tierce ou si le `Host` reconstruit n'est pas déclaré. Chromium peut omettre `Origin` sur un handshake same-origin ; l'absence n'est alors tolérée que si `x-forwarded-proto` ou `encrypted` permet de reconstruire exactement une origine présente dans `CORS_ORIGINS`. Un protocole absent/invalide reste refusé. Sans lui, `SameSite=Lax` fermait le détournement depuis un site tiers mais laissait un sous-domaine same-site (page marketing compromise, préproduction, CNAME abandonné) ouvrir une socket authentifiée par le cookie de la victime et lire sa room privée `user:<id>` (solde de points, série de visite, résultats de tirage) ou saturer son plafond de 10 connexions. Un client porteur (extension navigateur, sans cookie) n'a pas d'authentification ambiante à protéger et passe sans friction.
- Aucune donnée sensible (mots de passe, hachages) ne transite par ce canal,
  uniquement des notifications d'état déjà persistées en base. Le payload
  `raffle:result`, diffusé à tous les clients connectés dans la room commune
  `raffles`, ne contient que `lotId` et `ticketId`, jamais d'identifiant
  utilisateur ni d'email : il est calqué sur `GET /raffles/:id/result`, déjà
  public.
- Pont Redis `realtime:events` (le worker BullMQ tourne dans un processus sans serveur Socket.io) : tout message reçu est validé avant relais, avec une liste blanche stricte des noms d'événements et un format de room borné (`raffles` ou `user:<25 à 64 caractères alphanumériques>`). Un message illisible ou non conforme est journalisé et ignoré. C'est une défense en profondeur : un accès en écriture à Redis reste de toute façon une compromission complète (injection de jobs BullMQ), le pont ne doit simplement pas l'aggraver en offrant un canal de diffusion arbitraire vers les clients.

**Risques résiduels acceptés en V1.0 (dette explicite)** :

- Les tentatives de connexion sont limitées à 30 par minute et par IP avant
  même la vérification JWT. L'adresse applique le même nombre explicite de
  proxys de confiance que REST, afin de ne faire confiance ni à toute la chaîne
  `X-Forwarded-For`, ni à la seule adresse de Traefik.
- **Le compteur de connexions par utilisateur est en mémoire de processus**, donc non répliqué. Avec N instances d'API, le plafond effectif devient 10 x N. Cette limite subsiste même si les notifications inter-processus fonctionnent; elle affecte la disponibilité sans élargir les accès.
- L'adaptateur Redis de Socket.IO est activé dans l'API (`backend/src/realtime/redis-socket.adapter.ts`) et le worker relaie ses événements via Redis. Plusieurs instances peuvent propager les émissions et opérations de rooms par Redis, sous réserve d'une configuration disponible. Pour le transport polling, le répartiteur doit maintenir les sessions Engine.IO (sticky sessions; voir `08-docker-infra.md`). Une coupure Redis peut interrompre la propagation inter-processus; la vérification périodique locale des sessions révoquées reste une défense complémentaire.

**Cibles avant montée en charge** :

- Si le backend est répliqué : vérifier la disponibilité Redis, la propagation Socket.IO, les sticky sessions Engine.IO et l'effet du compteur par processus; ce compteur n'impose pas à lui seul une instance unique.
- Expiration du JWT non réévaluée pendant la durée de vie d'une socket : une connexion établie peut survivre au changement de journée tant qu'elle n'est pas explicitement fermée. Ce point reste à couvrir par une fermeture planifiée côté gateway.
- Mot de passe Redis (`requirepass`) à finaliser et publication des ports `redis`/`postgres` restreinte à `127.0.0.1` dans `docker-compose.override.yml`. La production doit utiliser exclusivement `docker-compose.dokploy.yml`, qui ne publie pas ces ports.

### 5. Authentification native uniquement

La V1.0 n'expose aucun endpoint OAuth d'inscription ou de connexion Skkup :
les routes `AuthController` acceptent le formulaire natif email, mot de passe
et pseudo. Des classes de service OAuth de plateforme et des champs de compte
lié existent dans le code; elles ne constituent pas une connexion d'identité
Skkup et ne sont pas exposées par les routes d'authentification actuelles.
Leurs implémentations peuvent échanger ou stocker des credentials de liaison;
il serait inexact d'affirmer qu'aucun credential OAuth n'est traité ou stocké.

Le flux de connexion/inscription reste natif. L'exposition future d'un
parcours OAuth de liaison doit faire l'objet d'une décision séparée, d'un
contrat API dédié et d'une revue de sécurité.

### 6. Intégrité du tirage au sort

**Scénario** : contestation d'un tirage jugé non équitable.

**Protocole conçu** :

- À la création, le backend génère un seed secret de 32 octets par le CSPRNG
  Node.js (`crypto.randomBytes`) et publie `SHA-256(seed)`. Le seed reste dans
  `RaffleServerSeed`, distinct des lectures Prisma usuelles, et n'est révélé
  que par le résultat publié après `TIRE`. Aucun endpoint admin n'accepte de
  seed, d'engagement saisi, de beacon ou de numéro de ronde.
- Le serveur fixe une ronde future de drand quicknet avec au moins 15 minutes
  de marge après la fermeture prévue. Le hash de chaîne épinglé est
  `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`, la clé
  publique est
  `83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a`,
  le genesis Unix est `1692803367` et la période est de 3 secondes. La
  vérification se fait avec le client officiel
  [`drand-client@1.4.2`](https://github.com/drand/drand-client), signature
  active et paramètres de chaîne épinglés. Voir la publication
  [quicknet](https://docs.drand.love/blog/2023/10/16/quicknet-is-live/), la
  [spécification](https://docs.drand.love/docs/specification/) et l'
  [API HTTP drand](https://docs.drand.love/developer/API-v2/drand-http-api/).
- À la fermeture, les participants sont copiés dans un manifeste ordonné
  immuable, puis son empreinte et son nombre sont publiés avant que la ronde
  prévue ne soit disponible. Le gel passe le tirage de `OUVERT` à
  `EN_ATTENTE_BEACON`
  dans la transaction qui fixe `participantsFrozenAt` et écrit le snapshot;
  `TIRE` ne survient qu'à la publication finale des gagnants et preuves.
- Les participations par inscription, achat, gain Premium en attente ou
  affectation de ticket verrouillent la ligne du tirage et vérifient son statut
  et ses dates avant d'écrire. Le gel prend la même ligne dans une transaction,
  ce qui sérialise ces écritures autour de la fermeture et empêche qu'un ticket
  validé avant la clôture soit ajouté après le snapshot.
- Admin et worker passent par le même traitement idempotent. Il ne consulte
  que la ronde préengagée, vérifie le hash, le numéro exact et la signature,
  puis dérive les gagnants avec la séparation de domaine versionnée
  `skkup/raffle/v1` et un encodage canonique. La sélection sans remise utilise
  rejection sampling, pas un modulo biaisé.
- Si la ronde est absente, indisponible ou invalide, l'API répond `409` sans
  passer à `TIRE` et sans créer de gagnant ni d'audit. Après gel, le statut
  `EN_ATTENTE_BEACON` et le snapshot persistent; le système peut réessayer la
  même ronde. Si le round fixe est déjà passé avant le gel, il enregistre
  `RONDE_MANQUEE`, supprime le seed brut dans la même transaction, et ne publie
  aucun snapshot. L'engagement, la version et la date restent pour expliquer
  l'état terminal, sans permettre une vérification publique. Aucun cas ne
  choisit une ronde de secours, une nouvelle graine ou un fallback non vérifié.
- Les anciens tirages terminés restent marqués comme historiques legacy. Le
  worker balaie aussi les tirages ouverts préexistants et les adopte au
  protocole serveur avec un nouveau seed et une ronde future; leur ancien
  engagement est copié en historique, jamais présenté comme preuve drand
  rétroactive.
- `AdminGuard` protège la création et le déclenchement admin, limités en
  débit. L'audit et le résultat sont transactionnels et la contrainte unique
  sur le ticket gagnant empêche les doubles attributions concurrentes. La
  copie publique ordonnée des participants et le seed serveur brut sont gardés
  jusqu'à 365 jours après publication, puis supprimés par la maintenance. Le
  commitment SHA-256 et la graine finale dérivée restent dans l'historique. Les
  réponses publiques n'exposent jamais l'email ni l'identifiant utilisateur.

**Limite de garantie** : une signature drand vérifiée rend la valeur de la
ronde correspondante vérifiable selon la chaîne quicknet épinglée. Elle ne
prouve pas à elle seule qu'un opérateur Skkup a publié le seed commitment et
le manifeste avant la ronde. L'exploitant peut censurer, retarder ou omettre la
publication, et un accès privilégié à la base peut permettre de réécrire des
preuves applicatives. Un journal append-only indépendant ou un horodatage
extérieur serait nécessaire pour renforcer la preuve temporelle. La
disponibilité et l'indépendance du réseau drand ne sont pas une garantie
absolue contre l'exploitant.

**Disponibilité du beacon** : le client `drand-client@1.4.2` effectue son
fetch HTTP sans timeout applicatif configuré par l'intégration actuelle. Une
requête réseau bloquée peut donc retarder la réponse du worker ou de l'API et
le retry de la ronde prévue. Cela ne permet pas de substituer une autre ronde
ni de produire un résultat sans preuve valide; c'est une limite de disponibilité
et de délai de reprise, sans durée maximale chiffrée établie.

**Rejeu indépendant `skkup/raffle/v1`** : les champs hexadécimaux sont décodés
en octets avant le calcul. La graine finale est
`SHA-256(UTF8("skkup/raffle/v1\\0") || uint32BE(longueur_octets(raffleId)) ||
UTF8(raffleId) || seedServeur[32] || chainHash[32] || uint64BE(round) ||
randomness[32] || empreinteParticipants[32])`. Le préfixe de domaine inclut
l'octet NUL final; `raffleId` est encodé UTF-8 et sa longueur est un entier
non signé 32 bits big-endian. `round` est un entier non signé 64 bits
big-endian. Les quatre champs cryptographiques sont exactement 32 octets.

L'empreinte du manifeste est le SHA-256 de la chaîne UTF-8
`N:id1Length:id1id2Length:id2...`, où les IDs sont triés lexicographiquement
selon l'ordre des chaînes JavaScript, `N` est le nombre d'IDs en décimal ASCII
et chaque `idLength` est sa longueur JavaScript (unités UTF-16) en décimal
ASCII. Chaque longueur est suivie de `:`; les IDs ne sont pas séparés entre
eux. Cette précision décrit l'encodage réellement utilisé par
`calculerEmpreinteParticipants`, distinct du préfixage binaire du `raffleId`.

Pour tirer, trier les tickets et les lots par ID lexicographique. Pour chaque
lot, dans cet ordre, effectuer `max(0, trunc(quantite))` sélections. Une
sélection consomme le flux `SHA-256(UTF8(hexGraineFinale + ":" + compteur))`,
avec compteur initial 0, décimal ASCII sans zéros initiaux, incrémenté après
chaque bloc. Lire les 8 premiers octets en entier big-endian, décaler de 11
bits à droite pour obtenir les 53 bits de poids fort. Pour une borne `n`,
calculer `limite = 2^53 - (2^53 mod n)`; rejeter et consommer le prochain bloc
tant que la valeur est supérieure ou égale à `limite`, sinon choisir
`valeur mod n`. Retirer le ticket choisi du chapeau avant le tirage suivant.
Un lot à quantité non positive n'attribue rien; si le chapeau est vide, le
tirage s'arrête. Les IDs égaux ne sont pas départagés autrement: la contrainte
d'unicité des IDs est une précondition du snapshot.

**Vecteur de référence** (entrée fixe, calculée indépendamment avec Python
`hashlib`/`struct` puis comparée au module TypeScript compilé):

| Champ               | Valeur                                                              |
| ------------------- | ------------------------------------------------------------------- |
| `raffleId`          | `raffle-vector-001`                                                 |
| seed serveur        | `11` répété 32 octets                                               |
| chain hash          | `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`  |
| round               | `1234567`                                                           |
| randomness          | `ab` répété 32 octets                                               |
| IDs tickets fournis | `ticket-c`, `ticket-a`, `ticket-b`                                  |
| IDs canoniques      | `ticket-a`, `ticket-b`, `ticket-c`                                  |
| lots                | `lot-a` quantité 2; `lot-b` quantité 1                              |
| empreinte manifeste | `07852f0893a3de086260772044d4a1424a3a3825fc548a6c769eaa0b7fa1cec1`  |
| graine finale       | `c8076d2becced514f699e5af1eed0d6d1c3083096ec0f3af6bdb0e3c3e9589b3`  |
| gagnants successifs | (`lot-a`, `ticket-c`), (`lot-a`, `ticket-b`), (`lot-b`, `ticket-a`) |

Il n'existe pas de script CLI autonome livré pour vérifier ces résultats. Le
rejeu nécessite donc une implémentation indépendante de cette spécification ou
un environnement de développement; le vecteur fixe permet de contrôler
l'encodage et les résultats sans appeler la fonction de production.

Les cartes à gratter utilisent aussi le CSPRNG Node.js (`crypto.randomInt`)
pour leur gain. `Math.random` est interdit dans toute logique de gain.

## Session et cookie

**Scénario** : un XSS, sur le site ou via une dépendance frontend
compromise, lit le jeton de session et l'exfiltre. L'attaquant rejoue
alors la session depuis sa propre machine, hors de tout contrôle
d'origine, jusqu'à l'expiration du jeton.

**Décision** : le jeton n'est jamais renvoyé dans le corps d'une réponse
ni stocké côté client. `POST /auth/login` et `POST /auth/register` le
posent dans un cookie `httpOnly`, donc invisible du JavaScript de la
page. Le choix initial d'un stockage en `localStorage`, tranché sans
consultation lors de la conception de la page de connexion, a été annulé
pour cette raison : il exposait la session à tout XSS sans contrepartie
réelle. La conception retenue ici a été validée en amont, avant écriture
du code, avec la revue de sécurité.

**Mitigations en place** (`backend/src/auth/cookie-session.ts`,
`backend/src/common/verification-origine.guard.ts`, `backend/src/main.ts`) :

- `HttpOnly` : un XSS ne peut plus lire ni exfiltrer le jeton. Il peut
  toujours agir depuis l'onglet de la victime, mais l'accès ne survit
  plus à la fermeture de la page.
- **Host-only, sans attribut `Domain`** : le cookie n'est envoyé qu'au
  domaine de l'API. Fixer `Domain` l'aurait diffusé à tous les
  sous-domaines présents et futurs, y compris un CNAME abandonné repris
  par un tiers.
- **Préfixe `__Host-`** (nom `__Host-vr_session`) : le navigateur refuse
  le cookie s'il n'est pas `Secure`, host-only et de portée `/`. Il
  empêche surtout un sous-domaine compromis de poser un cookie de même
  nom sur le domaine parent, qui masquerait la session légitime
  (fixation de session). En développement local, où l'absence de TLS
  interdit `Secure`, le nom retombe sur `vr_session`.
- **`SameSite=Lax`** plutôt que `Strict` : le frontend et l'API sont deux
  sous-domaines du même site enregistrable, donc `Lax` suffit à tous les
  appels de l'application et `None` (qui exposerait le cookie à tout site
  tiers) est inutile.
- **`Secure` piloté par `COOKIE_SECURE`**, actif par défaut et désactivé
  uniquement en développement local. Volontairement pas dérivé de
  `NODE_ENV`, qui vaut `production` dans l'image Docker y compris en
  développement et poserait un cookie silencieusement rejeté sur HTTP.
- **`Max-Age` limité à 24 heures** : le cookie web reste court et le backend
  refuse en plus toute session émise un autre jour civil.
- **CORS restreint à la liste exacte `CORS_ORIGINS`** avec identifiants
  activés. Jamais de renvoi en miroir de l'`Origin` reçue ni de motif de
  sous-domaine, qui laisseraient un site tiers lire des réponses
  authentifiées. Liste vide, aucune origine n'est acceptée.
- **Vérification d'origine sur les requêtes mutantes** (garde global) :
  `SameSite=Lax` raisonne au niveau du site enregistrable, donc tout
  sous-domaine est considéré same-site et pourrait émettre un `POST`
  accompagné du cookie. Le CORS empêche l'attaquant de lire la réponse,
  pas la requête d'être exécutée : sans ce contrôle, une carte à gratter
  ou un ticket de tirage pourrait être consommé à l'insu de la victime.
  Toute requête `POST`, `PUT`, `PATCH` ou `DELETE` portant le cookie doit
  présenter un `Origin` figurant dans `CORS_ORIGINS`, sinon `403`.
  L'origine absente est refusée, sans repli sur `Referer` (contournable
  par `Referrer-Policy: no-referrer`). Le garde est enregistré en
  `APP_GUARD` dans `AppModule`, donc appliqué à toute route mutante, y
  compris celles ajoutées plus tard : au 14/08/2026 il couvre
  `POST /auth/*`, `POST /watch-sessions*`, `POST /me/daily-checkin` et
  `POST /scratch-cards/:id/scratch`.
- **Même vérification sur la poignée de main WebSocket**, faute de quoi
  la protection s'arrêtait au HTTP alors que le canal temps réel expose
  les mêmes données (voir menace 4).
- Le déclencheur de ce contrôle est la **présence du cookie**, jamais
  l'absence d'en-tête `Authorization` : un attaquant ajouterait sinon un
  en-tête bidon pour désactiver la vérification pendant que le cookie
  authentifie réellement la requête.
- **Repli sur `Authorization: Bearer`** conservé dans la stratégie JWT,
  pour les clients qui n'ont pas ce cookie (extension navigateur, appels
  de test). L'en-tête n'est jamais ambiant : il ne réintroduit pas de
  CSRF. L'ordre est déterministe, cookie prioritaire, pour qu'un en-tête
  injecté en amont ne puisse pas supplanter une session légitime.
- **Corps de réponse minimal** : `{ pseudo }`, information déjà publique
  sur les pages de tirage. Aucun jeton, aucun hash de mot de passe, aucun
  drapeau de rôle exploitable comme décision d'accès.

**Révocation des sessions et appareils** : chaque connexion web crée une
ligne `auth_sessions` avec un UUID opaque, l'utilisateur, la version de
session et les dates de création/expiration. Le JWT signé porte cet UUID
(`sid`); aucune empreinte, adresse IP ou étiquette d'appareil n'est
conservée. L'API vérifie à chaque requête que la ligne existe, appartient
à l'utilisateur, n'est ni expirée ni révoquée, et correspond toujours à la
version globale du compte. La poignée de main WebSocket applique les mêmes
contrôles.

`POST /auth/logout` marque uniquement le `sid` du cookie courant comme
révoqué, ferme les sockets de sa room Socket.IO et efface le cookie. Les
autres sessions du compte restent utilisables. La route demeure idempotente
pour un cookie absent, expiré ou invalide; dans ce cas elle efface le cookie
sans prétendre révoquer un jeton non authentifié. Les JWT émis avant la
migration et sans `sid` sont refusés, ce qui impose une reconnexion au
premier déploiement de cette migration.

`PATCH /auth/password` incrémente `User.sessionVersion`, marque toutes les
sessions web révoquées, révoque les appariements d'extension et invalide
les sessions de visionnage en cours dans une transaction. Les désactivations
admin appliquent la même invalidation globale. Les sockets sont déconnectées
dans toutes les instances avec l'adaptateur Redis de Socket.IO; les messages
privés sont en plus adressés individuellement aux seuls `sid` encore valides
en base. Une vérification locale toutes les cinq secondes ferme les sockets
révoquées si un subscriber Redis a perdu sa connexion; une panne de base
ferme les connexions authentifiées. Redis reste un réseau interne de
confiance et est requis au démarrage de l'API.

Le job de maintenance supprime les lignes expirées ou révoquées après sept
jours. Les sessions encore valides ne sont jamais supprimées par ce job.

- **Pas de jeton anti-CSRF en double soumission.** La vérification
  d'origine couvre le même risque tant que tous les clients légitimes
  envoient un en-tête `Origin` fiable. À reconsidérer si ce n'était plus
  le cas.
- `POST /auth/register` répond `409` sur un email déjà pris, ce qui permet
  encore d'énumérer un compte à faible débit. La route est limitée à cinq
  tentatives par heure et par IP. Une réponse entièrement uniforme exigerait
  un flux de vérification email asynchrone, absent de la V1.0.
- **En développement local uniquement** : le cookie circule en clair et
  les cookies ignorant le port, il est partagé entre `localhost:3000` et
  `localhost:3001`. Acceptable sur une base de développement jetable, à
  condition qu'aucun environnement local ne pointe vers la base de
  production.

### ADR-022 — vérification e-mail et parrainage (cible non implémentée)

- L'inscription email/mot de passe reste utilisable avant vérification; le
  parrainage ne crédite aucun des deux comptes avant confirmation serveur de
  l'adresse e-mail du filleul.
- Le flux cible utilise un jeton cryptographiquement aléatoire, à usage unique,
  stocké uniquement sous forme de hash et lié au compte et à l'adresse visée.
  Baseline proposée: 32 octets CSPRNG, expiration 24 h, invalidation au renvoi
  ou changement d'adresse, suppression du hash à la consommation et purge
  quotidienne des expirés. Durée/rétention à valider selon la matrice de
  conservation avant migration.
- Les demandes d'envoi, renvois et confirmations sont limitées en débit. Les
  réponses de demande ne doivent pas révéler si une adresse est inscrite.
  Quotas initiaux proposés: 3 renvois/heure et 10/jour par compte, 5 demandes
  de vérification/heure par compte et 10/minute par IP, 10 confirmations/minute
  par IP; ils doivent être validés contre les risques d'abus.
- Le `409` actuel de `/auth/register` révèle encore si un email est inscrit;
  le nouvel endpoint de renvoi générique ne corrige pas ce risque. Le présent
  work item le documente sans modifier le contrat d'inscription.
- Le fournisseur d'envoi, le domaine, les URLs HTTPS et les secrets
  opérationnels ne sont pas configurés dans le backend actuel; sans eux, le
  referral reste fermé.
- Referral: un seul parrain fixé à l'inscription, auto-parrainage interdit,
  relation et crédits uniques/idempotents; réutiliser les contrôles existants,
  ajouter revue manuelle et ne pas collecter d'empreinte d'appareil ou d'IP.
  Cette baseline ne prétend pas détecter tous les comptes multiples; maintenir
  le feature gate referral fermé jusqu'à l'acceptation de cette limite par
  Produit/Conformité.
- Aucune intégration OAuth d'inscription/connexion Skkup n'est exposée en V1.0.
  Une future source OAuth ne peut compter comme vérifiée que si elle fournit
  explicitement le claim `email_verified=true`.

## Rôle administrateur et garde d'accès back-office

**Scénario** : le back-office administrateur (gestion des tirages, des
signalements anti-fraude, des annonces) doit rester inaccessible à un
compte viewer ordinaire, et un compte compromis ou un bug ne doit pas
permettre à un utilisateur de s'auto-élever au rôle `ADMIN`.

**Mitigations en place** :

- Champ `role` sur `User` (enum `VIEWER` / `ADMIN`, défaut `VIEWER`,
  `backend/prisma/schema.prisma`). Aucun endpoint n'accepte ni n'expose
  ce champ en écriture : ni `POST /auth/register`, ni aucune route du
  domaine `/me`, ne permettent de le fixer.
- `AdminGuard` (`backend/src/auth/guards/admin.guard.ts`), prévu pour
  être posé directement sur chaque futur contrôleur `/admin/*`. Il étend
  `JwtAuthGuard` (donc authentifie via le même JWT de session web que le
  reste du site, cookie en priorité, en-tête `Authorization` en repli)
  puis relit le rôle en base par l'identifiant du JWT avant d'autoriser
  l'accès. Un compte non authentifié échoue en `401` (hérité de
  `JwtAuthGuard`/Passport) ; un compte authentifié mais non `ADMIN`, ou
  disparu entre l'émission du JWT et la requête, échoue en `403` : les
  deux cas sont distingués, la fuite d'information (existence d'un
  compte valide mais insuffisamment privilégié) est acceptée ici parce
  que la route `/admin/*` elle-même n'est déjà accessible qu'à un
  utilisateur authentifié.
- Le rôle est relu en base à chaque requête plutôt que porté par une
  réclamation (`claim`) du JWT : une session web est limitée au jour courant, une
  révocation de droits admin doit prendre effet dès la requête suivante,
  pas attendre l'expiration du jeton.
- `AdminGuard` hérite spécifiquement de `JwtAuthGuard`, jamais de
  `ExtensionAuthGuard` : le jeton opaque de l'extension navigateur
  n'ouvre donc structurellement aucune route `/admin/*`, indépendamment
  du rôle du compte auquel il est apparié. C'est le même principe de
  cloisonnement des deux credentials que celui déjà appliqué entre les
  routes de visionnage de l'extension et les routes de session web (voir
  section suivante) : un jeton conçu pour vivre plusieurs semaines dans
  le stockage d'une extension ne doit jamais suffire à accéder au
  back-office.

- `AdminGuard` porte le contrôle d'accès; il n'applique pas lui-même de
  limitation de débit. `PreAuthThrottlerGuard` est global et borne les
  requêtes pré-authentification par IP. `PostAuthThrottlerGuard` n'est pas
  global : il doit être ajouté explicitement aux contrôleurs qui en ont
  besoin. Il est présent dans plusieurs contrôleurs, mais pas dans les
  contrôleurs admin `AdminUsersController`, `AdminLotsController` et
  `AdminDashboardController` observés (`backend/src/admin-users/admin-users.controller.ts`,
  `backend/src/admin-lots/admin-lots.controller.ts`,
  `backend/src/admin-dashboard/admin-dashboard.controller.ts`). Ce document
  ne fixe pas de seuil pour les routes qui n'en déclarent pas. La protection
  CSRF reste globale (`VerificationOrigineGuard` en `APP_GUARD`) et couvre les
  routes mutantes portant le cookie.
- Chaque refus d'accès administrateur est journalisé avec le motif, la méthode,
  le chemin de route et l'adresse cliente, sans jeton ni donnée de requête.
  Cette journalisation ne démontre pas à elle seule une collecte centralisée,
  une alerte d'exploitation ou une revue périodique des événements.

**Désignation du premier compte administrateur** :

Aucun endpoint HTTP ne permet de promouvoir un compte au rôle `ADMIN`,
y compris pour un compte déjà `ADMIN` (pas de `PATCH
/admin/users/:id/role` en V1.0) : toute route de ce type serait une
cible directe pour une élévation de privilèges (vol de session admin,
CSRF, bug de contrôle d'accès). La désignation passe uniquement par une
commande CLI dédiée, exécutée manuellement par un opérateur disposant
déjà d'un accès direct au serveur ou au conteneur backend :

```bash
docker compose exec backend npm run admin:promote -- utilisateur@example.com
```

(`backend/src/scripts/promouvoir-admin.ts`, compilé avec le reste du
projet puis exécuté via `node dist/src/scripts/promouvoir-admin.js`,
même schéma que le point d'entrée du worker BullMQ). Le script lit
`DATABASE_URL` dans l'environnement du processus, comme `main.ts` et
`worker.ts` (les conteneurs la reçoivent via `env_file: .env`), refuse
de s'exécuter si elle est absente plutôt que de retomber sur les valeurs
par défaut du driver `pg` et d'opérer sur une base non voulue, cherche le
compte par email et met à jour son rôle. Il ne charge délibérément pas
`dotenv` : cette dépendance est de développement et l'image de production
est construite avec `npm ci --omit=dev`, le script échouerait au
démarrage exactement là où il doit servir. Choix retenu plutôt qu'un script de
seed Prisma : un seed s'exécute typiquement à l'initialisation d'un
environnement et suppose de connaître l'email à l'avance ; une commande
CLI peut promouvoir n'importe quel compte existant à tout moment de la
vie du projet, sans étape de seed à rejouer ni état à maintenir en
synchronisation avec les seeds. Cela suppose un accès infrastructure
(SSH sur l'hôte ou `docker exec` dans le conteneur backend) déjà
nécessairement restreint aux opérateurs de confiance, sans quoi
l'intégrité de la base entière est de toute façon compromise : la
commande n'introduit donc pas de surface d'attaque nouvelle par rapport
au niveau de confiance déjà requis pour administrer le déploiement.

## Appariement de l'extension navigateur

**Scénario** : l'extension MV3 ne partage pas le cookie de session du
site (contexte d'exécution distinct). Elle doit donc porter un credential
propre, qui dort plusieurs semaines dans le stockage de l'extension,
lisible par tout logiciel ayant accès au profil du navigateur. Un
credential volé là permettrait de simuler du visionnage, donc de fabriquer
des points et des tickets. Le code d'appariement, lui, transite par un
canal hors ligne (l'utilisateur le recopie) et peut être lu par-dessus
l'épaule ou rester affiché sur un poste partagé.

**Décisions** (`backend/src/extension/`) :

- **Code d'appariement à usage unique**, 12 caractères en alphabet
  Crockford base32, soit 60 bits d'entropie tirés de `randomBytes`.
  L'alphabet exclut I, L, O et U (confusions de lecture), et la
  normalisation rapproche les sosies visuels : la lisibilité ne coûte
  rien à l'entropie, elle évite seulement des rejets de codes valides.
  Comme 32 divise 256, la réduction d'un octet aléatoire modulo 32 reste
  uniforme, sans biais à corriger.
- **Durée de vie de 5 minutes**, un seul code vivant par compte : générer
  un nouveau code supprime le précédent non consommé.
- **Rien n'est stocké en clair** : la base ne garde que l'empreinte
  SHA-256 du code comme du jeton d'accès. Un condensé rapide suffit là où
  un mot de passe exigerait bcrypt : ces secrets sont tirés au sort, il
  n'y a pas de recherche hors ligne possible. Le code en clair n'existe
  que dans la réponse HTTP qui le crée, il n'est jamais réaffichable.
- **Usage unique atomique** : la consommation est un `updateMany` filtré
  sur `consommeAt IS NULL` dont on exige `count === 1`. Tester le champ lu
  juste avant laisserait deux requêtes simultanées obtenir chacune un
  jeton depuis le même code.
- **Jeton d'accès opaque et révocable** plutôt qu'un JWT : 256 bits
  d'aléa, préfixe `vrx_`, vérifié en base à chaque requête. Un JWT signé
  resterait valide jusqu'à son expiration même après un désappariement,
  ce qui est inacceptable pour un credential de 30 jours vivant hors du
  navigateur. Le coût est une lecture indexée par requête, négligeable
  devant les écritures que déclenche déjà un heartbeat.
- **Durée de 30 jours** : plus longue que la session web (un jour) parce
  que l'extension n'a aucun moyen de redemander une authentification,
  mais bornée. Un seul appareil non expiré peut être associé par compte;
  une tentative de second appariement répond `409` sans consommer le code.
  L'utilisateur révoque explicitement l'appareil courant avant d'en associer
  un autre. Le verrou de ligne `users` sérialise les créations concurrentes
  et un index unique partiel PostgreSQL protège l'invariant en base.
- **Cloisonnement des credentials** : la garde de l'extension refuse tout
  porteur sans le préfixe `vrx_`, et la stratégie JWT ne reconnaît pas un
  jeton opaque. Un jeton d'extension n'ouvre donc pas les routes du site,
  et inversement.
- **Réponses indistinctes** : code inconnu, expiré ou déjà consommé
  donnent le même `401` et le même message. Distinguer ces cas dirait à
  un attaquant qu'un code deviné existe réellement.
- **Limitation de débit** : 5 générations par heure et par compte,
  10 échanges par heure et par adresse IP (`POST /extension/pair` n'étant
  pas authentifiée, le tracker retombe sur l'IP, ce qui suppose la vraie
  IP du client : voir « Adresse cliente derrière le reverse proxy »).
  Cette limite protège surtout la disponibilité : la résistance à la
  devinette vient de l'entropie seule. Avec 60 bits et une fenêtre de
  5 minutes, un attaquant réparti sur un million d'adresses tenterait
  environ 10^6 codes par fenêtre contre 1,15 x 10^18 possibles, soit une
  chance sur mille milliards par code vivant : hors de portée même sans
  limitation de débit.
- **Vérification d'origine** : `POST /extension/pairing-token` porte le
  cookie et reste donc soumise au garde CSRF ; `POST /extension/pair`
  n'envoie pas de cookie et n'a rien à y gagner (le code y est le secret,
  pas une autorité ambiante).

**Désappariement** (`GET /extension/pairings`, `DELETE /extension/pairings/:id`) :

L'endpoint de désappariement qui conditionnait la pose
d'`ExtensionAuthGuard` sur une première route est livré :
`GET /extension/pairings` liste le seul appareil courant non révoqué et
non expiré (identifiant et dates d'appariement et d'expiration), ou une
liste vide; les appareils révoqués/expirés ne sont pas exposés comme
historique. `DELETE /extension/pairings/:id` révoque un appareil via
`revoqueAt`. Les deux routes exigent la session web,
comme la génération du code : un jeton d'extension ne peut pas se
désapparier lui-même, seul le site peut couper un appareil. La
révocation est un `updateMany` filtré sur `userId` et `revoqueAt IS
NULL`, dans la continuité du reste du module (usage unique atomique) :
révoquer un appareil déjà révoqué reste sans effet plutôt que d'écraser
son horodatage. `userId` conditionne l'écriture elle-même et pas
seulement le contrôle de propriété qui la précède : la lecture de
contrôle ne sert qu'à distinguer `404` de `403`, elle n'est jamais ce
qui autorise la mise à jour (IDOR fermé côté écriture).

`GET /extension/pairings` ne projette que l'identifiant, `createdAt` et
`expireAt` de l'association courante : ni historique, ni empreinte de jeton,
ni adresse IP, ni agent utilisateur, ces métadonnées n'étant de toute façon
pas collectées.

`DELETE /extension/pairings/:id` est limité en débit (30 requêtes par
minute et par compte) : la réponse distingue `404` d'un `403`, ce qui
est sans portée face à des identifiants cuid, mais ne doit pas devenir
un oracle d'existence interrogeable en masse.

Un appareil révoqué perd l'accès immédiatement et non à l'échéance :
`ExtensionAuthGuard` relit `revoqueAt` et `expireAt` en base à chaque
requête, sans cache, et refuse un jeton révoqué avec le même message
qu'un jeton inconnu (aucune distinction de motif exposée à l'appelant).

**Choix de révocation** : le changement de mot de passe révoque aussi les
appariements d'extension, y compris les codes d'appariement en attente. Le
compte doit réapparier chaque appareil après sa prochaine connexion.

- **Purge planifiée** des états OAuth et codes d'appariement arrivés à
  expiration depuis au moins 24 heures : le worker de maintenance l'exécute
  toutes les quinze minutes dans une transaction protégée par un verrou
  PostgreSQL. Les appariements échus ou révoqués restent conservés pour
  permettre à l'utilisateur de vérifier l'historique de ses appareils.
- **Aucune trace d'usage par appareil** (pas de `derniereUtilisationAt`,
  volontairement, pour ne pas ajouter une écriture à chaque heartbeat) :
  un appareil compromis ne se repère donc pas à son activité. À
  reconsidérer si un tableau de bord des appareils est ajouté.

## Politique de sécurité du contenu du frontend

La directive CSP `connect-src` du frontend autorise uniquement l'origine du
site, l'origine exacte de l'API et son équivalent WebSocket. Ces deux dernières
origines sont dérivées de `NEXT_PUBLIC_API_URL` dans
`frontend/next.config.ts`. Les autorisations génériques `ws:` et `wss:` sont
interdites afin qu'un script injecté ne puisse pas ouvrir une connexion vers
un serveur arbitraire.

Cette variable est intégrée pendant le build Next.js. L'image frontend de
production doit donc être construite avec l'URL publique réelle de l'API, via
l'argument de build déclaré dans `docker-compose.yml`. Modifier uniquement la
variable au démarrage du conteneur ne met pas la CSP à jour. Une valeur absente
conserve l'origine locale `http://localhost:3001`, ce qui est adapté au
développement mais bloque volontairement les appels à une API distante. Toute
modification du domaine ou du protocole de l'API impose donc une reconstruction
du frontend et une vérification de l'en-tête `Content-Security-Policy` servi.

## Surface de l'extension navigateur (client MV3)

**Scénario** : une extension s'exécute avec des privilèges que la page
n'a pas, détient un credential de 30 jours et injecte du code dans des
pages tierces qu'elle ne contrôle pas. Trois risques distincts :
demander plus de permissions que nécessaire (toute faille de l'extension
devient alors une faille sur Twitch, YouTube et Kick), laisser le
credential à portée d'un contexte exposé, et traiter le contenu d'une
page tierce comme une donnée de confiance.

**Décisions** (`extension/src/`) :

- **Permissions minimales** : `storage` et `alarms`, plus une seule
  permission d'hôte, l'origine de l'API. Ni `tabs`, ni `webNavigation`,
  ni `history` : l'extension ne voit pas l'historique de navigation, la
  présence au premier plan est observée dans la page elle-même
  (`document.visibilityState` et `document.hasFocus()`, lus depuis le
  monde isolé du script de contenu, donc hors d'atteinte du JavaScript
  de la page). Les trois plateformes ne figurent que dans
  `content_scripts.matches` : en MV3 cela autorise l'injection du script
  et l'accès au DOM, sans accorder l'accès aux cookies (qui exigerait la
  permission `cookies`) ni le droit d'émettre des requêtes
  cross-origin depuis le script de contenu, dont les `fetch` sont soumis
  à la politique CORS de la page depuis Chrome 85. `all_frames: false`
  limite encore l'exécution au document principal. Un test verrouille
  cette liste (`extension/src/manifeste.test.ts`) : l'élargir doit être
  un choix conscient, pas un effet de bord.
- **Manifeste généré au build** depuis l'URL d'API réellement compilée
  dans le bundle : la permission d'hôte ne peut pas diverger de
  l'origine appelée.
- **CSP explicite** : `script-src 'self'; object-src 'self'` pour les
  pages d'extension. C'est la valeur par défaut de MV3, la déclarer ne
  change rien au comportement de Chrome mais rend tout assouplissement
  futur (script distant, `wasm-unsafe-eval`) visible en revue et
  détectable par un test.
- **Jeton dans `chrome.storage.local`** : c'est le seul stockage
  persistant dont dispose une extension MV3 (le service worker n'a pas de
  document, donc pas de `localStorage`, et `storage.session` est vidé à
  la fermeture du navigateur). Il n'est pas chiffré au repos, mais un
  chiffrement applicatif n'apporterait rien : la clé devrait vivre dans
  le même profil, à côté du secret qu'elle protège. La mitigation réelle
  est ailleurs, dans la nature du credential : jeton opaque, révocable,
  borné à 30 jours et à un appareil actif par compte, sans pouvoir sur les routes du site
  (voir « Appariement de l'extension navigateur »). Un jeton expiré est
  effacé à la lecture plutôt que laissé à dormir dans le profil.
- **État de suivi dans `storage.session`** : non écrit sur disque, vidé à
  la fermeture, et inaccessible aux scripts de contenu (niveau d'accès
  `TRUSTED_CONTEXTS` par défaut).
- **Le script de contenu ne voit jamais le jeton** : il observe l'élément
  vidéo et pousse un état, seuls le service worker et la popup lisent le
  dépôt. La séparation est une discipline de code, pas une barrière
  imposée par Chrome (`storage.local` reste lisible depuis un script de
  contenu) : elle vaut donc autant que la revue qui la maintient.
- **Cloisonnement des credentials** : toutes les requêtes de l'extension
  partent en `credentials: "omit"`, pour ne jamais joindre par mégarde
  une session web présente dans le profil.
- **Messages du runtime validés** : le service worker refuse tout message
  dont l'émetteur n'est pas un contexte de cette extension
  (`sender.id !== runtime.id`) et vérifie ensuite la forme du payload
  (plateforme dans la liste connue, identifiant de chaîne non vide et
  borné en longueur, position de lecture finie et positive) avant de s'en
  servir. Le script de contenu vit dans une page tierce et tire une
  partie de ce contenu du balisage de cette page : c'est une entrée non
  fiable, traitée comme un payload d'API.
- **Cadence irrégulière aux deux étages** : voir « Fraude au watch time »
  ci-dessus. Le heartbeat partant au premier signal reçu après l'échéance
  de son délai, la gigue du délai ne suffit pas : la période de signal du
  script de contenu est tirée au sort elle aussi
  (`extension/src/commun/cadence.ts`). Une période fixe ramenait tous les
  heartbeats sur la même grille et produisait un intervalle serveur
  constant, c'est-à-dire exactement le motif que la détection
  d'intervalles identiques invalide : le contrôle anti-fraude se
  retournait contre l'utilisateur légitime.

**Risques résiduels acceptés (dette explicite)** :

- **`streamExternalId` déduit du DOM sur YouTube et Kick.** L'URL
  d'une page `/watch` ne porte pas l'identifiant de chaîne : il est relevé
  dans le balisage public de la page (microdonnées, lien canonique). Une
  page capable de contrôler ce balisage annoncerait donc une chaîne
  arbitraire. L'impact reste borné parce que le serveur arbitre seul :
  `WatchSessionsService.ouvrir` refuse (403) toute paire
  plateforme/identifiant invalide, la durée créditée est recalculée depuis
  les horodatages du serveur et le plafond quotidien de points s'applique.
- **Un élément `<video>` quelconque de la page suffit à déclencher le
  suivi.** Le détecteur ne connaît volontairement pas les lecteurs des
  trois plateformes : il observe le premier élément vidéo du document.
  Une page qui en insère un discret ferait donc compter du temps sans
  visionnage réel. Même borne que ci-dessus : temps réel dépensé, onglet
  au premier plan, paire plateforme/identifiant valide, plafond quotidien.
- **Le crédit par l'extension est actif** (`WatchSessionCredentialGuard`
  posée sur `POST /watch-sessions/*`, voir menace 1) : les deux risques
  ci-dessus produisent donc désormais un gain réel, borné aux mêmes
  garde-fous serveur (durée recalculée depuis l'horloge serveur, plafond
  quotidien). Le gain reste un temps de visionnage réellement dépensé,
  onglet au premier plan, sur une paire valide.

## Conformité

- RGPD : minimisation des données collectées (empreintes d'appareil, IP) et information claire dans la politique de confidentialité.
- Voir [10-legal-compliance.md](10-legal-compliance.md) pour le cadre juridique du jeu-concours et le lien avec les exigences anti-fraude renforcées.

## Process de merge obligatoire

Avant tout merge d'une pull request sur `dev` ou `main`, quelle que soit la
zone touchée, l'agent cybersécurité doit réaliser les deux vérifications
suivantes et les valider explicitement sur la carte Trello associée :

1. **Audit de sécurité** portant sur le changement proposé :
   - recherche de vulnérabilités OWASP pertinentes pour le code modifié
     (injection, contrôle d'accès, gestion des secrets, désérialisation,
     dépendances vulnérables) ;
   - vérification que les mitigations listées plus haut dans ce document
     (anti-fraude watch time, comptes multiples, rate limiting, intégrité
     du tirage) ne sont pas affaiblies par le changement ;
   - vérification qu'aucun secret (clé API, token, mot de passe) n'est
     introduit en clair dans le code ou la configuration versionnée.
2. **Tests unitaires** : exécution de la suite de tests unitaires du
   périmètre modifié et confirmation qu'elle passe intégralement, en plus
   du passage de la CI (voir [07-ci-cd.md](07-ci-cd.md)). L'agent
   cybersécurité vérifie aussi que les nouveaux comportements sensibles
   (validation de heartbeat, calcul de points, création de ticket, tirage)
   sont couverts par au moins un test, pas seulement que la suite existante
   passe.

Si l'un des deux points échoue, la pull request n'est pas approuvée et le
merge n'a pas lieu, indépendamment du résultat de la CI automatisée : ce
contrôle est un gate humain (agent) en plus du gate automatisé.

## Décisions de la revue sécurité V1.0

- Menaces spécifiques revues : watch time et multi-appareils, comptes
  multiples, abus REST et WebSocket, privilèges administrateur et intégrité du
  tirage. Les connexions sociales sont désactivées en V1.0.
- Seuils et fenêtres de rate limiting documentés dans la section « Abus des
  endpoints API »; la couverture des contrôleurs et les preuves déployées
  restent à vérifier pour ACT-05.
- Détection anti-fraude fondée sur des règles internes déterministes et des
  `FraudFlag`. Aucun service tiers ni empreinte d'appareil n'est retenu en V1.0,
  afin de limiter les données personnelles et la dépendance externe.

## E-mails transactionnels Hostinger (contrôles de conception)

- État courant: `AuthController` expose `POST /auth/password-reset/request`,
  `/auth/password-reset/confirm`, `/auth/email-verification/confirm` et
  `/auth/email-verification/resend`; `ContactController` expose `POST /contact`.
  Le schéma contient les deux tables de jetons et une relation de parrainage
  facultative, liée une seule fois à l'inscription par un code public unique.
  Aucun ledger de récompense ni outbox n'est implémenté.
- `MailModule` injecte `HostingerMailTransport`, adaptateur Hostinger Mail API
  implémenté et activé seulement si `HOSTINGER_MAIL_API_TOKEN` et
  `HOSTINGER_MAIL_MAILBOX_RESOURCE_ID` sont configurés côté serveur. Sans
  configuration, l'envoi échoue fermé. Les demandes reset/vérification gardent
  une réponse neutre; un jeton associé à un message non envoyé est supprimé.
  Au renvoi, les anciens jetons de vérification sont supprimés et remplacés
  atomiquement; si l'envoi échoue, le nouveau jeton est supprimé. L'inscription
  conserve le compte si l'envoi initial échoue.
  Le formulaire contact retourne une erreur générique en cas de configuration
  absente ou d'échec API. Le token Mail API `skkup-local-dev` a été créé pour la
  mailbox autorisée. La lecture seule `GET /api/v1/me` a répondu HTTP 403; le
  `resourceId` reste inconnu. Le secret n’est pas dans le dépôt, le runtime n’a
  pas été vérifié et aucun message réel n’a été envoyé.
- Le schéma d'envoi Hostinger n'offre ni `from` ni `reply_to`; il utilise
  l'adresse principale de la mailbox gérée et accepte `display_name` (fixé à
  `Skkup`). Une réponse HTTP 204 signifie que le message a été accepté pour
  distribution, pas qu’il a été remis ou lu. Le propriétaire autorise ce From.
  Le destinataire contact reste `contact@skkup.fr`; l'adresse du visiteur est
  fournie dans le corps du message, sans Reply-To.
- Seul le backend appelle Hostinger Mail API. Aucun secret fournisseur n'est
  envoyé au navigateur, inclus dans l'image Docker, commité ou journalisé.
  Envoi SMTP et repli SMTP exclus.
- Les demandes reset/vérification renvoient le même statut et corps neutres
  pour un compte absent ou présent, mais la latence peut différer selon l'état
  du compte et le transport synchrone. L'inscription conserve son `409` actuel
  pour adresse déjà utilisée; ce risque d'énumération distinct n'est pas
  modifié ici.
- Jetons CSPRNG, hash seul en base, usage unique, liés au compte et expirés
  (reset: 1 h; vérification: 24 h). Ils ne figurent pas dans les logs. Les
  formulaires ne transmettent le jeton qu'au endpoint de confirmation prévu.
- Les liens gardent le jeton dans le fragment URL. Le navigateur ne transmet
  pas ce fragment dans la requête HTTP ni dans l'en-tête `Referer`; la
  configuration globale `Referrer-Policy: strict-origin-when-cross-origin`
  reste donc applicable sans politique dédiée `no-referrer` pour ces liens.
- Quotas du contrôleur courant: reset/request 3/heure par clé de suivi,
  reset/confirm et verification/confirm 5/heure par clé de suivi,
  verification/resend 3/heure par compte et IP. Le guard contact est actif à
  3/heure par clé de suivi, en plus du préfiltre global 120/minute/IP. Les
  compteurs sont en mémoire par processus, repartent à zéro au redémarrage et
  ne sont pas mutualisés entre instances. Quotas cibles révisables: reset 3/heure/adresse,
  10/15 min/IP et 10 confirmations/min/IP; vérification 3/heure et
  10/jour/compte, 10/min/IP; contact 5/heure et 10/jour/IP. Ne pas journaliser
  l'adresse utilisée comme clé.
- Consommation d'un jeton de reset, mise à jour du hash de mot de passe et
  incrément de `sessionVersion` atomiques. La confirmation e-mail renseigne
  `emailVerifiedAt`. Le lien de parrainage est facultatif, unique par filleul
  et écrit lors de son inscription; les codes invalides et l'auto-parrainage
  sont refusés. Les notifications ne révèlent pas l'adresse e-mail du filleul
  au parrain. Aucun crédit ni bonus n'est appliqué.
- Enregistrer les messages reset/vérification dans une outbox chiffrée dans la
  transaction avant envoi asynchrone. Limiter à trois tentatives. Après échec
  définitif, retirer la charge utile et garder uniquement un code fournisseur
  expurgé et l'identifiant de requête. Le compte reste créé et utilisable. Une
  nouvelle demande crée un nouveau jeton. L'envoi des notifications de
  parrainage est actuellement synchrone et sans reprise après échec.
- Le contact borne le nom à 100 caractères, l'adresse e-mail à 254, le sujet
  à 120 caractères et le message à 5 000 caractères, avec minima 2/3/10 pour
  nom/sujet/message, ainsi que sa cadence. Ne jamais accepter de destinataire,
  expéditeur technique ou en-tête arbitraire du client. Ne pas conserver le corps en base, outbox ou
  logs. En cas d'échec, retourner une erreur neutre avec identifiant de
  requête, sans prétendre que le message est parti.
- Rôle des adresses: `contact@skkup.fr` est le destinataire fixe des formulaires,
  jamais leur expéditeur. L'adresse principale de la mailbox existante est le
  From effectif imposé par l'API et accepté par le propriétaire. Le jeton Mail
  API doit être limité à la mailbox nécessaire; aucun SMTP.
