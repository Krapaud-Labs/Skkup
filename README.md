# Skkup

Plateforme communautaire qui récompense les viewers de streams Twitch et Kick
pour leur visite quotidienne et leur temps de visionnage; la collecte YouTube
reste suspendue.
Les points gagnés servent de tickets de participation à des tirages au sort
réguliers, avec de vrais lots à la clé.

## Sommaire

- [Présentation](#présentation)
- [État du projet](#état-du-projet)
- [Structure du dépôt](#structure-du-dépôt)
- [Assets](#assets)
- [DASH-V3](#dash-v3)
- [Démarrage rapide](#démarrage-rapide)
- [Documentation](#documentation)

## Présentation

La documentation complète du projet (vision, spécifications
fonctionnelles, architecture, modèle de données, sécurité, design system,
CI/CD, Docker, Gitflow et conformité légale) est référencée dans
[l’index documentaire](docs/README.md).

Les versions des textes juridiques remis par le propriétaire, leurs empreintes
et leur intégration dans les parcours public et d’inscription sont consignées
dans [docs/12-reglement-jeu-projet.md](docs/12-reglement-jeu-projet.md). Le site
affiche en HTML le texte intégral extrait de ces sources; les fichiers PDF ne
sont pas publiés par le produit. Cette intégration ne constitue pas une
validation juridique.

La cartographie ACT-03 des catégories de données, champs implémentés et
mécanismes de cycle de vie est documentée dans
[docs/03-data-model.md](docs/03-data-model.md); les validations de conservation
et de conformité y restent explicitement ouvertes. L’inventaire ACT-09 des
médias, ressources locales et preuves de provenance est suivi dans
[docs/design/media-inventory.md](docs/design/media-inventory.md); les éléments
non établis y restent signalés comme tels.

La CI de livraison s'exécute via GitHub Actions sur `ubuntu-latest`. Aucun
runner VPS n'est requis pour les Pull Requests.

Un contrôle GitHub Actions planifié vérifie également la disponibilité de
l'API et du frontend publics chaque heure. Un échec produit un run GitHub en
échec et le signal d'alerte standard des notifications du dépôt.

## État du projet

Le socle backend, frontend, extension et infrastructure est opérationnel.
Les fonctionnalités encore en évolution sont signalées dans les sections
ci-dessous et dans la documentation détaillée.

### Structure du dépôt

```text
docs/           Documentation du projet (voir docs/README.md)
backend/        API NestJS + Prisma (PostgreSQL)
frontend/       Application Next.js + Tailwind (design system en place)
extension/      Extension navigateur WebExtension MV3 (Chrome en V1.0)
frontend/assets/          Sources centralisées des images, icônes et logos
infra/          Fichiers d'infrastructure complémentaires
docker-compose.yml           Topologie Docker de base (voir docs/08-docker-infra.md)
docker-compose.override.yml  Dev local (ports directs, chargé automatiquement)
docker-compose.prod.yml      Production (TLS Traefik/Let's Encrypt, routage par domaine)
docker-compose.dokploy.yml   Déploiement Dokploy (frontend et API via domaines TLS séparés)
CONTRIBUTING.md              Gitflow, conventions de commits et de code
```

La trajectoire de refactor interne, ses lots candidats et leurs critères de
préservation sont décrits dans [l’architecture technique](docs/02-architecture.md).
Elle conserve la stack et les comportements actuels; les changements de code
structurels restent soumis au gate de conception du dépôt.

### Assets

Les médias source du site et de l'extension sont centralisés sous [`frontend/assets/`](frontend/assets/README.md), classés par marque, usage, dashboard, plateformes, marketing et extension. Next.js sert les images directement depuis cette source, sans dossier `public/`. Les icônes et le logo de l'extension sont copiés dans `extension/dist/` au build. Les captures et références visuelles restent dans `docs/` auprès de leurs preuves.

### Backend et API

Le backend NestJS et Prisma utilise PostgreSQL et fournit notamment :

- l'authentification par e-mail et mot de passe avec cookie de session
  `httpOnly` et protection anti-CSRF ;
- les sessions de visionnage et la validation anti-fraude des heartbeats ;
- la visite quotidienne et le calcul du streak ;
- les cartes à gratter, les tickets et le moteur de tirage au sort ;
- les mises à jour temps réel Socket.io pour les données du dashboard ;
- l'appariement et la révocation des appareils de l'extension ;
- les rôles et les endpoints d'administration.

Le catalogue public `GET /streams` et ses affichages catalogue dans les
dashboards sont retirés. L'extension, l'appariement, les sessions de visionnage
et le crédit `WATCH_TIME` restent actifs selon les règles par plateforme. Le
schéma, les sessions, les soldes et les transactions existants ne sont pas
modifiés. Cette livraison ne touche pas la base de production ni le paquet ou
la fiche Chrome Web Store.

Le cycle d'annonces `DRAFT`, `PUBLISHED` et `ARCHIVED` est livré dans `dev` :
la création en brouillon, la publication explicite, l'archivage/restauration
auditée, la migration des annonces historiques et la visibilité viewer sont
implémentés. Le contrat et les limites de diffusion sont décrits dans
[la conception du cycle de vie](docs/design/announcement-lifecycle-2026-10-22.md).

### Application frontend

Le frontend Next.js et Tailwind fournit :

- les pages publiques, la connexion et l'inscription ;
- la page d'association de l'extension ;
- le dashboard viewer avec points, historique, streak, cartes à gratter et
  tickets de tirage ;
- l'historique de visionnage et de crédits déjà acquis ;
- les mises à jour WebSocket et le repli REST au chargement.

### Extension de visionnage

L'extension WebExtension Manifest V3 pour Chrome assure :

- la détection de lecture sur Twitch, YouTube et Kick ; la collecte de points YouTube est temporairement suspendue sur tout le site, tandis que Twitch et Kick restent créditables côté serveur ; Facebook reste hors du périmètre de visionnage ;
- l'association du compte par code à usage unique ;
- l'ouverture, les heartbeats et la clôture des sessions de visionnage ;
- le crédit des points après validation côté serveur, sans crédit ni progression croisée pour les sessions YouTube.

Voir [extension/README.md](extension/README.md) pour les permissions et
l'installation.

### Infrastructure et CI

- reverse proxy Traefik avec TLS automatique pour la production ;
- déploiement Docker compatible avec Dokploy ;
- pour le Compose Dokploy de production, `FRONTEND_PUBLIC_URL` prend par défaut `https://skkup.fr` pour construire les liens d’e-mail. Une valeur fournie dans l’environnement Dokploy reste prioritaire, par exemple pour un environnement avec un autre domaine ;
- CI de livraison exécutée par GitHub Actions sur `ubuntu-latest` ;
- sur les push vers `dev` ou `chore/**`, les Pull Requests ciblant `dev` ou `main`, et les lancements manuels, le check obligatoire `Frontend responsive and accessibility smoke tests` ouvre Google Chrome stable en mode visible sous Xvfb. Il fixe l'écran virtuel à `1600x1200x24`, la fenêtre Chrome à `1440x1000` et active la barre de favoris via la politique Chrome `BookmarkBarEnabled`. Le smoke dédié journalise et vérifie les dimensions de fenêtre et du viewport web réellement disponible ; son rapport est conservé comme artefact `chrome-responsive` pendant 7 jours ;
- la suite Playwright frontend complète reste exécutée sans retrait de cas dans quatre shards parallèles, avec un worker par shard et un timeout de 20 minutes. Les rapports de chaque shard sont conservés dans un artefact `playwright-e2e-shard-N` pendant 7 jours. Le check Chrome visible et la suite complète restent des jobs distincts ;
- les specs Playwright de destinations vitrine et d'inscription naviguent jusqu’à `domcontentloaded`, puis attendent le contenu utile avec des assertions Playwright. L’inscription attend aussi `load` avant les interactions React. Ces scénarios ne dépendent pas de l’inactivité globale du réseau ;
- contrôle planifié de disponibilité de l'API et du frontend publics.

La version de référence des métadonnées de maintenance du dépôt est vérifiée
chaque semaine. Une vérification peut aussi être déclenchée manuellement depuis
GitHub Actions, sur la branche `dev`. Lorsqu'une nouvelle version est détectée,
une Pull Request vers `dev` propose uniquement la mise à jour de cette
métadonnée ; aucune dépendance applicative ni fonctionnalité du produit n'est
modifiée. Ces contrôles nécessitent l'accès aux GitHub Actions du dépôt et aux
permissions du dépôt permettant de proposer une Pull Request. Ils ne mettent
pas à jour automatiquement le code applicatif et ne garantissent pas
l'intégration de la Pull Request.

Seuls les numéros de version au format `MAJOR.MINOR.PATCH` sont acceptés. Les
versions distante et locale sont validées avant l’écriture des outputs GitHub;
la version distante passe ensuite au script par variable d’environnement et
n’est jamais interpolée dans sa source shell. Le workflow épingle l’action de
création de Pull Request sur son commit officiel vérifié. Les autres actions
utilisées par les workflows sont également référencées par SHA immuable; les
commentaires indiquent la version publiée correspondante.

### Contributions

Les contributions suivent les conventions du dépôt et sont vérifiées avant
leur intégration. Ces pratiques concernent le développement et ne modifient
pas le fonctionnement de l'application Skkup.

Suivi détaillé des fonctionnalités restantes dans
[docs/01-features.md](docs/01-features.md).

## DASH-V3

### Refonte dashboards premium 2.0

La refonte DASH-V3 des dashboards viewer et admin est cadrée sur une branche
dédiée. Elle supprime le header global historique, sépare les navigations par
contexte et définit une hiérarchie premium fondée sur la lisibilité, la densité
maîtrisée et le feedback explicite. Les documents de conception sont
[dashboard-redesign-2.0.md](docs/design/dashboard-redesign-2.0.md) et
[dashboard-wireframes-2.0.md](docs/design/dashboard-wireframes-2.0.md), complétés
par la [maquette HTML autonome](docs/design/dashboard-prototype-2.0.html).

La reprise corrective DASH-V3 applique une direction plus sobre aux shells viewer
et admin : surfaces bleu ardoise, contraste renforcé, accent violet réservé aux
actions et navigation admin unique. La validation historique incluait une
inspection manuelle des deux écrans déployés et le nettoyage des données de
démonstration visibles; elle ne décrit pas à elle seule l’état courant. Les
anciens documents UX-003 sont archivés et remplacés : [audit](docs/archive/design/ux-003-audit.md),
[architecture cible](docs/archive/design/ux-003-target-architecture.md) et
[prototype](docs/archive/design/ux-003-prototype.html). La matrice de gel
documentée dans [dashboard-v3-design-freeze.md](docs/design/dashboard-v3-design-freeze.md)
décrit les critères de recette; l’avancement actuel est suivi dans
[les fonctionnalités](docs/01-features.md).

La phase DASH-V3 suit désormais une séquence de gel du design avant la recette
fonctionnelle. La matrice écran par écran, les routes, les contrats attendus,
les états UI et les critères de gel sont regroupés dans
[dashboard-v3-design-freeze.md](docs/design/dashboard-v3-design-freeze.md).
La carte reste en développement tant que la relecture visuelle, la validation
mobile et la recette fonctionnelle complète ne sont pas prouvées.

Framer Motion fait partie de la stack frontend DASH-V3 (`frontend/package.json`).
Il doit être utilisé pour les transitions, les feedbacks et les micro-interactions
qui rendent les maquettes premium perceptibles, avec une variante respectueuse de
`prefers-reduced-motion`. Il ne sert pas à fabriquer des données, contourner les
contrats API ou remplacer un état fonctionnel. Toute nouvelle surface dashboard
doit donc être conçue avec ce langage de mouvement et documentée dans la
[direction visuelle](docs/design/visual-direction.md).

Les dashboards ne présentent plus le catalogue public des chaînes. La collecte
de visionnage par l'extension, les crédits de points admissibles et leur
historique restent disponibles ; l'absence du catalogue ne purge ni les
sessions ni les transactions existantes.

La page des tirages dérive également un temps restant à partir de la seule
date contractuelle `dateTirage` pour les tirages ouverts. Elle ne prétend pas
fournir de compte à rebours serveur ni d’information absente de l’API. Cette
information est annoncée dans une région `status` polie et atomique, actualisée
au maximum une fois par minute pour éviter de spammer les lecteurs d’écran.

## Démarrage rapide

### Docker, tous les services

```bash
cp .env.example .env   # ajuster les valeurs
docker compose up -d --build
```

Ouvrir ensuite `http://localhost:3000/inscription` pour créer un compte. En
local, le frontend appelle l'API sur `http://localhost:3001` sans certificat
TLS. La base persiste dans le volume Docker du projet Compose; pour isoler un
nouvel environnement sans toucher à une base existante, utiliser un nom de
projet distinct, par exemple `docker compose -p skkup-local-test up -d --build`.

### Backend

```bash
cd backend
cp .env.example .env   # ou ajuster .env existant
npm install
npx prisma generate
npm run start:dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Extension navigateur

```bash
cd extension
npm install
npm run build          # produit extension/dist, à charger dans chrome://extensions
```

Pour l'installation en mode développeur et le détail des permissions, voir
[extension/README.md](extension/README.md).

## Documentation

La documentation complète du projet, incluant la vision, les spécifications,
l'architecture, la sécurité, le design system, la CI/CD, Docker, Gitflow et
la conformité légale, est référencée dans [l’index documentaire](docs/README.md).

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour le gitflow et les conventions
de contribution.

La page récompenses affiche la progression vers le palier de série de la carte
sélectionnée à partir de `streakActuel` et `streakPalier`, sans créer d’état
verrouillé ou de gain absent du contrat API.

Le dashboard extension expose aussi le lien officiel Chrome Web Store dès
l’en-tête. Aucun lien Edge ou Firefox n’est affiché tant qu’aucune URL publiée
correspondante n’est fournie par le produit.

La modération admin affiche le pseudo et l’e-mail déjà renvoyés par le contrat
des signalements dans la file et le détail. Aucun identifiant ou contact n’est
reconstitué côté interface.
Lorsqu’une session atteint le seuil existant de cinq intervalles heartbeat
identiques consécutifs, un signalement ouvert apparaît dans la file Admin; un
administrateur décide ensuite de son statut via l’action auditée.

Sur tablette et mobile, le détail d’un signalement s’ouvre dans un overlay
porté au niveau du shell Admin, centré et borné à la hauteur disponible; le
contenu défile dans le corps de la modale tandis que les actions restent
accessibles. Le focus d’ouverture et de fermeture ne déplace pas la page. Ce
comportement responsive doit être confirmé par les captures QA après rebuild.

Les tableaux Boutique peuvent être parcourus au clavier avec les flèches
gauche/droite lorsque leur zone défilante est focalisée. Le sommaire du
règlement répond aux flèches haut/bas et aux touches Début/Fin; les consignes
visuelles indiquent ces commandes.
