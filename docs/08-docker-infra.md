---
last_updated: 2026-11-07
---

# 08. Infrastructure Docker

## Principe

Docker en priorité, pensé pour un déploiement sur un VPS auto-géré (par exemple
OVH ou Hetzner), sans dépendance à un cloud managé. Les `Dockerfile` de
`backend/` et `frontend/` sont des builds multi-étapes (dépendances, build,
image de production allégée), vérifiés localement (`docker build` et
`docker compose up`).

## Services

| Service           | Rôle                                              | Port exposé                                   |
| ----------------- | ------------------------------------------------- | --------------------------------------------- |
| `proxy` (Traefik) | Reverse proxy, TLS automatique (Let's Encrypt)    | 80, 443                                       |
| `frontend`        | Application Next.js                               | interne, routé par le proxy                   |
| `backend`         | API NestJS + Gateway WebSocket                    | interne, routé par le proxy (WSS via Traefik) |
| `worker`          | Jobs BullMQ (tirages, maintenance, notifications) | aucun (pas de port exposé)                    |
| `migrate`         | Application des migrations Prisma versionnées     | aucun                                         |
| `postgres`        | Base de données                                   | interne uniquement                            |
| `redis`           | Cache et files d'attente                          | interne uniquement                            |

## Environnements

- `docker-compose.yml` : base commune (services, réseaux, volumes), sans
  règles de routage Traefik spécifiques à un domaine.
- `docker-compose.override.yml` : chargé automatiquement par
  `docker compose up` en local. Expose `frontend` (3000), `backend` (3001),
  `postgres` (5432) et `redis` (6379) directement sur des ports locaux, pour
  développer sans dépendre d'un nom de domaine. Le backend local utilise
  `COOKIE_SECURE=false` car il est servi en HTTP sur `127.0.0.1`; la valeur
  de production reste `COOKIE_SECURE=true`. Le proxy TLS local route aussi
  `/socket.io` vers le backend, séparément de `/api`, afin que la poignée de
  main Socket.io et ses upgrades WebSocket ne reçoivent pas le middleware de
  suppression du préfixe REST.
- `docker-compose.prod.yml` : à utiliser explicitement avec
  `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d`.
  Ajoute le TLS automatique (Let's Encrypt, défi HTTP) et les règles de
  routage Traefik par nom de domaine (`FRONTEND_DOMAIN`, `BACKEND_DOMAIN`),
  avec redirection systématique HTTP vers HTTPS.
- `docker-compose.dokploy.yml` : fichier autonome pour un VPS déjà administré
  par Dokploy. Il n'embarque pas le service `proxy`, ne publie aucun port sur
  l'hôte et laisse le Traefik de Dokploy gérer les domaines et le TLS.

## Déploiement avec Dokploy

Créer un projet et un environnement de production, puis un service de type
Docker Compose relié au dépôt GitHub privé. Utiliser la branche `dev` et le
chemin `./docker-compose.dokploy.yml`. Laisser les déploiements isolés
désactivés : Dokploy ajoute son réseau uniquement aux services associés à un
domaine, tandis que le fichier Compose maintient PostgreSQL et Redis sur un
réseau interne distinct.

Renseigner les variables dans l'onglet Environment du service. Dokploy les
écrit dans le fichier `.env` consommé par les services. Utiliser des secrets
réels et uniques, notamment pour `POSTGRES_PASSWORD` et `JWT_SECRET`. Les
valeurs de production minimales sont :

- `DATABASE_URL=postgresql://skuup:<mot-de-passe>@postgres:5432/skuup` ;
- `REDIS_PASSWORD=<mot-de-passe-unique>` ;
- `REDIS_URL=redis://:<mot-de-passe-unique>@redis:6379` ;
- `COOKIE_SECURE=true` ;
- `CORS_ORIGINS=https://<domaine-frontend>` ;
- `NEXT_PUBLIC_API_URL=https://<domaine-api>`.

Le service `backend` reçoit aussi `FRONTEND_PUBLIC_URL`, utilisée pour les
liens de récupération de compte. Le fichier `docker-compose.dokploy.yml`
utilise `https://skkup.fr` par défaut si cette variable manque; une valeur
explicite dans l’environnement Dokploy la remplace, notamment pour un
environnement servi sous un autre domaine.

Dans l'onglet Domains, ajouter séparément :

- le domaine public au service `frontend`, port interne `3000` ;
- le sous-domaine API au service `backend`, port interne `3000`.

Le domaine canonique de la vitrine est `https://skkup.fr`. Le frontend
redirige automatiquement `www.skkup.fr` vers cet hôte en HTTPS et publie
`/robots.txt`, `/sitemap.xml` ainsi qu'une URL canonique par page publique.
Configurer donc les deux entrées DNS côté Dokploy, avec le certificat TLS
actif sur les deux noms, puis conserver `skkup.fr` comme domaine principal
dans les liens partagés.

Les enregistrements DNS A doivent déjà pointer vers l'adresse IPv4 publique du
VPS avant l'activation HTTPS. Vérifier le résultat avec Preview Compose avant
le premier déploiement. Le service `migrate` doit terminer avec succès, puis
les services `backend`, `worker` et `frontend` doivent devenir sains selon les
healthchecks définis. Cette configuration versionnée ne constitue pas une
observation du déploiement Dokploy ou de la production. Ne jamais publier
directement les ports de PostgreSQL ou Redis.

Les fichiers Compose suivis définissent un healthcheck pour chaque service
persistant. Le service ponctuel `migrate` est contrôlé par son code de sortie et
exécute `prisma migrate deploy` après le healthcheck PostgreSQL. Backend et
worker attendent la réussite de la migration et les healthchecks PostgreSQL et
Redis; le frontend attend le healthcheck du backend. Ces dépendances de
démarrage et ces sondes décrivent la configuration, pas une preuve de santé
Dokploy actuelle. Le healthcheck Compose du backend interroge `/`; ce contrôle
ne doit pas être confondu avec `GET /health`, qui retourne un état `ok` statique
et constitue une liveness simple sans vérification de dépendances. Le proxy
Traefik local expose son endpoint `ping` pour le contrôle Docker; le Compose
Dokploy n'embarque pas ce proxy.

Le code du worker planifie `nettoyage-etats-temporaires` toutes les quinze
minutes. Une transaction protégée par un verrou advisory PostgreSQL supprime
les états OAuth et codes d'appariement expirés depuis au moins 24 heures, puis
clôture les sessions de visionnage sans heartbeat depuis dix minutes. Le job
émet les événements structurés `maintenance.cleanup.completed` et
`maintenance.cleanup.failed` dans les logs. Ces événements ne prouvent pas
qu'une collecte centralisée, une règle d'alerte Dokploy, une notification
reçue ou une astreinte est configurée. Les logs ne constituent pas une preuve
d'alerting. Les index de rétention sont versionnés dans Prisma.
En cas de régression, la marche à suivre doit être confirmée par l'opérateur;
la disponibilité actuelle d'un retour à l'image worker précédente n'est pas
établie par cette documentation.

Une base créée avant l'introduction des migrations doit être marquée une seule
fois avec la migration initiale déjà appliquée. Cette opération de baseline est
réservée à l'exploitant après sauvegarde et vérification du schéma. Les nouveaux
environnements appliquent automatiquement toutes les migrations versionnées.

Le routage par domaine a fait l'objet d'une vérification locale historique
avec des domaines factices (en-tête `Host` forcé via `curl`). Cette observation
ne prouve pas l'état de production ni l'émission courante d'un certificat.
L'émission réelle du certificat Let's Encrypt nécessite un nom public et un
serveur accessible depuis Internet.

## Variables d'environnement

Toutes les variables sensibles (chaînes de connexion base de données et
secrets JWT) sont fournies via un fichier `.env` non versionné, avec
un `.env.example` versionné listant les clés attendues sans valeurs réelles.

## Sessions Web et montée en charge du WebSocket

L'adaptateur Redis de Socket.IO est activé par l'API et utilise le service
`redis` existant. Redis doit être disponible au démarrage du backend. Les
opérations sur les rooms, notamment la révocation d'une session ou de tous
les sockets d'un compte, sont propagées entre les processus API. Les messages
privés sont recalculés depuis les sessions encore actives en base et une
vérification locale périodique ferme les sockets dont la révocation n'a pas
pu être relayée pendant une coupure Redis.

Chaque connexion web crée une ligne `auth_sessions` liée à son JWT par un
`sid` opaque. `POST /auth/logout` ne révoque que cette ligne et ses sockets;
les changements de mot de passe et désactivations de compte conservent la
révocation globale par `sessionVersion`. Les lignes révoquées ou expirées sont
purgées après sept jours par le job de maintenance.

Pour plusieurs répliques, le répartiteur HTTP doit maintenir les sessions
Engine.IO pendant le transport polling (sticky sessions), ou les clients
doivent utiliser un transport WebSocket compatible avec l'infrastructure.
L'adaptateur Redis ne remplace pas cette exigence de routage.

## Prochaine étape

Les contrôles locaux ne démontrent pas l'émission effective du certificat
Let's Encrypt ni l'état des domaines/DNS en production; ces points nécessitent
une vérification opérateur autorisée.

## Configuration Dokploy documentée et état à vérifier

Le contrôle de l'état de production Dokploy relève du suivi opérations
[ACT-02](design/design-traceability-and-open-actions-2026-10-18.md#actions-ouvertes-owners-et-preuves).

Le fichier `docker-compose.dokploy.yml` est la seule source de vérité pour le service Compose de production. Ne jamais lancer `docker compose up` sans `-f` dans le checkout Dokploy : `docker-compose.yml` local inclut Traefik et des ports hôte incompatibles avec le Traefik et les services gérés par Dokploy.

La configuration vue dans Dokploy le 2026-12-13 indiquait la branche `dev` et
`Autodeploy / On Push`. Le même jour, juste après la fusion d’une PR dans
`dev`, Dokploy a lancé un build du frontend de production; le frontend actif a
ensuite été remplacé et signalé healthy. Le checkout Dokploy observé après ce
build avait `HEAD` égal au commit de fusion `ca52745b4e7dfac8771cecb800f006e91a5bc39f`.
Cette preuve confirme la révision présente dans le checkout de production; le
journal du webhook et le digest de l’image ne confirment pas indépendamment le
commit compilé. La configuration et la chronologie rendent le push sur `dev`
très probablement responsable. Jusqu’à séparation confirmée, considérer toute
intégration sur `dev` comme susceptible de déclencher un déploiement en
production. Ne pas fusionner de PR vers `dev` dans un work item qui interdit un
déploiement sans avoir d’abord établi ce comportement avec le propriétaire.

Les archives `sysstat` du 4 au 13 décembre montrent plusieurs intervalles
ponctuels à 96–100 % d’occupation CPU, avec files d’exécution élevées et forte
activité de swap; les moyennes journalières restent à 63–66 % idle. Les
compteurs de processus n’étaient pas enregistrés dans ces archives, donc aucun
service précis ne peut être attribué à ces pointes. Les résultats détaillés et
les limites figurent dans le journal qualité.

Contrôle non destructif sur le VPS :

```bash
cd /etc/dokploy/compose/<service>/code
docker compose -f docker-compose.dokploy.yml config
docker compose -f docker-compose.dokploy.yml ps
```

La documentation antérieure décrivait un rollback par sélection d'un commit
dans l'interface Dokploy. Cette procédure est **non vérifiée**, n'est pas
corroborée et est mise en doute par cette observation limitée au staging,
datée du 2026-10-11, qui ne montrait ni sélecteur de commit, ni bouton rollback,
ni restauration de volume
(`docs/quality/evidence/dash-v3-final-captures/dokploy-rollback-ui-20261011.md`).
Cette observation est une preuve historique limitée au staging à cette date;
elle ne décrit pas l'état Dokploy actuel ni celui de la production.
Ne pas considérer le rollback ou la restauration comme une capacité disponible
avant confirmation opérateur et exercice réversible sur la cible autorisée. Ne
pas utiliser `git checkout` puis `docker compose up` manuellement sur le service
actif. La présence d'un healthcheck ou de logs ne remplace pas la preuve d'un
retour effectif au commit courant, d'une restauration des données et d'une
vérification HTTPS. Les observations et gaps sont consignés dans
[`ops-audit-2026-10-18.md`](design/ops-audit-2026-10-18.md) et les contrôles
locaux historiques sont détaillés dans
[`ops-evidence-current.md`](quality/ops-evidence-current.md).
