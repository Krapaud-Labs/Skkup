# Extension navigateur Skkup

Extension WebExtension (Manifest V3) qui détecte le visionnage sur les pages
de direct Twitch, YouTube et Kick, et le remonte au backend sous forme de
heartbeats. La collecte de points est temporairement suspendue sur YouTube
sur tout le site; Twitch et Kick restent concernés par le crédit côté serveur.
Facebook n’est pas une plateforme prise en charge.

## Description de la fiche Chrome Web Store

La description FR/EN du paquet, définie par `extensionDescription` dans
`_locales/*/messages.json`, présente uniquement Twitch et Kick. L’avertissement
de la popup sur la suspension des points YouTube reste séparé et inchangé.

## Version 0.2.3

- Retrait de YouTube des descriptions publiques FR/EN de l’extension.

## Version 0.2.2

- Après expiration de la confirmation de présence, la popup affiche un état de
  pause distinct en français et anglais; la reprise reste disponible.
- Le paquet de publication utilise la version `0.2.2` dans le manifeste.

## Version 0.2.1

- Les points YouTube sont suspendus sur tout Skkup; YouTube reste détecté pour
  le contrôle de présence et n'affiche aucune progression de points.
- La popup vérifie la présence toutes les 30 minutes et met la session en pause
  après 15 secondes sans réponse; la reprise demande une action explicite.
- Le résumé de l'extension et les deux langues reprennent maintenant ces limites.

V1.0 : Chrome uniquement. Le code passe déjà par `webextension-polyfill`
pour que l'ajout de Firefox et Opera en V1.1 ne demande pas de réécriture
(ADR-001, [docs/02-architecture.md](../docs/02-architecture.md)).

## Crédit de points

Les routes `POST /watch-sessions*` acceptent le jeton d'appariement de
l'extension (`Authorization: Bearer vrx_...`), au même titre que la session
web. Les durées YouTube restent détectées pour le contrôle de présence, mais
ne créditent aucun point et ne contribuent pas à la progression d'autres
plateformes. Le backend reste l'autorité de crédit pour les plateformes
actives (voir [docs/04-api-contract.md](../docs/04-api-contract.md), section
Visionnage).

## Ce que l'extension observe, et ce qu'elle ne fait pas

- Elle observe Twitch, YouTube et Kick en HTTPS, uniquement via un
  script de contenu déclaré (`content_scripts.matches`). Aucune
  permission d'hôte n'est demandée sur ces domaines : elle ne peut donc
  ni lire leurs cookies, ni émettre de requêtes en leur nom.
- Elle ne demande ni `tabs`, ni `webNavigation`, ni `history` : elle ne
  voit pas l'historique de navigation, seulement la page dans laquelle
  elle s'exécute.
- La seule permission d'hôte demandée est l'origine de l'API Skkup, la seule
  que l'extension appelle.
- Le script de contenu n'a jamais accès au jeton d'appariement : il ne
  fait qu'observer l'élément vidéo et transmettre un état de lecture au
  service worker.

## Structure

```text
src/manifeste.ts        Manifeste MV3, construit au build (permissions, motifs)
src/commun/             Client HTTP porteur du jeton, endpoints, stockage, types partagés
src/contenu/            Script de contenu : détection de lecture, indices de page
src/arriere-plan/       Service worker : orchestration des sessions de visionnage
src/popup/              Popup d'association et de suivi (thème du design system)
../frontend/public/assets/extension/icons/ Sources des icônes du paquet
scripts/build.mjs       Assemblage du dossier dist/ chargeable dans Chrome
```

## Développement

```bash
npm install
npm run build            # produit dist/, avec SKKUP_API_URL ou http://localhost:3001
npm run lint
npm run typecheck
npm test
```

## Sécurité des dépendances de développement

Le lockfile de l’extension conserve les versions validées de Vite, Vitest,
TypeScript ESLint et de leurs dépendances transitives. Après une mise à jour,
recréer l’environnement avec `npm ci`, vérifier les avis avec `npm audit`,
puis relancer lint, typecheck, tests et build avant toute livraison. Les mises
à jour automatiques restent limitées aux versions compatibles; n’utiliser
`npm audit fix --force` qu’après une revue et des tests de migration explicites.

## Langue de la popup

La popup choisit automatiquement la première langue prise en charge dans
les préférences ordonnées du navigateur. Le français et l’anglais sont
disponibles. Si aucune préférence n’est fournie ou si elles ne sont pas
prises en charge, la popup utilise l’anglais. Le choix n’est pas enregistré
dans le stockage de l’extension et aucun sélecteur manuel n’est affiché.
Pour changer la langue, l’utilisateur modifie les préférences linguistiques
de son navigateur. Les autres langues ne sont pas traduites pour le moment.

## E2E Chrome MV3 isolé dans Docker

Le parcours `e2e/extension-mv3-pairing.mjs` charge le build `dist/` dans
Chromium avec un vrai profil persistant. Il crée un compte synthétique via
l'API isolée, génère le code avec sa session web, effectue l'association dans
la popup MV3, vérifie `chrome.storage.local` après rechargement, puis vérifie
l'accès API du credential et son refus après révocation. Le contrôle après
révocation utilise un client HTTP sans cookie viewer pour isoler la vérification
du credential et éviter toute interférence de session ou de CSRF.
Le lint analyse aussi ce script E2E et connaît l’API `chrome` disponible dans
le contexte d’extension du navigateur.

Ce script refuse de démarrer si `SKKUP_E2E_DOCKER=1` n'est pas défini. Il
requiert les variables `SKKUP_API_URL` (boucle locale du backend Docker),
`SKKUP_EXTENSION_PATH` (build MV3 `dist/`) et `PLAYWRIGHT_MODULE_PATH`
(Playwright fourni par l'image de test); `CHROME_BIN` est facultatif. Il doit
être lancé exclusivement par le runner Compose Docker isolé, qui
fournit ces paramètres, le réseau privé et une base jetable, puis détruit les
conteneurs, le réseau et le volume. Pour autoriser l'origine réelle de la
popup sans élargir CORS, le runner injecte la clé publique
`e2e/manifest-test-public-key.base64` dans le seul `dist/manifest.json` jetable.
Elle fixe l'identifiant de test `deiocobgdepiffcgincdjkdjoepbcggh`; le backend
autorise exactement `chrome-extension://deiocobgdepiffcgincdjkdjoepbcggh`.
L'assertion `SKKUP_EXTENSION_TEST_ID` confirme cette identité au lancement.
Aucun manifeste ni paquet de production ne reçoit cette clé. Cette preuve
concerne Chromium dans le runner Docker avec une extension locale non empaquetée;
elle ne prouve pas une installation Chrome Web Store ni un déploiement en
production. Ne pas lancer cette commande directement sur l'hôte.

```bash
bash extension/scripts/test-e2e-browser-docker.sh
```

Pour préparer un paquet de publication Chrome avec l'API de production :

```bash
SKKUP_API_URL=https://api.skkup.fr npm run build
cd dist && zip -r -X ../Skkup-extension-v0.2.3.zip .
```

Le fichier ZIP contient uniquement les artefacts générés dans `dist/` et ne
doit jamais inclure de secret ni de fichier `.env`.

Pour viser une autre API que le développement local :

```bash
SKKUP_API_URL=https://api.skkup.example.com npm run build
```

L'URL est injectée dans le bundle **et** dans la permission d'hôte du
manifeste : les deux ne peuvent pas diverger.

## Installation en mode développeur (Chrome)

1. `npm run build`.
2. Ouvrir `chrome://extensions`, activer le mode développeur.
3. « Charger l'extension non empaquetée » et choisir le dossier
   `extension/dist`.
4. Se connecter sur le site, ouvrir la page `/extension`, générer un code
   d'association.
5. Cliquer sur l'icône de l'extension et recopier le code.

Après chaque `npm run build`, recharger l'extension depuis
`chrome://extensions` pour prendre en compte le nouveau paquet.

## Captures pour la fiche Chrome Web Store

Les captures promotionnelles sont conservées dans `../frontend/public/assets/extension/store/` :

- `skuup-extension-association.jpg` : association d'un compte par code à durée
  limitée ;
- `skuup-extension-suivi.jpg` : état associé et suivi prêt à détecter un direct,
  avec la progression vers le prochain crédit de points renvoyée par le serveur ;
- `skuup-extension-presence.jpg` : écran réel de confirmation de présence,
  capturé dans Chromium avec l'extension MV3 construite et un état de test isolé ;
- `skkup-promo-small.jpg` : visuel promotionnel de la fiche Chrome Web Store ;
- `skkup-promo-large.jpg` : bannière promotionnelle intégrant une capture du
  vrai DOM de la popup MV3 courante.

La capture de présence mesure 640 × 400 px. Elle est prise par Playwright dans
un runner Docker isolé, sur l'extension MV3 chargée dans Chromium. La bannière
large mesure 1400 × 560 px et intègre une capture du DOM de cette même popup.
Les deux utilisent le pseudo fictif `CompteDemo`, un état
`storage.session.suivi` synthétique et une page Twitch de démonstration sans
logo; la progression est masquée pendant la confirmation. La popup choisit
automatiquement le français ou l'anglais selon les langues préférées du
navigateur, sans sélecteur; l'anglais est utilisé si aucune langue prise en
charge n'est préférée. Ces images n'affichent aucun logo de plateforme, code
d'association actif ni compte réel.

## Préparer une version Chrome Web Store

La version de l'extension suit le champ `version` de `package.json` et est
injectée dans le manifeste généré. Avant un téléversement, elle doit être
strictement supérieure à la dernière version publiée dans le Chrome Web Store.
Le paquet de production utilise l'API `https://api.skkup.fr` et contient
uniquement le dossier `dist/` généré :

```bash
SKKUP_API_URL=https://api.skkup.fr npm run build
cd dist && zip -r -X ../Skkup-extension-v0.2.3.zip .
```

Relire le manifeste et le contenu du ZIP avant de le téléverser. Ne jamais y
inclure `.env`, des jetons, ou la clé publique de test E2E.

Le logo de la popup et les icônes du manifeste sont également centralisés dans
`../frontend/public/assets/extension/`. `npm run build` les copie dans `dist/`; les fichiers générés dans
`dist/` ne sont pas les sources à modifier. Voir [`../frontend/assets/README.md`](../frontend/assets/README.md).

## Fonctionnement

1. Le script de contenu repère l'élément vidéo de la page et suit ses
   événements de lecture. Le temps ne compte que si l'onglet est visible
   et au premier plan.
2. Il pousse son état au service worker toutes les 10 à 16 secondes
   pendant la lecture. Le service worker MV3 étant arrêté dès qu'il est
   inactif, ce sont ces messages qui le réveillent. L'intervalle est tiré
   au sort à chaque signal, et pas seulement le délai de heartbeat : sans
   cela, tous les heartbeats retomberaient sur la grille des signaux et
   le serveur mesurerait un intervalle constant.
3. Le service worker ouvre une session de visionnage au premier signal
   de lecture, envoie un heartbeat une fois écoulé un délai de 40 à
   50 secondes (délai volontairement irrégulier, le serveur invalidant
   les cadences rigoureusement identiques), et clôt la session au changement de
   chaîne, à la fermeture de la page ou après 90 secondes de silence.
4. Après 30 minutes de suivi actif, l'extension demande une confirmation
   de présence. La popup affiche un bouton « Je suis là » et la confirmation
   doit arriver dans les 15 secondes. Aucun heartbeat n'est envoyé pendant
   cette fenêtre. À l'échéance, le worker ferme la session côté serveur;
   la popup affiche un titre et un badge distincts (« Suivi en pause »,
   « Défi expiré » en français) au lieu de conserver le compte à rebours du
   défi. Le bouton « Reprendre la progression » reste disponible et ouvre une
   nouvelle session explicitement. L'anglais affiche « Tracking paused » et
   « Check expired ». Les heartbeats restent ensuite conditionnés à la lecture
   détectée par le script de contenu.
5. Le backend reste seul juge : chaîne partenaire ou non, durée
   créditée, points accordés. L'extension ne calcule aucun point.

Le contrôle de présence utilise une alarme MV3 pour les 30 minutes et un
timer du service worker pour les 15 secondes. L'échéance est enregistrée dans
`storage.session`; elle est également vérifiée avant tout heartbeat. Chrome
peut retarder les timers si le navigateur ou le système est suspendu : dans ce
cas, le premier événement du script de contenu après l'échéance ferme la
session avant tout nouveau heartbeat. Le backend ne reçoit donc aucun crédit
postérieur au contrôle manqué.

L'ouverture automatique de la popup repose sur `chrome.action.openPopup()`,
disponible à partir de Chrome 127 pour les extensions de bureau. Chrome 118 à
126 ne l'autorise que pour les extensions installées par une politique
d'entreprise. Si l'API est absente ou refuse l'ouverture, un badge `!` apparaît
sur l'icône; cliquer l'icône ouvre la popup avec la même demande. La popup se
ferme normalement lorsque l'utilisateur clique ailleurs, mais le délai
continue côté service worker et le badge demeure jusqu'à la confirmation ou
la reprise.

Pendant que YouTube reste détecté et suivi pour le contrôle de présence, la
popup affiche: « La collecte de points sur YouTube est temporairement suspendue
en raison des règles YouTube sur les récompenses de visionnage. » Elle masque
la progression de points YouTube. L'extension ne décide pas du crédit: la règle
de suspension doit être appliquée côté serveur, y compris au lecteur embarqué
du site.
Le message visible de la popup décrit désormais la suspension de façon
générique, sans citer une plateforme; le suivi de présence et la règle serveur
restent inchangés.

La popup affiche le temps validé transmis par le backend après un heartbeat
accepté. Le bloc « Progression de visionnage » reste masqué tant qu'aucune
progression serveur n'est disponible ou si le serveur renvoie `null`; il
n'utilise jamais la position locale du lecteur. Le backend fournit
`progressionVisionnage` avec le statut, les
secondes validées du jour, le temps restant avant le prochain palier et le
crédit de points prévu. Au plafond journalier, le statut `PLAFOND_ATTEINT`
remplace le décompte par son explication. Ces valeurs restent indicatives,
car les bonus et la chaîne suivie peuvent modifier le prochain crédit.

## Plateformes reconnues

Le parseur accepte les pages de chaîne Twitch, les chaînes YouTube relevées
dans l’URL, les métadonnées ou la réponse JSON `ytInitialPlayerResponse` des
scripts inline. Le fallback inline n’accepte le `channelId` `UC…` que si le
`videoId` de la réponse correspond à l’URL `/watch?v=…` ou `/live/<id>`. Pour
la route `/@handle/live`, qui ne porte pas le `videoId`, il exige une réponse
du lecteur avec `videoDetails.isLiveContent=true` et
`liveBroadcastDetails.isLiveNow=true`. Le script n’est jamais exécuté. Les indices manquants sont réessayés au plus une
fois toutes les cinq secondes par URL et les résultats trouvés sont mis en
cache jusqu’au changement d’URL. Pour Kick, les URL de chaîne usuelles
`kick.com/<slug>` (avec ou sans `www`, slash final ou paramètres) sont suivies.
Les routes de catégorie, recherche, vidéo et autres pages de navigation Kick
sont ignorées.
Le manifeste injecte le script de contenu sur `twitch.tv`, `youtube.com` et
`kick.com` en HTTPS, sans permission d’hôte pour ces plateformes. Les URL
Facebook sont ignorées; elles n’ouvrent aucune session de visionnage.

Quand plusieurs éléments vidéo sont présents, l’extension privilégie un média
actif, visible et non muet, puis un média actif visible et enfin tout média
actif. Si aucun n’est actif, elle retombe sur le premier élément du document.

Vérification ciblée après une modification du parseur ou du manifeste :
`npm test -- src/commun/plateformes.test.ts src/manifeste.test.ts src/contenu/indices-page.test.ts src/contenu/cache-indices-page.test.ts src/contenu/selection-video.test.ts`,
puis `npm run typecheck` et `npm run build`.
