# Backend Skkup

API NestJS de Skkup. Elle fournit les routes REST authentifiées, les règles
métier et les événements Socket.IO. PostgreSQL/Prisma conserve les données et
Redis prend en charge les traitements asynchrones.

## Frontière Auth et temps réel

`AuthRuntimeModule` possède l'unique configuration `JwtModule` du backend et
l'unique provider `SessionRevocationService`. `AuthModule` et `RealtimeModule`
importent ce module runtime; `AuthModule` le réexporte pour les modules métier
existants. Cette composition supprime la dépendance circulaire entre Auth et
Realtime tout en partageant la même instance du service de révocation. Le test
`src/auth/auth-runtime.module.spec.ts` vérifie la composition Nest et l'identité
de l'instance injectée dans Auth, le gateway et l'administration, sans démarrer
de base de données ni socket. Ce refactor limité ne vaut pas approbation globale;
`docs/design/design-readiness.md` reste `Status: review`.

## Installation et démarrage

Prérequis : Node.js compatible avec le projet, PostgreSQL et Redis. Configurez
`DATABASE_URL`, `REDIS_URL` et `JWT_SECRET`, puis lancez :

```bash
npm ci
npm run start:dev
```

## Vérification du backend

Pour lancer les contrôles sans appliquer de réparation automatique, utilisez
`./node_modules/.bin/eslint "{src,apps,libs,test}/**/*.ts"`,
`npm test -- --runInBand`, `npm run typecheck`,
`DATABASE_URL=postgresql://audit:audit@127.0.0.1:5432/audit npx prisma validate`
et `npm run build`. Le lint est volontairement lancé directement, car
`npm run lint` inclut `--fix` et réécrit les fichiers. Les tests qui démarrent
Supertest peuvent demander l’autorisation d’ouvrir un port localhost éphémère;
les tests unitaires ne nécessitent pas de base réelle.

## Dépendances de production et scripts npm

Le backend verrouille ses dépendances dans `package-lock.json`. Le contrôle du
runtime utilisé par l’image et le conteneur de migration est
`npm audit --omit=dev`; `npm audit` inclut aussi les outils de test et de build.
Les overrides de `package.json` maintiennent des versions corrigées de
dépendances transitives lorsque leurs plages amont n’ont pas encore été
actualisées.

L’override `mysql2` est fixé à `3.25.0`, version corrigée de l’avis
[GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9). Prisma
7.10.1 déclare encore `mysql2` 3.24.4; cette surcharge reste dans la même
version majeure et évite de migrer Prisma pour corriger le pilote transitif.
Le datasource Skkup utilise PostgreSQL, donc le mode MySQL
`NO_BACKSLASH_ESCAPES` décrit par l’avis n’est pas utilisé par l’application.
La surcharge reste néanmoins contrôlée par `npm audit --omit=dev` et doit être
réexaminée lors d’une mise à jour Prisma.

Nest CLI 11.0.24 déclare `glob` 13.0.6 sans plage; l’override scoped
`@nestjs/cli.glob` utilise 13.0.7, correctif de même major. Les outils Jest
30.4.1 gardent `glob` 10.5.0, dont la branche 10 n’a pas de version corrigée
publiée. `minimatch` 10.2.6 reste aussi affecté; sa version corrigée est en
major 11. Ces chemins concernent les outils de développement et restent visibles
dans `npm audit`, mais pas dans `npm audit --omit=dev`.

Le lockfile conserve Jest 30.4.1 après comparaison avec 30.5.2. Cette dernière
version introduit `babel-plugin-istanbul` 8 et `test-exclude` 7, ce qui ajoute
des chemins vulnérables `glob` et `minimatch` dans les outils de test et porte
les avis modérés de 11 à 19. `npm audit fix` peut donc accroître le graphe
signalé même si les tests passent; relisez le diff du lockfile et les totaux
avant de retenir ses mises à jour.

L’audit complet peut aussi relever des avis dans les outils de développement,
notamment `glob` et `minimatch` transitifs de Nest CLI 11. Leur correctif
proposé demande le passage majeur à Nest CLI 12; ce lot ne force pas cette
migration d’outil, et ces paquets ne sont pas inclus dans l’image runtime.

Prisma CLI et `@prisma/engines` sont nécessaires à la génération et aux
migrations. Le champ `allowScripts` autorise leurs scripts d’installation pour
les versions exactes déclarées. Lors d’une mise à jour Prisma, alignez
`prisma`, `@prisma/client`, `@prisma/adapter-pg` et les deux entrées Prisma de
`allowScripts`, puis contrôlez `npm install-scripts ls`, `npx prisma generate`,
`npm run build` et `npm audit --omit=dev`. Les scripts d’installation des autres
dépendances ne sont pas approuvés globalement. `npm audit fix --force` peut
imposer des versions majeures ou incompatibles; examinez son plan avant toute
application.

## Tests et contrôles

Les quotas avant et après authentification sont testés ensemble dans
`src/common/throttler.guards.spec.ts`: réponses 401/403 répétées puis 429,
et quota post-authentification isolé par utilisateur et adresse IP. Jest ne
découvre que les fichiers correspondant à `.*\.spec\.ts$`; garder les tests
de garde dans ce fichier évite les copies suivies qui ne seraient pas exécutées.

```bash
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run typecheck
```

## E-mails transactionnels Hostinger Mail API

Les routes présentes sont `POST /auth/password-reset/request`,
`POST /auth/password-reset/confirm`, `POST /auth/email-verification/confirm`,
`POST /auth/email-verification/resend` (session requise),
`GET /auth/referral-code` (session requise) et `POST /contact`.
Le schéma conserve les jetons reset/vérification sous forme de hash. La
confirmation reset révoque les sessions, appariements de l'extension et
sessions de suivi. La demande reset répond de façon neutre même lorsque le
transport échoue. L'inscription reste possible si le message de vérification
ne part pas. Sa réponse contient `emailVerificationSent`: `true` signifie que
Hostinger a accepté la demande, pas que le destinataire l'a reçue; `false`
signale un transport absent ou un échec. La route authentifiée de renvoi expose
le même résultat dans `emailSent`. Le frontend peut donc annoncer un prochain
pas exact sans interrompre la connexion. La récupération de mot de passe garde
la même réponse neutre pour un compte inconnu, une demande acceptée ou un échec,
afin de ne pas révéler si l'adresse est inscrite. Les journaux d'échec ne
contiennent que le type de flux et son résultat, sans adresse, jeton, URL ni
message du fournisseur. Le reset n'écrit aucun journal par demande. Le
transport émet une seule alerte générique au démarrage si sa configuration est
absente, sans journaliser les valeurs. Le traitement du reset est déclenché en
arrière-plan pour que le corps et le statut `202` soient renvoyés avant la
recherche du compte et toute attente du fournisseur. Ce traitement est
best-effort en mémoire et non durable: un redémarrage du processus peut
interrompre une demande en cours. Aucun mécanisme outbox ou de reprise n'est
fourni. Le formulaire contact ne journalise ni ne persiste son corps et
retourne une erreur générique si l’API refuse la demande.

Le parrainage est facultatif à l'inscription via `codeParrainage`, un code
unique de 12 caractères hexadécimaux. Chaque compte reçoit un code; la route
authentifiée `GET /auth/referral-code` permet au titulaire de le retrouver.
Un code inconnu ou un auto-parrainage est refusé avant la création du compte.
L'association `parrainId` et les crédits sont créés dans la même transaction:
15 points au parrain et 15 au filleul, avec deux lignes de ledger
`REFERRAL_BONUS`. L'inscription unique du filleul rend le crédit idempotent.
L'inscription déclenche une notification au filleul et au parrain; le message
destiné au parrain ne contient que le pseudo du filleul, jamais son adresse
e-mail. Les deux envois sont best-effort et synchrones, sans reprise après
échec. Cette règle remplace explicitement l'absence de récompense historique
d'ADR-022.

Après consommation réussie d’un jeton de vérification, le backend envoie une
seule fois un e-mail de bienvenue HTML et texte avec le pseudo du compte. Le
message reprend le contenu et l’ordre du PDF de bienvenue, le logo public
Skkup utilisé par l’en-tête du site et le lien officiel Chrome Web Store. Son
objet n’emploie pas de tiret et n’est pas répété dans le corps du message.
L’envoi intervient après la
transaction qui marque l’adresse vérifiée; un jeton expiré, invalide ou déjà
consommé ne déclenche aucun message. Un échec du transport est journalisé sans
donnée personnelle et ne remet pas en cause la validation. Si le transport est
absent, le backend journalise `transactional_mail welcome transport_unavailable`,
sans donnée personnelle, et conserve également la validation. L’envoi reste
best-effort et sans reprise durable: l’acceptation Hostinger ne garantit pas
la remise finale, et une panne peut laisser le membre sans ce message.
Lors d’une nouvelle inscription, `POST /auth/register` exige séparément
`accepteCgu`, `accepteReglement` et `attesteMajoriteResidence` à `true`.
L’application enregistre côté serveur l’identifiant versionné (empreinte
SHA-256 du fichier source fourni et date) et l’horodatage de chaque accord; les
comptes existants restent sans preuve rétroactive. Après validation de
l’adresse, le mail de bienvenue confirme la date et fournit les liens vers les
copies HTML conservées correspondant à l’inscription. Les liens HTML publics
versionnés ne doivent pas être réutilisés pour un autre contenu :
`/conditions-generales/2026-12-26` et `/reglement/2026-12-26`.

Les sponsors peuvent aussi servir de partenaires pour la vitrine. Le champ
`Sponsor.publie`, distinct de `actif`, est faux par défaut; `POST
/admin/sponsors` crée donc un brouillon par défaut. `PATCH
/admin/sponsors/:id` permet à l’administration de modifier les champs et l’état
de publication. `DELETE /admin/sponsors/:id` supprime le partenaire après
confirmation par l’interface et enregistre un événement `SPONSOR_DELETED`.
Les lots associés sont conservés et leur `sponsorId` devient `null` par la
relation PostgreSQL `onDelete: SetNull`; le endpoint retourne leur nombre dans
`lotsDetached`. `GET /admin/sponsors` reste réservé aux administrateurs et
inclut les brouillons. `GET /public/partners` ne retourne que les sponsors
explicitement publiés, avec leurs champs publics `id`, `nom`, `logoUrl` et
`siteUrl`. `siteUrl` est facultatif, accepte uniquement les URL HTTPS et permet
à la vitrine de rendre le logo ou l’icône du partenaire cliquable vers son site.

`HostingerMailTransport` utilise le contrat officiel `POST
/api/v1/mailboxes/{mailboxResourceId}/send`, avec jeton Bearer, délai maximal de
8 secondes, redirections HTTP refusées et erreurs neutralisées. Il est inactif
si `HOSTINGER_MAIL_API_TOKEN` ou `HOSTINGER_MAIL_MAILBOX_RESOURCE_ID` manque.
A Dokploy, ces deux variables doivent être ajoutées à l’environnement du service
Backend. `docker-compose.dokploy.yml` les transmet au conteneur sans valeur par
défaut; une variable absente reste vide et désactive l’envoi. Les secrets doivent
être configurés dans l’environnement Dokploy, jamais dans le dépôt ou l’image.
Le Compose de production exige aussi `FRONTEND_PUBLIC_URL=https://skkup.fr` pour
construire les liens de récupération et de vérification. Si cette variable est
absente ou invalide, le traitement du mot de passe oublié abandonne la demande
avant l’appel Hostinger, tout en conservant sa réponse HTTP neutre.
Aucun SMTP de secours n’existe. La requête Hostinger utilise `display_name`
avec la valeur fixe `Skkup`, mais ne contient ni `from` ni `reply_to`. L’adresse
expéditeur est donc celle de la mailbox dont l’identifiant est configuré dans
`HOSTINGER_MAIL_MAILBOX_RESOURCE_ID`. Pour obtenir exactement
`Skkup <no-reply@skkup.fr>`, cette intégration doit cibler une mailbox dont
l’adresse est `no-reply@skkup.fr`; un alias ne suffit pas. Le contrat Mail API
ne propose pas de champ permettant de remplacer l’adresse de la mailbox. Les
alias peuvent être sélectionnés dans Hostinger Webmail, mais Hostinger ne
documente pas leur envoi depuis une application externe. Le jeton utilisé doit
être autorisé pour la mailbox ciblée. Références : [Mail API Hostinger](https://docs.hostinger.com/emails/mail-api.md), [modèle de requête officiel](https://github.com/hostinger/mail-api-typescript-sdk/blob/main/docs/V1SendRequest.md) et [envoi depuis un alias dans Hostinger Webmail](https://www.hostinger.com/support/how-to-send-emails-from-an-email-alias-using-hostinger-mail-web-app/).

`contact@skkup.fr` est le destinataire fixe du formulaire; l’adresse du visiteur
est incluse dans le contenu et n’est pas utilisée en Reply-To, champ absent du
contrat Mail API. La réponse Hostinger `204` signifie seulement « accepté pour
distribution »; elle ne confirme pas la remise finale au destinataire. Le code
courant ne contient pas d’outbox transactionnelle. Le parrainage est associé à
l'inscription par code et crédite +15 points à chaque partie atomiquement. Les limites de débit
utilisent le stockage mémoire NestJS par processus:
les compteurs repartent à zéro au redémarrage et ne sont pas partagés entre
instances. La valeur runtime de `TRUSTED_PROXY_HOPS` n’a pas été vérifiée.

Les URLs de frontend utilisent `FRONTEND_PUBLIC_URL`. Configurez le jeton Mail
API (pas le jeton Hosting API) et l’identifiant ressource de la mailbox dans
`backend/.env.mail`, fichier local ignoré par Git et chargé uniquement par le
service `backend` dans Docker Compose. Démarrez depuis la racine du dépôt :

```bash
cp backend/mail.env.example backend/.env.mail
chmod 600 backend/.env.mail
```

Renseignez les deux valeurs dans `backend/.env.mail` depuis un éditeur local,
sans les copier dans un terminal partagé ou un journal. `.env.mail` est exclu
du suivi Git par `backend/.gitignore`. Utilisez Docker Compose 2.24.0 ou plus
récent pour que l’entrée `env_file` optionnelle (`required: false`) soit prise
en charge. Après configuration, recréez le backend pour charger les valeurs :
`docker compose up -d --force-recreate backend`. Le fichier d’exemple ne contient
aucun secret; ne placez jamais ces valeurs dans le `.env` racine, qui est
injecté à plusieurs services. Ne les ajoutez jamais au dépôt ou aux logs.
Pour obtenir l’identifiant sans envoyer de message, appelez `GET
https://api.mail.hostinger.com/api/v1/me` avec le jeton Mail API limité à la
mailbox concernée, puis relevez son `resourceId` dans la réponse `data` à côté
de `address`. Ne copiez pas le jeton dans un terminal partagé ni dans une
capture; n’utilisez pas les jetons de Hosting API. Cette lecture seule ne teste
pas l’envoi.
Le backend ne lit jamais le contenu des erreurs Hostinger. Sources officielles :
[API Mail](https://docs.hostinger.com/emails/mail-api.md),
[compte authentifié et liste des mailboxes](https://docs.hostinger.com/emails/mail-api/account/get-the-authenticated-account.md),
[SendApi](https://github.com/hostinger/mail-api-typescript-sdk/blob/main/docs/SendApi.md),
[schéma du corps d’envoi](https://github.com/hostinger/mail-api-python-sdk/blob/main/docs/V1SendRequest.md).

## Crédit des points de visionnage

Le backend crédite 10 points par heure complète de visionnage validé. Les
cumuls atteignent 35 points à 3 heures grâce au premier bonus de palier de
5 points, puis 75 points à 7 heures. Le palier de 8 heures ajoute un second
bonus de 5 points et porte le cumul à 90 points, plafond quotidien. Le bonus
horaire des streams partenaires s'ajoute au calcul, sans dépasser ce plafond.
La progression renvoyée par le heartbeat indique le temps restant et le montant
estimé du prochain crédit; l'extension ne calcule pas elle-même les points.

Les sessions YouTube restent ouvrables et leurs heartbeats restent acceptés
pour maintenir la lecture et le suivi de présence, mais elles ne créditent
aucun point et ne renvoient pas de progression de récompense. Cette règle est
appliquée par le backend quelle que soit la source (extension ou lecteur
intégré). Leur durée validée est exclue du cumul quotidien utilisé pour
déclencher des points sur Twitch ou Kick. La détection et la lecture YouTube
restent indépendantes de cette suspension des récompenses.

## Catalogue public Streams

La route publique `GET /streams`, la route d'administration de modification
des récompenses `PATCH /streams/admin/:id/reward` et le compteur `activeStreams`
du résumé Admin sont retirés. L'interface ne propose plus le catalogue. Le
modèle `Stream` et ses lignes restent en base, car le calcul interne des points
de session utilise encore les réglages existants; aucune migration, suppression
de données ou modification du schéma n'est effectuée. Les routes de pairing
extension et de session de visionnage restent actives. Aucune donnée de production n'est
modifiée et aucune version ni fiche Chrome Web Store n'est publiée ou retirée.

## Boutique de récompenses

Le module `shop` gère le catalogue Viewer/Admin, les codes promo et bons
numériques, ainsi que les offres de ticket reliées à un tirage. Les lots
matériels de tirage restent dans `RaffleLot` et sont gérés par les écrans
Tirages/Sponsors. `POST /shop/purchase` débite le solde et inscrit une
transaction `SHOP_PURCHASE` négative dans la même transaction PostgreSQL que
l'achat et l'attribution du code ou du ticket. La clé d'idempotence par compte
évite les doubles débits; le stock, la limite par compte et la fenêtre du
tirage sont revérifiés côté serveur.
Le prix de l'article `RAFFLE_TICKET` est exactement 2 500 points et le backend
le valide à la création, à la modification et avant débit. Les tickets
concours sont visibles et achetables quand l'article est actif, disponible et
lié à un tirage ouvert. L'article courant crée un ticket attaché au tirage,
tandis que le droit générique non expirant décrit par ADR-022 reste à
implémenter. Leur disponibilité ne dépend pas d'une variable d'approbation
juridique; ce comportement ne constitue pas une validation de conformité.
Les endpoints de boutique personnelle `GET /shop/items`, `POST /shop/purchase`,
`GET /me/shop/purchases` et `GET /me/shop/purchases/:id/code` utilisent
`ShopAccessGuard`, qui relit le rôle en base et autorise uniquement `VIEWER` et
`ADMIN`. Cette autorisation limitée
permet à un compte Admin d’utiliser son propre catalogue et ses achats; les
routes de gestion `/admin/shop/*` restent protégées séparément par
`AdminGuard`. Le guard global `ViewerGuard` reste inchangé.
Les imports de codes, le changement de type/tirage d'un article et les achats
sérialisent leurs opérations en verrouillant la ligne de l'article avec
`SELECT ... FOR UPDATE`. Cela empêche une modification du type de se glisser
entre la validation des achats/codes existants et l'écriture concurrente.

Les codes sont chiffrés à l'import avec AES-256-GCM et une clé secrète
`SHOP_CODE_ENCRYPTION_KEY_V1` (64 caractères hexadécimaux). Configurez-la depuis
le gestionnaire de secrets avant d'importer des codes; ne l'ajoutez jamais au
dépôt ou aux journaux. La perte de la clé rend les codes importés illisibles,
il faut donc prévoir sauvegarde et rotation contrôlée. Seul l'acheteur peut
consulter son code via `/me/shop/purchases/:id/code`; la réponse est marquée
`no-store`. Les listes Viewer et Admin n'exposent jamais les valeurs secrètes.
L'envoi email est hors de cette version: les codes sont consultables dans Mes
achats. La disponibilité technique des tickets et tirages ne constitue pas
une validation juridique.

Les tests ciblés du domaine sont dans `src/shop/shop.service.spec.ts`. Pour le
plafond quotidien, les points consommés en boutique ne diminuent pas le cumul
de visionnage: `watch-sessions` ne somme que les transactions `WATCH_TIME`.
Cette restriction est couverte par le test ciblé du heartbeat.

Les tests E2E démarrent l'application complète et nécessitent une base
PostgreSQL et Redis accessibles via `DATABASE_URL` et `REDIS_URL`. Le client
Prisma est régénéré avant les contrôles d'intégration lorsque le schéma évolue.
La configuration Jest E2E résout les imports TypeScript générés par Prisma et
fournit uniquement un secret JWT de test si aucun secret n'est défini.
La CI démarre PostgreSQL et Redis éphémères, puis appelle
`scripts/run-isolated-e2e-suite.sh` séparément pour chaque suite E2E protégée.
Le helper applique les migrations avant chaque suite et exige son identifiant
`E2E_SUITE` ainsi que son garde dédié, avec tous les autres gardes à `0`. Les
Les huit suites exécutées sont `announcements-lifecycle`, `auth-lifecycle`,
`extension-pairing`, `daily-checkin`, `raffle-admin-draw`,
`watch-session-heartbeat`, `scratch-card-no-win` et `account-retention`. La CI
n'utilise aucun secret de production.

La suite `auth-lifecycle` inclut aussi le parcours admin synthétique de
désactivation/réactivation: refus anonyme et Viewer, `actif`, `sessionVersion`,
révocation de session et deux événements d'audit vérifiés dans PostgreSQL.
Cette preuve isolée ne couvre ni l'usage d'un ancien jeton après réactivation,
ni le runtime déployé ou la CI au SHA de livraison.

## Appareils associés de l'extension

Un compte peut avoir au plus un appareil associé non expiré. Le serveur
sérialise les demandes par compte et PostgreSQL impose l'unicité des lignes
non révoquées. Si un appareil est encore actif, `POST /extension/pair`
répond `409` et laisse le code valide inutilisé; l'utilisateur doit révoquer
l'appareil courant avant de réessayer. Les associations précédentes restent
en base, mais `GET /extension/pairings` ne renvoie que l'appareil courant
non révoqué et non expiré, ou une liste vide.

La migration `20261110000000_single_active_extension_pairing` conserve les
lignes existantes et révoque les associations non révoquées plus anciennes
avant de créer l'index unique partiel PostgreSQL.

Le test HTTP ciblé `test/me-dashboard-viewer.e2e-spec.ts` signe ses jetons
avec la valeur initiale de `JWT_SECRET`, déjà capturée lors de l'import de
`AuthModule` par `MeModule`. Il ne réassigne donc pas cette variable dans
`beforeAll`; ainsi, la clé du jeton et celle du garde restent identiques en
local et en CI. La suite couvre le refus anonyme (`401`) et l'accès au résumé
personnel pour `VIEWER` et `ADMIN` (`200`); elle simule la session et le service
d'agrégation, donc ne vérifie pas l'agrégation Prisma ni sa persistance. Pour
la lancer depuis `backend/` :

```bash
npm run test:e2e -- --runInBand test/me-dashboard-viewer.e2e-spec.ts
```

Le scénario `test/announcements-lifecycle.e2e-spec.ts` démarre le module HTTP
des annonces avec le vrai `PrismaService` et le vrai `AnnouncementsService`.
Il vérifie la visibilité Viewer et les événements d'audit après les mutations
du cycle. Il refuse de s'exécuter sans
`ANNOUNCEMENT_E2E_ALLOW_DATABASE=1`, sur un hôte autre que localhost ou le
service Postgres CI, ou sur une base dont le nom ne contient pas `test` ou
`qa`. Appliquer les migrations sur une base jetable avant de le lancer :

```bash
DATABASE_URL=postgresql://qa:qa@127.0.0.1:5432/skkup_qa \
  ANNOUNCEMENT_E2E_ALLOW_DATABASE=1 npm run test:e2e -- --runInBand \
  test/announcements-lifecycle.e2e-spec.ts
```

En CI, chaque appel au helper définit exactement le garde requis par la suite
sur la base dédiée `skkup_qa`; les autres restent à `0`. En local, ne jamais
activer ces gardes pour une base de développement ou de production.

Pour exécuter une suite E2E backend autorisée dans une cible Docker isolée,
lancer depuis la racine du dépôt :

```bash
bash backend/scripts/test-isolated-e2e-docker.sh announcements-lifecycle
# Parcours HTTP/DB d'authentification et de réactivation admin
bash backend/scripts/test-isolated-e2e-docker.sh auth-lifecycle
# Appairage HTTP/DB de l'extension
bash backend/scripts/test-isolated-e2e-docker.sh extension-pairing
# Check-in quotidien HTTP/DB
bash backend/scripts/test-isolated-e2e-docker.sh daily-checkin
# Tirage administrateur HTTP/DB (US-006)
bash backend/scripts/test-isolated-e2e-docker.sh raffle-admin-draw
# Heartbeat authentifié de session de visionnage (US-004)
bash backend/scripts/test-isolated-e2e-docker.sh watch-session-heartbeat
# Grattage sans gain et activité HTTP/DB
bash backend/scripts/test-isolated-e2e-docker.sh scratch-card-no-win
# Anonymisation de compte et hold de fraude en PostgreSQL synthétique
bash backend/scripts/test-isolated-e2e-docker.sh account-retention
```

Le runner n'accepte que les identifiants de suite `announcements-lifecycle`,
`auth-lifecycle`, `extension-pairing`, `daily-checkin`, `raffle-admin-draw`,
`watch-session-heartbeat`, `scratch-card-no-win` et `account-retention`; il ne prend aucun chemin
de fichier fourni librement en argument. Il utilise un nom de projet unique
et ne charge
aucun fichier `.env`, n'expose aucun port, place les données PostgreSQL dans un
`tmpfs` et connecte les conteneurs à un réseau interne sans sortie. Il applique
toutes les migrations avant les tests HTTP de la suite sélectionnée, puis
supprime les conteneurs, le réseau et l'image locale construite, même si le test
échoue ou est interrompu. Le build de l'image peut nécessiter un accès réseau
pour télécharger des dépendances; l'isolation sans sortie s'applique aux
conteneurs en exécution.

Ces suites valident uniquement les parcours ciblés du cycle des annonces, de
l'auth HTTP/DB, de l'appairage de l'extension, du check-in quotidien et du tirage
administrateur HTTP/DB. Le scénario `raffle-admin-draw` requiert le seul garde
`RAFFLE_DRAW_E2E_ALLOW_DATABASE=1`, fourni par le runner au conteneur jetable.
Il exerce l'endpoint manuel avec PostgreSQL; il ne démarre pas le worker
automatique ni Redis/BullMQ et ne prouve pas l'entropie externe, la revue
humaine ou l'ensemble des critères US-001 à US-006. La CI n'a pas exécuté leurs
parcours intégrés.
La suite `auth-lifecycle` couvre aussi le parcours admin synthétique de
désactivation/réactivation: refus anonyme et Viewer, état `actif`, version de
session et révocation persistés, puis deux événements d'audit PostgreSQL. Ce
scénario ciblé ne prouve ni l'usage d'un ancien jeton après réactivation, ni le
comportement en production ou une exécution CI au SHA de livraison.
La suite `realtime-redis-adapter` passe aussi 1/1 avec Redis réel: elle vérifie
qu'une déconnexion Socket.IO limitée à une room est relayée entre deux
serveurs génériques. Elle n'exerce pas Nest, `SessionRevocationService`, la
session PostgreSQL ou une révocation Auth réelle; les serveurs sont dans le
même processus/conteneur et ce run local n'est pas une preuve CI ou production.
Une relance de `auth-lifecycle` au HEAD testé
`198cdc0b28edf395f916e77360f47ea6dbaf7918` (run
`skkup-e2e-auth-lifecycle-20261119155550-82595-19381`) passe 2/2 après
12 migrations. Elle utilise le vrai `RealtimeGateway` et
`SessionRevocationService`, une socket authentifiée par cookie et la session
PostgreSQL; le logout ferme la socket (`io server disconnect`). Ce scénario
est vérifié en single-process uniquement et ne prouve pas la propagation en
production ou une exécution CI au SHA de livraison.
Le scénario `watch-session-heartbeat` requiert le seul garde
`WATCH_SESSION_HEARTBEAT_E2E_ALLOW_DATABASE=1`, fourni au conteneur jetable;
il couvre le parcours HTTP/DB de heartbeat, dont l'envoi concurrent du même
intervalle et la vérification qu'un seul crédit est inscrit. Il ne prouve pas
à lui seul tous les critères US-004.
Le scénario `daily-checkin` relit aussi `GET /me/points/history` après les
check-ins et compare les identifiants et montants exposés par HTTP au ledger
PostgreSQL synthétique. Le check-in ne crédite plus de points : son montant
`pointsCredites` vaut `0` et la récompense est une carte à gratter classique,
indépendamment de la variable d'approbation historique.
Le scénario `raffle-admin-draw` inclut un scénario déterministe et test-only
qui retarde l'insertion d'un ticket dans la base jetable afin d'exercer la
course entre inscription et clôture du tirage. L'inscription verrouille la
ligne du tirage avant de vérifier son état et de créer le ticket; elle est
ainsi ordonnée avec la mise à jour de clôture et l'instantané des participants.
Le déclencheur de délai du scénario reste uniquement dans la base jetable et
n'ajoute aucun comportement au schéma produit.
Le scénario `scratch-card-no-win` requiert le seul garde
`SCRATCH_CARD_NO_WIN_E2E_ALLOW_DATABASE=1`, fourni au conteneur jetable; il
vérifie le grattage sans gain avec PostgreSQL et la transaction de montant zéro.
Le scénario `account-retention` requiert le seul garde
`ACCOUNT_RETENTION_E2E_ALLOW_DATABASE=1`; il vérifie en PostgreSQL synthétique
la suppression/anonymisation d'un compte arrivé à échéance, le délai de
conservation du ledger détaché et le maintien d'un compte avec un signal de
fraude ouvert. Il ne consulte et ne modifie aucune donnée de production.

Une carte à gratter révélant « rien » crée une activité `CARTE_A_GRATTER` de
montant `0`. Cet enregistrement rend le résultat visible dans l'activité
récente sans créditer le solde ni émettre de notification de points. La mise à
jour de la carte et l'activité sont atomiques.

## Cycle des annonces

Les annonces suivent les états `DRAFT`, `PUBLISHED` et `ARCHIVED`. Les routes
de mutation restent protégées par `AdminGuard`:

- `POST /admin/announcements` crée toujours un brouillon masqué.
- `POST /admin/announcements/:id/publish` publie explicitement un brouillon.
- `DELETE /admin/announcements/:id` archive sans supprimer.
- `POST /admin/announcements/:id/restore/:eventId` restaure l'instantané d'un
  événement d'archive.

Les réponses d'administration exposent `status` et conservent `actif` comme
alias de compatibilité (`true` uniquement pour `PUBLISHED`). Le `PATCH` accepte
encore un ancien champ `actif` et le traduit en publication ou archivage; les
nouveaux clients doivent employer les actions explicites. Une édition archivée,
une publication d'un état autre que brouillon et une restauration d'un événement
qui n'est pas une archive renvoient `409`. Une publication ou un archivage
répétés sont idempotents sans événement d'audit supplémentaire. Les mutations
et leurs événements d'audit sont écrits dans une transaction.

La migration `20261023000000_announcement_lifecycle_and_kick` conserve toutes
les annonces: `actif=true` devient `PUBLISHED`, `actif=false` devient
`ARCHIVED`, sans republier les annonces masquées. Un trigger maintient l'alias
`actif` pour les anciennes instances et clients. Le rollback applicatif vers une
version qui ignore `status` continue de masquer les brouillons comme annonces
inactives; le retour complet à la distinction DRAFT/ARCHIVED requiert une
version qui lit `status`. La migration ne supprime ni données ni ancienne
colonne. L'énumération de plateforme ajoute aussi `KICK` sans modifier les
valeurs existantes.

## Annonces viewer

`GET /viewer/announcements` requiert un JWT valide et accepte les comptes
Viewer et Admin, afin que l’administrateur puisse aussi consulter son dashboard
viewer. La route conserve une limite de 60 requêtes par minute. Elle fournit les
annonces publiées (`status: PUBLISHED`), y compris celles dont la date de début
est future ou dont la date de fin est passée. Les brouillons et annonces
archivées sont exclues. La réponse est paginée par lots fixes de 50 éléments :
`{ items, nextCursor }`. Envoyer `nextCursor` dans le paramètre `cursor` pour
lire la page suivante; il vaut `null` à la dernière page. Le curseur opaque est
stable sur `createdAt` puis `id`; aucun total ni taille de page client n'est
accepté. Chaque élément expose le titre et le texte brut nécessaires au menu
Notifications; aucun suivi de lecture, compteur ou donnée personnalisée par
utilisateur n'est géré par cette route. Les appels sans JWT valide restent
refusés.
L'endpoint historique `GET /announcements/active` reste distinct et continue
de filtrer les annonces selon leur période courante.

La suite ciblée `npm run test:e2e -- --runInBand
test/announcements-viewer.e2e-spec.ts` vérifie le câblage HTTP viewer, les refus
anonymes, les rôles Viewer/Admin, la validation des IDs et le curseur. Au run du
2026-11-19, elle passe 8/8 au SHA `a3965bb7` (la version initiale 7/7 au
SHA `8431aa7d`); le cas ajouté vérifie qu'une session mockée révoquée reçoit
401 sans appel au contenu. JWT/AuthSession, `PrismaService` et
`AnnouncementsService` restent simulés; cela ne prouve pas le cycle PostgreSQL,
la persistance, l'expiration réelle ou l'interface Notifications.

`POST /viewer/announcements/unread-count` compte les annonces publiées qui ne
figurent pas dans les IDs de lecture envoyés par le navigateur. La requête
accepte au plus 1 000 IDs uniques de 1 à 64 caractères et reste limitée à 60
appels par minute. Le serveur ne stocke pas l’état de lecture. La réponse
contient le nombre publié, le nombre lu parmi ces publications et une empreinte
SHA-256 de l’ensemble publié; le client vérifie l’empreinte lorsqu’il répartit
plus de 1 000 IDs sur plusieurs appels.

## Notification de création d'un tirage

`POST /admin/raffles` utilise l'identifiant de l'administrateur authentifié
comme auteur des traces d'audit et de l'annonce. La transaction crée le tirage
et ses lots, crée un brouillon d'annonce, puis le publie et écrit les
événements `RAFFLE_CREATED`, `ANNOUNCEMENT_CREATED` et
`ANNOUNCEMENT_PUBLISHED`. Toute erreur avant le commit annule ensemble le
tirage, les lots, l'annonce et les audits.

Le titre de notification est borné à 160 caractères; le texte garde le titre
complet du tirage ainsi que la date prévue d'ouverture et la date prévue du
tirage, formatées selon le fuseau `Europe/Paris`. Il n'expose pas la graine de
l'organisateur ni les lots. L'annonce devient visible dans
`GET /viewer/announcements` dès le prochain chargement du centre de
notifications, même si sa date d'ouverture est future; l'endpoint public
`GET /announcements/active` respecte toujours la période de l'annonce.
L'événement temps réel `raffle:status` est émis vers les clients de la room des
tirages seulement après le commit. Si sa diffusion échoue, le tirage et
l'annonce persistés restent valides et disponibles au prochain chargement.

`POST /admin/raffles` ne possède pas de clé d'idempotence. Une répétition de
la requête crée un nouveau tirage et une nouvelle annonce, chacun atomiquement;
la garantie d'une seule paire par tentative logique demanderait une clé
d'idempotence ou une relation unique persistée.

## Aléa auditable des tirages

Le protocole `drand-quicknet-v1` retire à l'administration la saisie de toute graine,
valeur d'entropie, commitment ou ronde. À la création, le backend génère un
seed de 32 octets avec `crypto.randomBytes`, enregistre le secret dans
`RaffleServerSeed`, publie son engagement SHA-256 et épingle une ronde future
drand quicknet avec 15 minutes de marge après la clôture. Les métadonnées
quicknet (chain hash, clé publique, genesis et période) et leur documentation
sont détaillées dans [02-architecture.md](../docs/02-architecture.md#modèle-de-tirage-au-sort).

À l'échéance, le worker passe le tirage de `OUVERT` à `EN_ATTENTE_BEACON` et
persiste le gel et le snapshot ordonné des participants. Il publie l'empreinte
et le volume avant le beacon. L'endpoint
`POST /admin/raffles/:id/draw` ne prend pas de corps et utilise le même chemin
idempotent que le worker. Le client officiel `drand-client@1.4.2` vérifie la
signature et les paramètres de chaîne épinglés, puis l'application contrôle le
numéro exact de ronde. Une preuve absente ou invalide après le gel entraîne
`409`, sans résultat `TIRE`, gagnant ou audit; le statut `EN_ATTENTE_BEACON`
et le snapshot restent pour une nouvelle tentative. Si le round fixe est déjà
passé avant le gel, le statut terminal `RONDE_MANQUEE` est posé et la graine
brute est supprimée dans la même transaction. Aucun snapshot, gagnant ni audit
n'est créé; seul le commitment historique reste. Le worker journalise seulement l'ID du
tirage et la catégorie d'erreur, sans secret. La date de tirage est immuable
après l'engagement de la ronde; les lots sont modifiables seulement avant la
première participation et avant le gel. Aucune ronde ou seed de secours n'est
choisie. Le seed
reste caché jusqu'à `GET /raffles/:id/result` après `TIRE`.

L'algorithme `skkup/raffle/v1` lie le seed, la chaîne, la ronde, le beacon
vérifié et le snapshot canonique, puis tire sans remise par rejection
sampling. Les IDs ordonnés du snapshot et le seed brut sont conservés jusqu'à
365 jours après publication, afin de reproduire les gagnants sans exposer de
lien vers un compte. La maintenance supprime alors le snapshot et le seed brut;
l'engagement SHA-256 et la graine finale restent dans l'historique. Les tirages
terminés sous l'ancien protocole restent des historiques legacy; un tirage
legacy encore ouvert reçoit une adoption serveur, sans attribution rétroactive
d'une preuve drand. Cette preuve applicative ne peut empêcher l'exploitant de
censurer ou d'omettre une publication; un journal append-only indépendant ou
un horodatage extérieur renforcerait l'engagement temporel. Les tirages
préexistants encore ouverts sont adoptés lors du balayage worker : le seed et
le round serveur sont alors créés et leur ancien commitment est conservé comme
historique legacy.

Validation backend locale rapportée pour ce changement : `prisma generate`,
`tsc --noEmit -p tsconfig.json`, compilation E2E dédiée, ESLint ciblé sur 15
fichiers et 7 suites unitaires (144 tests) passent. Le parcours E2E avec base
réelle n'a pas été exécuté : il requiert une base locale isolée `*_test` ou
`*_qa` et `RAFFLE_DRAW_E2E_ALLOW_DATABASE=1`. Aucun statut de CI distante ou de
déploiement n'est revendiqué ici.

## Sessions web et déconnexion par appareil

Chaque inscription ou connexion crée une ligne `auth_sessions` avec un UUID
opaque porté comme `sid` dans le JWT. L'API vérifie en base son propriétaire,
son expiration, son état de révocation et la version globale du compte. Aucun
nom d'appareil, adresse IP ou empreinte n'est enregistré. Les JWT antérieurs
à cette migration, sans `sid`, sont refusés et demandent une reconnexion.

`POST /auth/logout` révoque uniquement le `sid` présenté par le cookie courant,
ferme ses sockets et efface le cookie. Une session ouverte dans un autre
navigateur reste valide. Un cookie absent, invalide ou expiré est quand même
effacé sans révoquer un autre appareil. Le changement de mot de passe et la
désactivation admin conservent la révocation globale via `sessionVersion` et
ferment toutes les sessions. Les lignes de session expirées ou révoquées sont
supprimées après sept jours par la maintenance périodique.

`DELETE /auth/account` est réservé aux viewers authentifiés et limité à trois
tentatives par heure. La transaction refuse la suppression lorsqu'un
signalement de fraude est ouvert, qu'un ticket appartient à un tirage ouvert ou
clôturé sans résultat, qu'une remise de lot reste en attente, ou que le compte
porte une référence d'administration restreinte. En cas de succès, les sessions
et appareils sont supprimés avec le compte, les sessions de visionnage actives
sont invalidées puis détachées; leur fenêtre de 90 jours part du dernier
`dernierHeartbeatAt` et peut déjà être échue à la suppression. Les liens vers
l'historique, les tickets tirés, les gagnants
dont la remise est clôturée, les achats, les transactions de points et les
signalements clos sont détachés et leur champ libre `details` est remplacé par
une formulation neutre avant conservation temporaire. Les cartes à gratter sont
supprimées. Le ledger de points et les achats
anonymisés reçoivent une échéance de douze mois calendaires depuis leur
détachement; les codes numériques suivent
la suppression de leur achat à cette échéance. L'identité et les informations
d'authentification du compte sont supprimées. Les preuves de tirage et les
dossiers de sécurité suivent leur durée propre. La révocation temps réel coupe
les autres connexions; le cookie courant est effacé uniquement après la
transaction réussie. Une réponse de conflit laisse le compte actif pour
permettre la clôture du dossier concerné.

La maintenance périodique applique également les rétentions suivantes, par
lots de 500 lignes au maximum : sessions de visionnage clôturées depuis plus
de 90 jours, signalements de fraude clôturés depuis plus de 12 mois, et tickets
non gagnants d'un tirage effectué depuis plus de trois mois. Une session liée
à un signalement de fraude ouvert est exclue; son lien vers le ledger est
retiré avant la suppression de la session. Les tickets gagnants et les preuves
de tirage ne sont pas supprimés. Les frontières sont strictes : une ligne
arrivée exactement au seuil n'est pas encore purgée.

Les jetons de vérification d'adresse, de changement d'adresse et de
récupération de mot de passe sont purgés 24 heures après expiration ou
consommation. Les appareils d'extension expirés ou révoqués sont purgés après
sept jours. Le nettoyage ne supprime pas les appareils encore valides.

Les achats boutique d'un compte anonymisé sont détachés et conservés 12 mois
via `ShopPurchase.retentionExpiresAt`. À échéance, la commande est supprimée,
ce qui supprime aussi son code numérique associé. Les achats encore liés à un
compte ne sont pas candidats à cette purge.

Le mode de validation de la fonction de maintenance accepte `{ dryRun: true }`.
Il utilise les mêmes critères et lots, retourne les nombres de candidats et
n'appelle aucune opération d'écriture. Ce mode est destiné aux tests et aux
validations locales. Le worker est en aperçu par défaut, y compris dans le
Compose Dokploy. Les écritures ne sont activées qu'avec
`MAINTENANCE_CLEANUP_DRY_RUN=false` dans l'environnement d'exploitation.
Valeur absente ou toute valeur différente de la chaîne exacte `false` garde
l'aperçu; `true` explicite confirme également l'aperçu.
L'événement JSON de fin inclut
`dryRun: true/false` et des compteurs agrégés, sans PII.
Les compteurs de résultat sont agrégés et ne contiennent ni identifiant de
compte, ni adresse, ni contenu de signalement.

Le worker prépare un préavis par e-mail dès 23 mois d'inactivité volontaire
connue. Une activité à la connexion ou à l'ouverture d'une session de
visionnage met à jour cette date et annule le préavis. Le compte viewer est
supprimé à partir de 24 mois d'inactivité, au moins 30 jours après l'envoi du
préavis. Sans transport e-mail disponible, la maintenance compte les préavis
restants et ne supprime aucun compte concerné.

La suppression détache les références d'historique de visionnage, tickets,
gagnants, achats, cartes et signalements, puis supprime le compte, ses sessions,
appareils et jetons. Les transactions de points restent anonymisées pendant 12
mois après la clôture du compte avant leur purge. Les commandes et codes
numériques sont conservés 12 mois après anonymisation du compte. Les comptes
Le traitement supprime les tickets Premium encore en attente, sans raffleId,
avant de détacher les tickets de tirage déjà attribués. Ces entrées en attente ne sont
pas des participations et ne deviennent jamais réaffectables sans propriétaire.
Les comptes
avec fraude ouverte, ticket dans un tirage ouvert ou clôturé, gagnant dont la
remise n'est pas clôturée depuis 12 mois, session active ou récente, sont
exclus de la suppression du compte. L'admin peut clôturer la remise uniquement
après un tirage effectué; cette action enregistre l'heure et l'identifiant de
l'admin. Une notification (`notifieAt`) ne vaut jamais confirmation de remise.
Douze mois après confirmation, la maintenance retire les liens personnels et
le ticket, puis préserve seulement `RaffleDrawAudit` (empreintes cryptographiques
agrégées; aucun identifiant brut de ticket/user dans un JSON d'audit). Les candidats sont
traités par lots de 500. Un compte ayant davantage de gagnants échus reste
inactif, et sa suppression attend la fin de leur anonymisation par les lots
suivants.
Les comptes liés comme auteur d'annonce, créateur ou éditeur de contenu,
créateur de version, acteur d'audit ou administrateur d'un audit de tirage
sont exclus par des filtres `none` avant sélection. Ces relations `Restrict`
ne sont pas nullifiées et ne font pas échouer le lot pour un compte concerné;
aucune preuve de contenu ou d'audit n'est purgée implicitement.

Le worker Dokploy reçoit `HOSTINGER_MAIL_API_TOKEN` et
`HOSTINGER_MAIL_MAILBOX_RESOURCE_ID` depuis l'environnement Dokploy pour
envoyer le préavis. Les variables restent vides par défaut et ne sont pas
stockées dans le dépôt. La maintenance ne journalise que des compteurs
agrégés, sans adresse e-mail ni identifiant de compte.

L'API exige `REDIS_URL` pour activer l'adaptateur Redis de Socket.IO. Celui-ci
propage les déconnexions entre processus; les notifications personnelles
restent limitées aux sessions actives en base. Une vérification locale toutes
les cinq secondes ferme les sockets révoquées si Redis perd temporairement le
subscriber. En cas d'échec de lecture de la source d'autorité, les sockets
authentifiées locales sont fermées. En déploiement répliqué, le répartiteur
doit également garder les sessions Engine.IO du polling sur la même instance.

Les vérifications dédiées incluent `npm test -- --runInBand --runTestsByPath src/auth/guards/admin.guard.spec.ts` depuis `backend/`, qui vérifie un refus AdminGuard, la journalisation du modèle `request.route.path` et l'absence du paramètre sensible de la requête. JWT/Prisma sont mockés; ce n'est pas une preuve de pipeline de logs déployé. Les autres commandes ciblées sont `npm test -- --runInBand src/auth/auth.service.spec.ts src/auth/strategies/jwt.strategy.spec.ts src/realtime/realtime.gateway.spec.ts src/admin-users/admin-users.service.spec.ts src/maintenance/maintenance-cleanup.spec.ts` et les parcours `bash backend/scripts/test-isolated-e2e-docker.sh auth-lifecycle` et `bash backend/scripts/test-isolated-e2e-docker.sh realtime-redis-adapter` depuis la racine. Le premier E2E requiert une base locale isolée `*_test` ou `*_qa`; le second démarre uniquement Redis dans un réseau Docker interne temporaire.

## Modules administrateur

Les routes suivantes sont protégées par `AdminGuard` et la validation globale
des DTO :

- `GET/POST /admin/lots`, `GET/PATCH/DELETE /admin/lots/:id` : catalogue des
  lots, recherche, stock (`quantite`), fournisseur et sponsor. Les lots ne
  sont modifiables ou supprimables que tant que le tirage est ouvert et qu'ils
  n'ont pas de gagnant.
- `GET /admin/users?search=...`, `GET /admin/users/:id` : liste bornée et
  détail sans mot de passe ni secret. La liste fournit le solde de points et
  les compteurs agrégés `_count.raffleTickets` et `_count.scratchCards`; aucun
  détail des cartes à gratter n'est renvoyé.
- `GET /admin/users/summary` : compte sans PII le nombre total de comptes,
  ceux actifs, désactivés et créés dans les sept dernières périodes de 24 h
  (UTC). La route reste protégée par `AdminGuard`; aucun agrégat n'est calculé
  à partir de la liste des 100 utilisateurs.
- `PATCH /admin/users/:id/status` avec `{ "actif": boolean }` : activation
  ou désactivation. Une désactivation incrémente `sessionVersion` et invalide
  immédiatement les sessions existantes.

Les sessions web portées par cookie sont valables pour le jour de connexion
uniquement. Au changement de journée, l'ancien cookie est refusé et le
dashboard redirige vers `/connexion`; une nouvelle connexion est donc requise
avant l'enregistrement automatique de la visite quotidienne. Le jeton propre à
l'extension reste indépendant de cette règle.

- `GET /admin/users/:id/audit` : événements d'administration associés au
  compte.

Les changements de lots et de statut utilisateur sont enregistrés dans
`ContentAuditEvent`. Le champ `users.actif` est ajouté par la migration
`20261003000000_user_active_status`.

## Profil Viewer et changement d’adresse e-mail

`GET /me` expose le profil du compte connecté, son éventuelle `pendingEmail`
et `timeZone` (fuseau IANA mémorisé au premier check-in, `null` avant). Il
expose aussi `dernierCheckinAt`, distinct de `derniereVisiteAt`: la première
date désigne le dernier check-in récompensé, la seconde sert à suivre
l’activité du compte et à la rétention. Le login et les sessions de visionnage
peuvent actualiser l’activité sans consommer le check-in du jour. Le premier
check-in quotidien attribue une carte Classic même si le compte vient de se
connecter, puis le service refuse les répétitions du jour et calcule les bonus
de série depuis la dernière date de check-in.

La migration du champ `dernierCheckinAt` reprend uniquement la date la plus
récente des anciennes transactions explicitement typées
`VISITE_QUOTIDIENNE`. Les comptes sans cette preuve commencent avec une date de
check-in nulle et reçoivent une carte au prochain check-in. Les dates
`derniereVisiteAt` historiques ne sont pas copiées, car elles mélangent login,
visionnage et récompense. En l’absence d’une transaction quotidienne probante,
la série redémarre à un jour pour ne pas inventer un palier ou un bonus.

Cette adresse reste en attente jusqu’à la confirmation du lien envoyé; le
champ ne peut concerner que l’utilisateur authentifié. `GET /me/account-summary`
retourne les statistiques cumulées de durée validée, sessions validées
(durée strictement positive), meilleure série, tickets de tirage, cartes
attribuées/grattées, achats et filleuls. Chaque agrégat est filtré par l’ID de
session, et aucune transaction de points ni donnée d’un autre compte n’est
incluse.

Le changement d’adresse utilise `POST /auth/email-change/request` avec
`{ newEmail, currentPassword }`. La demande est limitée à trois par heure,
réauthentifiée par le mot de passe courant et confirmée par un jeton aléatoire
dont seul le hash est persisté pendant 24 heures. L’adresse actuelle ne change
qu’après `POST /auth/email-change/confirm` avec `{ token }`; un jeton consommé,
invalide ou expiré est refusé. `POST /auth/email-change/resend` renouvelle le
lien de la demande existante et `DELETE /auth/email-change/cancel` l’annule.
Les routes authentifiées de renvoi et d’annulation sont limitées en fréquence.
Une collision d’adresse retourne `409`. Une migration vérifie d’abord, sans
afficher d’adresse, si des lignes historiques sont égales après `lower(email)`;
si oui, elle échoue avec une erreur générique avant de modifier les index. Si
aucun doublon n’existe, elle ajoute un index PostgreSQL unique fonctionnel sur
`lower(email)` en conservant l’index exact géré par Prisma. Cet index empêche
également une inscription et une confirmation concurrentes de créer deux
comptes dont les adresses ne diffèrent que par la casse. Le lien de confirmation est envoyé à la
nouvelle adresse et une alerte best-effort à l’adresse actuelle. Le lien cible
la page frontend `/confirmer-changement-email`.

## Contrat cockpit admin V3

`GET /admin/dashboard/summary` est protégé par `AdminGuard`. Il fournit des
compteurs bornés pour les utilisateurs, tirages ouverts, contenus publiés,
annonces publiées et signalements ouverts, ainsi que les huit
dernières activités d'audit. Les agrégats sont exécutés en parallèle et les
sélections excluent les mots de passe, jetons et autres credentials.
Les lignes de tirages ouverts exposent aussi leur description contractuelle et
les annonces publiées leur texte, afin que le cockpit puisse conserver la
densité informative de la référence sans ajouter de contenu fictif.

## Contrat cockpit viewer V3

`GET /public/stats` retourne le nombre persistant d'utilisateurs inscrits.
La Gateway diffuse la même valeur via `users:count` sur la room publique
après chaque inscription et à la connexion d'un client. Le compteur ne
repose pas sur une fixture ou une valeur de démonstration.

`GET /me/dashboard/summary` est protégé par `JwtAuthGuard`. Tout compte connecté,
y compris un administrateur qui consulte aussi son espace personnel, peut lire
son propre résumé; l'identifiant provient exclusivement de la session et la
route ne donne accès à aucune donnée d'un autre compte. Elle renvoie un
agrégat limité à l'utilisateur authentifié : profil minimal, secondes de
visionnage validées, nombre de sessions, tickets de tirage, cartes à gratter
disponibles et toutes les activités des 168 dernières heures, sans plafond fixe
d'éléments. La fenêtre inclut sa frontière exacte, puis les éléments en sortent
après 168 heures. Des index composés par utilisateur et date soutiennent ces
lectures. Le temps de visionnage est agrégé depuis `WatchSession` côté API et
ne peut pas être fourni par le navigateur. Le tableau `transactionsRecentes`
inclut aussi les sessions validées récentes qui n'ont généré aucun point
(`WATCH_TIME`, montant `0` dans
ce résumé uniquement). Chaque session récente produit une seule activité avec
un ID stable `watch-session:<id>`, triée selon son dernier heartbeat. Son
montant est la somme de tous les crédits `WATCH_TIME` liés à cette session,
quel que soit l'âge des transactions `WATCH_TIME` liées. Les autres
types restent affichés transaction par transaction. Les transactions
`WATCH_TIME` historiques sans `watchSessionId` restent aussi des lignes
individuelles. Une session sans crédit lié affiche zéro uniquement dans ce
résumé; aucune ligne de ledger à zéro n'est créée et `soldePoints` ne change pas.

### Cartes à gratter en deux phases

Les cartes Classic et Premium, leurs gains, achats/tickets, participations et
tirages ne dépendent plus de `SKKUP_LEGAL_RAFFLE_APPROVED`; la variable est
retirée de Compose et le worker planifié exécute les tirages selon leurs
conditions métier. Cette décision technique ne constitue pas une validation
juridique. Chaque check-in donne une carte Classic; les jours 3 et 7 ajoutent
respectivement une et deux cartes Classic, et le jour 14 ajoute deux cartes
Classic et une Premium. Le bonus mensuel remplace l'ancien palier autonome du
30e jour : au dernier jour civil du mois, il donne deux cartes Classic et deux
Premium supplémentaires si le streak couvre sans interruption tous les jours
de ce mois. Le total du dernier jour est donc trois cartes Classic et deux
Premium, carte quotidienne incluse. Cela couvre les fins de mois de 28, 29, 30
ou 31 jours. Au premier check-in, le
backend mémorise le fuseau IANA envoyé par le navigateur du compte. Les
check-ins suivants utilisent ce fuseau mémorisé même si un autre appareil
transmet une zone différente. Si la valeur est absente ou invalide, le compte
reçoit `Europe/Paris`. La comparaison du jour précédent et la fin du mois
utilisent les dates civiles de cette zone, sans supposer que deux minuits sont
séparés de 24 heures; les changements d'heure sont donc pris en compte.

Les cartes de streak premium sont enregistrées comme cartes à gratter premium,
sans gain `TICKET` préassigné. Leur résultat est déterminé par les probabilités
du tableau premium au grattage. Elles ne créent pas de `RaffleTicket` lors de
l'attribution; un ticket de concours n'existe que si le résultat du grattage
l'accorde. Les `ScratchCard` et `RaffleTicket` restent des modèles et des
récompenses distincts. Les tests vérifient que l'ancienne variable
`SKKUP_LEGAL_RAFFLE_APPROVED` ne change pas la disponibilité quand elle est
absente, `false` ou `true`.

`POST /me/scratch-cards/:id/prepare` réserve de façon idempotente le résultat
aléatoire d'une carte sans créditer les points ni créer de ticket. Le résultat
est transmis uniquement à l'appel de préparation; les lectures ordinaires de
`GET /me/scratch-cards` masquent les champs réservés tant que la carte n'est
pas validée. Une nouvelle préparation retourne le même résultat et ne permet
pas de relancer le tirage. Un gain `TICKET` sur une carte Classic (`streakPalier`
inférieur à 14) est exposé comme `scratch_card`; sur une carte Premium, il
reste un `ticket` de tirage. Une carte Classic gagnée crée, dans la transaction
du grattage, une nouvelle carte non préparée au même palier Classic. La réponse
retourne `carteAGratterCree: true` pour ce gain. Un gain Premium `TICKET` crée
un `RaffleTicket` relié à sa carte source; si aucun tirage n'est ouvert, ce
ticket reste en attente avec `raffleId` nul. La répartition Classic suit
`docs/01-features.md`: 30 % sans gain, 15 % à +5 points, 10 % à +10 points,
5 % à +15 points et 40 % pour une nouvelle carte Classic. Premium suit 90 %
+30, 5 % +40, 4 % +50 et 1 % accès concours.

`POST /me/scratch-cards/:id/scratch` valide atomiquement la carte préparée,
crédite le gain, crée une carte Classic supplémentaire ou conserve le ticket
de tirage Premium, puis marque la carte comme utilisée. Les clients
qui appellent directement l'ancienne route sans préparation gardent le même
comportement en une requête. Le seuil visuel de 90 % est appliqué par
l'interface; les gains et leur attribution restent calculés et validés par
l'API. Si aucun tirage n'est ouvert, le grattage est tout de même validé et
l'entrée reste visible dans l'inventaire des tickets comme « en attente d'un
tirage ouvert ». Le viewer peut l'affecter explicitement avec
`POST /me/raffle-tickets/:ticketId/assign` et `{ raffleId }`; l'affectation
ajoute une entrée au tirage, même si le compte y est déjà inscrit. La route est
idempotente pour la même destination et refuse un ticket d'un autre compte,
déjà affecté ailleurs, ou un tirage fermé. Le gain ne se transforme pas en
points. Une carte Classic
gagnée est créée dans la même transaction que la validation de sa carte source;
une nouvelle tentative sur la carte déjà utilisée ne peut donc pas créer une
seconde carte bonus.

Les sessions invalidées par le détecteur déjà configuré des cinq intervalles
heartbeat identiques consécutifs créent dans la même transaction un signalement
`HEARTBEAT_INTERVAL_IDENTIQUE` ouvert. Son détail ne contient que le compte
d'intervalles et la durée mesurée. La contrainte unique `(watchSessionId, type)`
et l'insertion `skipDuplicates` protègent contre les doublons concurrents. Le
signalement apparaît dans le compteur `openFraudFlags` et dans
`GET /admin/fraud/flags`; son statut reste ouvert jusqu'à décision de
l'administrateur via le service existant, qui conserve l'audit trail.
Le changement de statut et l'événement `FRAUD_FLAG_STATUS_UPDATED` sont validés
dans une transaction commune; une erreur d'audit annule la résolution.

## Fixture locale de recette DASH-V3

La commande `npm run qa:seed-dashboard-v3` prépare un tirage, un lot, une annonce,
onze signalements distincts, deux chaînes, trois cartes à gratter et deux contenus
éditoriaux explicitement préfixés `qa_dashv3_` pour la comparaison navigateur des
fiches admin. Les signalements utilisent des identifiants, types et dates
fixes : la fixture est idempotente et rend la pagination de modération
reproductible.
Elle est refusée par défaut, exige `DASHV3_QA_FIXTURE=1` et
`DASHV3_QA_ENVIRONMENT=qa|staging`, vérifie le compte admin QA
et refuse toujours `NODE_ENV=production`. Elle ne doit jamais être exécutée sur
une base de production et n'effectue aucune insertion SQL directe : elle passe
uniquement par Prisma. Pour `qa-dashv3-home`, elle réinitialise aussi
l'historique `ContentVersion` de la fixture et recrée la version 1 publiée,
afin que la restauration officielle par version reste testable après plusieurs
exécutions du seed.

### Fixtures locales des blocs Admin et Viewer

`local:seed-dashboard-blocks` ajoute cinquante entrées synthétiques déterministes
par collection utile aux blocs du cockpit Admin et du dashboard Viewer : comptes
Viewer désactivés avec adresses `.invalid`, tirages ouverts et clôturés, lots,
tickets, annonces, signalements, streams, contenus, sessions, transactions,
cartes à gratter, articles de boutique (`PROMO_CODE` et `GIFT_CARD` seulement),
codes numériques et événements d’audit.
Les libellés sont variés et en français pour éprouver les listes chargées. Les
cartes déjà grattées restent hors inventaire, conformément au filtre Viewer.
Les tirages comprennent des états et contenus réalistes : tirages ouverts,
planifiés et clôturés, lots avec stocks disponibles/faibles/nuls, tickets récents/anciens, annonces
publiées/archivées, signalements ouverts/examinés, streams actifs/inactifs,
contenus publiés/brouillons, activité Viewer récente/ancienne, sessions de
visionnage, cartes à gratter utilisées/disponibles, ainsi qu’un catalogue
boutique avec cinquante codes fictifs chiffrés lorsque
`SHOP_CODE_ENCRYPTION_KEY_V1` est configurée. Le
tirage planifié conserve le statut `OUVERT`, mais sa date d’ouverture est dans
le futur: l’interface le compte comme planifié sans introduire un statut absent
du modèle Prisma. Sans
cette clé, les articles restent visibles mais leur stock numérique reste
à zéro; aucun code n’est créé. Le catalogue ne contient pas d’article de ticket
de tirage: les tickets achetés s’utilisent sur le tirage choisi par le Viewer.
Les tickets Viewer sont des entités `RaffleTicket` distinctes. Les lignes utilisent le préfixe
`dashblocks_local_` (les contenus `dashblocks-local-`) et sont réécrites par
`upsert`; les comptes Viewer synthétiques sont désactivés, associés à des
adresses sous le domaine réservé `.invalid`, et ne peuvent pas servir à une
connexion réelle. Les comptes ADMIN et Viewer de recette doivent déjà exister
dans la base locale. Pour afficher les
données Viewer directement sur le compte de recette ADMIN, indiquez la même
adresse existante dans les deux variables d’e-mail. Les données de tickets,
cartes à gratter, activité et sessions seront alors associées à ce compte.

Après compilation, depuis l'hôte local, activez le garde, donnez les deux comptes
de recette, confirmez le nom exact de la base et lancez :

```bash
npm run build
DASHBOARD_BLOCKS_SEED=1 NODE_ENV=development \
DASHBOARD_BLOCKS_LOCAL_DB_CONFIRM=skuup \
  DASHBOARD_BLOCKS_ADMIN_EMAIL=admin-local@example.test \
  DASHBOARD_BLOCKS_VIEWER_EMAIL=viewer-local@example.test \
  npm run local:seed-dashboard-blocks
```

Le nom `skuup` correspond à la base du Compose local; comme pour les autres
noms autorisés, il exige loopback et confirmation explicite. Pour cibler une
base distincte réellement nommée `skkup`, remplacez la confirmation par
`DASHBOARD_BLOCKS_LOCAL_DB_CONFIRM=skkup`.
Le script refuse la production, tout `NODE_ENV` autre que `development` ou
`test`, toute URL PostgreSQL hors loopback, tout nom de base absent de la liste
locale et toute confirmation qui ne correspond pas exactement au nom ciblé.
Il refuse aussi les fragments et paramètres de query qui peuvent modifier la
cible (`host`, `hostaddr`, `port`, `service`, socket, etc.); seul
`schema=public` est accepté puis retiré du DSN canonique transmis à Prisma. Le
userinfo et le port sont validés. Le script ne charge aucun `.env` et ne se
connecte qu'après ces contrôles. Le nom de base `skkup` est accepté uniquement si une
base homonyme est réellement ciblée. Les créations
et mises à jour sont transactionnelles et aucune suppression n'est effectuée.
La date de référence est aujourd'hui en UTC; fixer
`DASHBOARD_BLOCKS_SEED_DATE=AAAA-MM-JJ` pour rejouer la même fenêtre temporelle.
Les codes de démonstration sont fictifs, sans valeur et stockés chiffrés avec
`SHOP_CODE_ENCRYPTION_KEY_V1`, comme les codes réels. En l’absence de cette
variable, le seed poursuit avec un stock numérique nul plutôt que de créer des
codes impossibles à déchiffrer. Une valeur présente mais invalide fait échouer
le seed.
Tous les timestamps visibles du plan, dont `Stream.createdAt` et
`ManagedContent.createdAt/updatedAt`, sont relatifs à cette ancre. Les compteurs
globaux du dashboard restent tributaires des autres données présentes dans la
base et ne constituent pas des valeurs d'assertion.

Les tests unitaires du garde et du plan de données pur ne contactent aucune
base :
`npm test -- --runInBand scripts/seed-dashboard-blocks-local.fixture.spec.ts scripts/seed-dashboard-blocks-local.guard.spec.ts`.
La suite E2E backend `test/me-dashboard-viewer.e2e-spec.ts` et les scénarios
Playwright `e2e/dashboard-viewer-main-live.spec.ts` et
`e2e/dashboard-responsive-live.spec.ts` sont des hooks QA disponibles après
préparation locale/authentification. Ils ne sont pas lancés par ce seed et
n'attestent rien tant qu'ils n'ont pas été exécutés sur la cible concernée.

### Données locales de densité

Les `ContentAuditEvent` sont conservés 365 jours à compter de `createdAt`.
Le worker les compte en aperçu par défaut, puis les supprime par lots de 500
quand `MAINTENANCE_CLEANUP_DRY_RUN=false`. Un `legalHoldUntil` futur exclut
l’événement de la purge; un hold nul ou échu permet sa suppression. La migration
`20261223200000_content_audit_retention` ajoute le champ et l’index de sélection.
Les versions remplacées de `ManagedContent` sont marquées `supersededAt` lors
d’une modification. Elles sont purgées après 365 jours par lots, sous réserve
de `legalHoldUntil`. La version courante est exclue; un contenu publié protège
également sa version courante. L’archivage du contenu ne déclenche pas encore
de minuterie dédiée : le modèle ne porte pas de date d’archivage fiable. Le
worker relit la version courante des parents avant suppression et conserve
toute version dont le numéro correspond encore au parent.

Les journaux `RaffleDrawAudit` restent conservés pour vérifier les tirages.
Après 365 jours, la maintenance retire le lien vers l'administrateur, mais
conserve le tirage, la date d'exécution, `resultHash` et `seedCommitment`.
Cette réduction est bornée à 500 audits par exécution et idempotente.

Les annonces sont conservées pendant leur cycle actif, puis jusqu'à 365 jours
après leur archivage. La restauration remet à zéro `archivedAt` afin de
redémarrer le délai au prochain archivage. Après échéance, le worker supprime
uniquement les enregistrements toujours `ARCHIVED`, par lots de 500; les
événements d'audit suivent leur propre rétention de 365 jours. La migration
reprend la date du dernier événement `ANNOUNCEMENT_ARCHIVED` pour les archives
historiques. Les anciennes archives sans événement vérifiable gardent
`archivedAt` à `null` et ne sont pas purgées tant qu'une date fiable n'est pas
établie.

La purge automatique conserve les sponsors tant qu'ils sont actifs ou liés à
un lot. Une désactivation réelle enregistre `deactivatedAt`; après 365 jours,
le worker peut supprimer par lots les sponsors encore inactifs sans lot associé.
L'administration peut supprimer un partenaire manuellement; les lots sont alors
conservés et dissociés via `onDelete: SetNull`. Les
dates historiques sont reprises depuis le dernier événement `SPONSOR_UPDATED`
dont les changements attestent `actif: false`; les sponsors sans cette preuve
restent conservés.

Les commandes suivantes ajoutent 50 comptes de démonstration et un volume
d'activités, de sessions, de cartes et de tickets pour tester les tableaux
chargés dans Docker :

```bash
LOCAL_DEMO_DATA=1 NODE_ENV=development npm run build
LOCAL_DEMO_DATA=1 npm run local:seed-demo
```

Les comptes utilisent des adresses `@local.skkup.fr` et ne remplacent jamais
les comptes existants. Le seed est idempotent, refusé en production et exige
un compte administrateur dans la base locale.
