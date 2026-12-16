---
last_updated: 2026-12-13
---

# Journal qualité, bugs et risques

### Addendum QJ-016 - toast partagé et confirmation du statut utilisateur / 2026-12-16

- Le toast global distingue désormais mieux le titre et le message, utilise une barre colorée selon le résultat et revient au flux normal sous 900 px pour ne pas recouvrir le contenu. La modale `/admin/users` remplace `window.confirm`; annuler ne lance pas l’API.
- Vérifications: UsersAdminV3 et DashboardToastHost Vitest, 11/11; ESLint ciblé sans avertissement; typecheck frontend et `git diff --check` réussis. Sous 900 px, le toast est dans le flux et une réserve `--dashboard-toast-flow-reservation: 7rem` réduit la hauteur du host et du shell à `calc(100dvh - var(...))` pour Admin et Viewer. Les overrides conditionnels de hauteur/hauteur max, min-height et overflow passent après les règles mobile Viewer qui remettent normalement le host à auto/visible.
- QA finale après rebuild Docker: fixture Admin et Viewer à 390×844, document=844 et `scrollY=0`; toast statique dans le flux sans chevauchement, shell=732 px après réserve 7 rem; `scrollTop=500` dans le contenu interne ne déplace pas le document. Build Docker frontend réussi; tests combinés 11/11, ESLint ciblé sans warning, typecheck réussi et `git diff --check` propre.
- Limite: sans session QA, `/admin/users` réelle redirige vers connexion et ne monte pas son shell; composition authentifiée vérifiée en fixture et parcours modale couvert par Vitest. Aucun appel API métier ou compte réel modifié.
- Le dialogue de statut réutilise `useAdminDialog`: focus initial, confinement Tab, fermeture Escape et retour focus. Tests unitaires vérifient annulation sans mutation, mutation mockée, rafraîchissement du résumé et notification de succès.
- Limite: pas de fixture de session admin QA; le dialogue n'a pas été parcouru dans un navigateur authentifié. Aucun compte réel n'a été modifié. La route admin redirige vers la connexion sans session.
- Rebuild local du seul frontend Docker sur le port 3000 réussi. Livraison vers `dev` en attente de branche dédiée, PR et CI verte; aucune promotion `main`.

## Règle de fonctionnement

Ce journal est le registre chronologique des défauts, bugs, vulnérabilités, écarts de conception, régressions, résultats d'audit et corrections. Les responsables concernés le consultent avant leur revue et mettent à jour les entrées avec les preuves correspondantes. Les rapports spécialisés peuvent détailler une analyse, mais aucune anomalie ne doit exister uniquement dans un rapport isolé.

## Statuts autorisés

`open`, `in-progress`, `fixed`, `verified`, `accepted-risk`, `wont-fix`, `duplicate`, `blocked`.

Une entrée `fixed` n est pas résolue tant qu une preuve de vérification indépendante ne l a pas fait passer à `verified`. Une entrée `accepted-risk` exige une décision humaine identifiée, une échéance de révision et une mesure de réduction du risque.

## Registre principal

| ID | Date | Source | Catégorie | Gravité | Composant | Description et impact | Preuve | Responsable | Lot ou commit | Correction | Vérification | Statut | Date de clôture |
| QJ-001 | 2026-09-25 | initialisation | outillage | medium | environnement de développement | Les contrôles de prévalidation et de résolution de configuration échouaient avec Python 3.9, où `tomllib` manque | sortie historique; contrôle de sécurité exécuté ensuite | Équipe de maintenance | initialisation | fournir Python >=3.11 ou une compatibilité documentée | contrôle de sécurité vérifié; la prévalidation reste bloquée uniquement par la readiness design | in-progress | |
| QJ-002 | 2026-10-06 | QA initialisation | validation/readiness | high | parcours d'initialisation | Les preuves QA et de livraison sont maintenant présentes, mais la readiness de conception reste refusée par l'audit indépendant à cause de preuves P0, conformité et exploitation manquantes | rapports QA et d'audit datés du 2026-10-06 et 2026-10-07; validations GitHub `37632019552`, `37634055573` | Coordination du projet | initialisation; PR #215 `b1cb523`; PR #216 `193958a`; PR #219 `4693294` | traiter les écarts P0 et de conception, puis faire relire indépendamment la readiness | PR #215 à #219 fusionnées dans `dev`; CI PR #219 6/6 réussie; design-gate `needs-review` et audit-gate `pending` restent ouverts à juste titre | in-progress | |
| QJ-003 | 2026-10-23 | audit indépendant lot dashboard | identité visuelle | medium | icônes PNG ticket/tirages | Les icônes runtime ticket et tirages ne respectaient pas la demande d'utiliser le S officiel plutôt qu'une étoile ou des coutures; le glyphe était difficile à reconnaître à 24 px | rapports locaux QA et d'audit datés du 2026-10-23; empreintes consignées dans les preuves de session | Équipe frontend | 2026-10-23-admin-dashboard-theme | Composer le S officiel agrandi dans `ticket.png` et `draws.png`, sans le redessiner et sans étoile | QA et revue indépendante acceptées sur les hashes courants; format PNG RGBA 96x96 et lisibilité vérifiés à 24/96 px | verified | 2026-10-23 |
| QJ-004 | 2026-11-19 | revue architecture Skkup 1.0 | conception | medium | modules NestJS Auth/Realtime | `AuthModule` et `RealtimeModule` se référençaient mutuellement via `forwardRef`, ce qui couplait leurs frontières de module et compliquait leur composition indépendante | `backend/src/auth/auth.module.ts`, `backend/src/realtime/realtime.module.ts` et implémentation documentée dans [`ADR-017`](../design/adr-017-auth-realtime-module-boundary.md) | Backend / Concepteur | architecture-docs-cleanup-2026-11-19 | Correction ciblée implémentée localement selon la portée minimale d'ADR-017 : `AuthRuntimeModule` partage la configuration JWT et l'unique provider de révocation, sans cycle `forwardRef` | QA : 5 suites/40 tests PASS, `typecheck` et `build` PASS; composition Nest sans base ni socket; revue indépendante PASS. `design-readiness` global reste `review`, sans approbation globale; garder l'entrée `in-progress` jusqu'à PR et fusion dans `dev` | in-progress | |
| QJ-005 | 2026-11-28 | QA visuelle Docker fraîcheur Viewer | état de fraîcheur | medium | `/dashboard` Socket.IO/REST | Après une coupure Socket.IO, le retour par `focus`/`online` actualisait le solde via REST mais laissait l'indicateur de données périmées visible; la connexion socket seule n'est pas une preuve de fraîcheur | rapports `rapport QA local non publié`, `auditeur-live-freshness.md`; six captures desktop/mobile; image `sha256:8e8d813965781769f7a7c7d91c2e7f5a5e843459c9b32449bb2df757546ee4d0` | Frontend / QA / Auditeur | `2026-11-21-dashboard-refonte-design-freeze` | Retirer l'état stale seulement dans le succès complet des quatre GET REST canoniques, quel que soit le déclencheur; garder valeur et statut en cas d'échec ou succès partiel | Composant `TableauDeBord.test.tsx` 38 PASS, 6 skipped; ESLint et diff-check PASS; QA Docker 1280×900 et 390×844 vérifie disconnect, 503 puis GET 200, timestamps, solde actualisé, statut retiré, sans overflow; revue indépendante PASS | verified | 2026-11-28 |
| QJ-006 | 2026-11-28 | QA visuelle Admin Annonces | interface / modal | medium | dialogues Admin partagés | L’éditeur Annonces manquait initialement de backdrop/centrage/fond opaque. Le détail Tirages avait des chevauchements pré-fix à 320×844. Après le second correctif, les sections visibles ne se chevauchent plus à 320×844; le scroll clavier atteint Traçabilité aux presets 320×844 et 390×844. Les autres viewports/dialogues restent ouverts. | Annonces: refs `qa-admin-modal-render.md`, opacité mobile 375×667/393×852 auditée; captures 390×844/320×844 champs/CTA visibles; desktop 1280×900 relu sans DOM. Modération: détail 375×667/393×852 lisible, header séparé, Escape/focus confirmé; audit PASS limité. Tirages: build `sha256:59712751657492f2d4927655df326a1b608ae680459d9badc863040ca6886aca`, healthy, HTTP 200. Capture layout 320×844 `capture locale QJ-006 non publiée` (SHA `857a98ccf453c39212781d4cf139f0c631d32b675b038eeb8ca3df8ab5c8117d`), audit PASS limité. Page Down vers Traçabilité à 320×844: capture `capture locale QJ-006 non publiée` (SHA `d95161dc381742f3ac2a9300fea2ad01a5bb147480aadcb6a9fbed9a89128bd4`); audit indépendant PASS limité. Page Down vers Traçabilité à 390×844: capture `capture locale QJ-006 non publiée` (SHA `506b9a76bc8f68a26ce03f97344431cc9b96644e7cef8685bdc20513194e63e7`); audit indépendant PASS visuel limité; la séquence Page Down reste une observation attribuée à QA. Desktop 1280×900: listes Modération/Utilisateurs visuellement saines selon coordinateur. Fiche QA Target Admin ouverte via `.skuup-user-select`; capture permanente `capture locale QJ-006 non publiée` (2560×1800 DPR2, SHA-256 `6000e582467bdfb75c3409b50bb2615b046afb2ea6a15a0232f0151e205050a6`). Audit indépendant: PASS conditionnel limité à la lisibilité et contenance desktop; contenu empilé à gauche dans un dialogue large avec grand vide à droite, composition à revoir. Aucun champ édité ni désactivation. Modération desktop 1280×900: le coordinateur a ouvert le dialogue « Détails du signalement » depuis la ligne synthétique #261128 / QA Target Admin. Nom, e-mail, motif, priorité, date, preuve synthétique et chronologie complète visibles; panneau opaque/centré et bouton fermer présent. Aucune action statut/ignorance/soumission. Capture permanente `capture locale QJ-006 non publiée` (2560×1800 DPR2, SHA-256 `fd532880aa2b06baf1117571b21aa42f2b04eda49e985e683952cc5dfe32ba04`); audit indépendant de cette capture encore à faire. JSX expose `.skuup-moderation-record` pour ouvrir en lecture seule. Aucun CTA mutation. Tests combinés: Raffles 8/8 PASS, CSS 4/5 FAIL anciennes assertions; Raffles isolé 8/8 PASS, ESLint/diff-check PASS. | Frontend / QA / Auditeur | `2026-11-21-dashboard-refonte-design-freeze` | Faire relire indépendamment la capture permanente du détail Modération desktop. Poursuivre les viewports/états Tirages et Annonces encore non couverts selon `qa-admin-modal-render.md`; ne pas répéter le parcours déjà capturé. Compléter les autres portes QJ-006 avant clôture. | Annonces: opacité/layout seulement sur presets/captures cités, sans submit. Modération: détails mobiles 375×667/393×852 et Escape/focus confirmés; audit PASS limité. Tirages: PASS limité au layout et au scroll clavier Page Down jusqu’à Traçabilité aux presets 320×844 et 390×844; captures montrent journal entièrement visible et champs vides. Audits indépendants PASS limités sur les deux captures; séquence Page Down attribuée à QA. Scroll clavier Tirages mobile 320×844/390×844 et audits PASS limités. Desktop 1280×900: fiche Utilisateurs visible via `.skuup-user-select`, capture exportée, aucune édition/désactivation; PASS limité à cette fiche et viewport. Modération desktop: détail #261128 ouvert en lecture seule; capture permanente conservée, audit indépendant encore requis. Verdict QA limité à 1280×900; aucun changement statut/ignore/soumission. Gate QJ-006 reste ouvert. Autres états et viewports restent ouverts. Suite CSS historique 4/5 FAIL, hors scope; Raffles seul 8/8 PASS, ESLint/diff-check PASS. QJ-006 in-progress. | in-progress |  |
| QJ-007 | 2026-12-11 | audit PERF-002 | médias / chargement | medium | images Boutique/Tirages, icônes Next et API publique | Deux causes frontend confirmées et corrigées: images distantes en erreur sans pictogramme de repli, et GET relancés uniquement au changement de langue. Les symptômes d’images distantes réelles de production restent non attribués. | Baseline Chrome public et mesures Playwright authentifiées dans le Docker local: API 200, délais observés 3–75 ms Viewer et 6–25 ms Admin, aucun GET d’image locale en échec. Boutique Admin: 32/61 images chargées au premier relevé, 55/61 après défilement interne; aucune erreur réseau, états des 6 restantes non établis. Données locales: 49 streams sans thumbnailUrl, 54 tirages et 58 lots sans imageUrl; une URL distante Admin n’a pas été testée car les origines externes étaient bloquées. Cinq suites ciblées: 87 PASS, 6 SKIP; build Next/TypeScript, ESLint et typecheck PASS. E2E local 2/2 PASS sur 404 synthétique, confirmé dans un runner Docker Playwright 1.63 isolé avec Chromium 1243 (2 passed, 940 ms). Les tests anti-refetch vérifient les appels API avant/après rerendu de langue. PR #635 fusionnée dans dev après CI complète verte. | Frontend / QA / Performance | `2026-12-11-visual-data-loading` | Remplacer les images distantes en erreur par les pictogrammes de catégorie; retirer les refetchs API induits par un changement de langue. Garder les optimisations générales de cache/API en attente d’une attribution soutenue par des données représentatives. | QA indépendante: comportements ciblés soutenus par les tests composants et l’E2E synthétique; aucune erreur d’image locale observée sur les comptes QA locaux. Limites: aucune image distante réelle vérifiée; l’E2E ne collecte pas les événements console et n’atteste pas l’absence globale de requêtes externes; les 6 images Boutique Admin restant incomplètes après défilement ne sont pas individuellement qualifiées. La spec E2E est désormais suivie. La cause des lenteurs ou erreurs réelles en production reste inconnue et n’est pas attribuée à ces corrections. | verified | PR #635, CI 48814668676 success, merge 15470ef247c6304012aa75a284989a04e95e8635 |
| QJ-008 | 2026-12-11 | continuation PERF-002, mesures prod | performance médias | medium | KPI Tirages Admin | Le cockpit Admin chargeait en PNG brut `raffle-ticket.png` (698602 octets) pour un rendu 52×52. Le transfert est confirmé; sa contribution au LCP n’est pas établie. | Run Playwright production authentifié unique à 1920×953: 17/17 images visibles chargées, aucune erreur; ticket 200/698602 B/~1454 ms. Après correctif et rebuild du Docker frontend: GET `/_next/image` w=64 q=75 200/image/png/1178 B/69,8 ms; comparaison inter-environnements, gain prod après déploiement non mesuré. | Frontend / Performance | `2026-12-11-visual-data-loading`, PR à venir | Servir le même PNG via `SkkupIcon`/Next Image à 52 px, eager et sizes conservés. | Frontend: ESLint ciblé, typecheck, diff-check et build Next/TypeScript PASS; GET local exact 1178 B. QA, CI et vérification après déploiement à suivre. LCP Admin 1340 ms non attribué car élément LCP absent. | in-progress | |
| QJ-009 | 2026-12-11 | décision propriétaire / audit PERF-002 | retrait ciblé de fonctionnalité | medium | catalogue public `/streams` et affichages catalogue dashboards | Le propriétaire retire le catalogue public et ses affichages dans les dashboards, mais conserve la collecte de visionnage. L’extension, l’appariement, les routes `/watch-sessions`, le crédit `WATCH_TIME` et les historiques restent actifs. | GET production antérieur à la clarification: `/streams` HTTP 200, 14 octets. GET public FAQ FR/EN: HTTP 200 mais corps vide (0 octet), le frontend retombe donc sur ses textes locaux corrigés. Lecture contrôleur/module Backend, page publique, surfaces Dashboard, extension et cartographie concepteur. Aucune autre requête `/streams`, aucune écriture de production. | Frontend / Backend / Documentation | `2026-12-11-visual-data-loading` | Retirer `GET /streams`, le catalogue `/streams`, le compteur de streams actifs et le paramétrage de récompense associé; préserver le tracking, le pairing, les sessions, les crédits et l’historique. Garder les données et le schéma; ne pas modifier la production ni publier sur Chrome Store. | Implémentation en cours. QA/audit indépendants, CI verte et synchronisation dev requis; aucun déploiement, accès production ou suppression de données prévu. | in-progress | |
| QJ-010 | 2026-12-11 | CI Chrome responsive PERF-002 | performance médias | medium | KPI visibles du dashboard Viewer | Le smoke Chrome avec barre de favoris a constaté que l’icône points, pourtant dans le premier viewport, restait en chargement différé et sans requête jusqu’à l’expiration du contrôle. | PR #638, CI 48871269180, job `Frontend responsive and accessibility smoke tests`: 2 scénarios passés; `/dashboard` a échoué sur points.png après 15 s, avec `loading=lazy`, `currentSrc` vide et aucune réponse image en échec. | Frontend / QA | `2026-12-11-visual-data-loading` | Charger immédiatement les icônes de la bande KPI intégrée; borner par défaut `sizes` des pictogrammes à leur dimension intrinsèque, tout en préservant les `sizes` fluides explicitement fournis. | ESLint ciblé et diff-check PASS. Tests de composant locaux bloqués au démarrage des workers; la nouvelle CI doit confirmer le smoke Chrome, les tests et le build avant fusion. | in-progress | |
| QJ-011 | 2026-12-13 | audit VPS PERF-002 | performance / déploiement | medium | build frontend Dokploy production | Un build Next.js lancé par Dokploy a consommé une part importante du seul vCPU pendant un redéploiement du frontend; les preuves concordent fortement avec l’intégration de PR #645 sur `dev`, branche configurée en Autodeploy On Push. | SSH lecture seule: premier échantillon à 12:09:19 UTC; `next-build` 44–59 % CPU, `npm run build`, `docker-buildx`; une capture indique 32 s écoulées. `docker-compose` enfant de `MainThread` Dokploy, cwd `/etc/dokploy/compose/skuup-production-kzcpq7/code`. PR #645 fusionnée à 12:08:48 UTC. Vérification SSH ultérieure: le checkout Dokploy `HEAD` correspond exactement au commit de fusion `ca52745b4e7dfac8771cecb800f006e91a5bc39f`; l’image active est `skuup-production-kzcpq7-frontend`, digest `sha256:abd500851a3a4c35433e8069c5dae7d0ebfbcd8f4871fd034132718338413b3b`, sans preuve de révision compilée dans les labels. Frontend remplacé puis healthy; deux WebP du hero GET 200, 139986 et 63612 octets. Après build: CPU idle 56–88 %, swap si/so nul, conteneurs prod quasi inactifs; steal 1–11 %. Archives sysstat du 7–12 décembre: intervalles isolés de 95,99–99,94 % CPU, run queue jusqu’à 16 et swap-in/out 292–527/406–511 pages/s; mémoire disponible 1,1–1,9 Gio. | DevOps / Frontend / QA / Auditeur | PERF-002, PR #645 | Traiter le build à chaud comme une cause immédiate importante de cet épisode; garder séparés les refetchs API évités par #645, le steal hyperviseur et l’historique CPU. | Le build est directement associé à cet épisode et le checkout source correspond au commit de #645. Les archives confirment d’autres pointes courtes accompagnées de swap, mais leurs moyennes journalières ne montrent pas un plateau permanent. Sans journal webhook, label de révision ou historique PID, les déclencheurs et services responsables restent inconnus; la mémoire disponible exclut une conclusion simple d’épuisement RAM. Aucun changement VPS/Dokploy direct. | in-progress | |
| QJ-013 | 2026-12-15 | Issue #287 / parcours vérification et reset e-mail | auth / délivrabilité | medium | inscription, renvoi de vérification, reset mot de passe | L’inscription redirigeait vers une page au lieu d’ouvrir une modale; l’envoi de vérification/reset pouvait échouer silencieusement et le reset présentait une différence de temps corrélée à l’existence du compte. | QA locale: Backend Jest 35/35, ESLint et TypeScript PASS; Frontend Vitest 48/48, ESLint et TypeScript PASS; Playwright 12/12 FR/EN sur 3 viewports, incluant renvoi simulé puis fermeture/réouverture. Audits Backend/Frontend/QA/Cybersécurité/Auditeur consignés dans le work item 2026-12-15-register-email-verification-modal. Aucun compte ni e-mail réel. Variables Hostinger absentes du Docker local, production non inspectée. | Frontend / Backend / QA / Cybersécurité / Auditeur | Issue #287, PR à venir | Garder l’inscription sur `/inscription` et afficher la modale avec le résultat transport; conserver le dernier résultat de renvoi après réouverture; rendre le reset 202 sans attente lookup/provider et sans log individuel; avertir au démarrage si la configuration Hostinger est incomplète sans exposer de valeur. | Revue indépendante PASS sur le comportement ciblé; CI GitHub et livraison dev restent requises. Le reset asynchrone reste best-effort non durable, et la remise effective en production n’est pas prouvée. | in-progress | |
| QJ-014 | 2026-12-15 | signalement utilisateur | état de session / interface | medium | menu de compte partagé sur la vitrine | Après fermeture de session côté serveur, l’en-tête vitrine conservait le profil React pendant la navigation client; l’utilisateur devait rafraîchir la page pour voir l’état anonyme. | Tests QA ciblés `MenuCompteDashboard.test.tsx`, `EnteteVitrine.test.tsx` et `account-menu-shared.css.test.ts`, 17/17 PASS; ESLint, TypeScript et diff-check ciblés PASS. La CI #1721 a détecté deux assertions statiques obsolètes; leur contrat a été mis à jour pour inclure `onLogout` sans réduire la couverture. | Frontend / QA | `2026-12-15-vitrine-logout-refresh`, PR #660 | Propager le succès du logout à l’en-tête vitrine pour effacer le profil local; afficher une erreur sans masquer la session si le logout échoue; aligner le test de contrat partagé sur le callback. | QA indépendante PASS après correction de l’assertion; nouvelle CI et livraison dev requises. | verified | 2026-12-15 |
| QJ-015 | 2026-12-15 | amélioration des tableaux dashboard | interface / cohérence visuelle | medium | tableaux des blocs Admin et Viewer | Des règles locales produisaient des densités et états d'interaction divergents; le tableau Utilisateurs contournait les tokens communs pour sa ligne sélectionnée. | Work item `2026-12-15-dashboard-shared-tables`; QA local Chromium `/admin`, `/admin/users`, `/admin/announcements`, `/admin/raffles` et `/admin/shop` (catalogue/achats), trois viewports, fixtures GET-only; `/admin/lots` redirige vers Boutique; image frontend `sha256:f7e5dfa0f43738586cb2ec5fdd5eac90dfda7bd850d425165149403baf9be87f`; mesures Playwright relues par l'Auditeur. | Frontend / QA / Auditeur | `2026-12-15-dashboard-shared-tables` | Uniformiser densité, espacement, en-têtes, séparateurs, survol et sélection avec `--dashboard-table-*`, en conservant les colonnes, l'ordre, les actions, les filtres et les droits de chaque domaine. | QA: Vitest ciblé 14/14, build Docker et typecheck Next PASS; Playwright confirme hover/sélection selon les tokens, défilement local et absence de débordement horizontal du document aux trois largeurs; les états vide, chargement et erreur Boutique gardent leurs panneaux et contrôles accessibles au clavier. ESLint ciblé dans Docker Node 26 PASS. Auditeur: conformité du diff et préservation métier confirmées. CI complète requise. Réserves: certaines listes/contenus Admin non parcourus visuellement; aucun tableau Viewer n'est monté sur une route produit connue. | verified | 2026-12-15 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

#### Complément QJ-007 — parcours Viewer/Admin authentifiés / 2026-12-11

**État de livraison:** PR #635 fusionnée dans `dev` après réussite de tous les contrôles requis (CI run 48814668676, `completed/success`). Le checkout local `dev` a été fast-forwardé sur `15470ef247c6304012aa75a284989a04e95e8635` et correspond à `origin/dev`. Aucune promotion vers `main`.

Ce complément actualise les constats antérieurs de QJ-007 qui indiquaient qu’aucun dashboard protégé n’avait été mesuré. Après accord explicite du propriétaire, deux comptes QA temporaires Viewer/Admin ont été créés dans PostgreSQL Docker local. Le flux de connexion exigeait une migration de parrainage absente du schéma; `20261207160000_referral_signup` a été appliquée localement, en ajoutant/renseignant les champs concernés. Le compte Admin préexistant n’a pas changé de rôle ni de mot de passe.

Playwright Chrome à 1920×1080, avec GET-only, hôtes locaux autorisés et destinations externes/WebSockets bloqués, a parcouru les pages Viewer Accueil/Tirages/Boutique/Récompenses/Extension et Admin Accueil/Utilisateurs/Tirages/Boutique/Annonces/Modération. Les GET API mesurés ont répondu 200, avec 3–75 ms côté Viewer et 6–25 ms côté Admin. Aucun GET d’image locale n’a échoué. Les 29 images Boutique Admin initialement incomplètes provenaient du chargement lazy dans le tableau défilant; 55/61 étaient chargées après défilement, et aucune erreur réseau n’a été observée. Le catalogue local a une URL d’image distante, mais l’hôte externe a été bloqué et sa disponibilité n’est pas évaluée. `/streams` ne contient aucune thumbnailUrl, `/raffles` ne contient aucune imageUrl dans ce dataset local. Les données réelles de production ne sont donc pas représentées.

L’inspection frontend a confirmé des GET indépendants de la langue relancés lors d’un changement de locale dans le shell Viewer, le dashboard, les statistiques de tickets, Boutique et Tirages publics. Le correctif conserve les appels distincts et évite ces refetchs de locale; cinq suites Vitest ciblées passent (**87 tests passés, 6 ignorés**). Le build Docker courant valide Next/TypeScript, et l’E2E Chromium Docker local passe **2/2** sur des images synthétiques HTTP 404. Le frontend Docker habituel reconstruit répond HTTP 200. La piste d’image locale en échec n’est pas reproduite; le navigateur personnel n’a pas été utilisé. L’attribution des images distantes de production reste inconnue, car les fixtures locales ne contiennent pas de vignettes de stream/tirage et l’unique hôte distant observé était bloqué.

#### Continuation PERF-002 — cache du fond partagé / 2026-12-11

Une mesure Chrome publique en profil isolé a identifié une revalidation conditionnelle d’un fond CSS partagé de 273 924 octets, servi avec `max-age=0`: après la première réception, le même contexte transférait environ 300 octets et attendait environ 50 ms pour réutiliser le corps en cache. Ce n’était pas la ressource LCP de la page, et cette mesure ne prouve pas l’impact global sur les dashboards authentifiés. Le SHA-256 du fichier est `5b01c7e4f2fcdfca2eae0d56f4b62ea325db1a407439c972564d7c16391cb7d4`.

Le patch de continuation ajoute cette empreinte aux quatre références CSS et applique `Cache-Control: public, max-age=31536000, immutable` uniquement à ce chemin d’image; le README explique le recalcul du suffixe. Le build Docker Next/TypeScript passe. Le GET versionné du conteneur local répond 200, 273 924 octets et l’en-tête immutable; dans un contexte Chromium froid/chaud, le premier transfert est de 274 224 octets (6,2 ms), puis `transferSize=0` (0,2 ms) au second accès. Le test ciblé passe 3/3 avec les dépendances Linux de l’image QA et ESLint ciblé passe. Les mesures froides locales avant/après restent similaires (~18,8/~18,7 ms), donc aucun gain froid n’est revendiqué. La revue QA et l’audit indépendants sont PASS; la CI de la PR de continuation reste requise avant clôture. Aucune opération production n’a été effectuée.

#### Continuation PERF-002 — dashboard Viewer production / 2026-12-13

Session Chrome déjà authentifiée sur `/dashboard`, observation DevTools Network après une navigation fraîche, sans ouverture des corps de réponses API. Le document répond 200, TTFB 233 ms, DOMContentLoaded 266 ms, Load 320 ms et fin du waterfall 920 ms. L’écran a chargé 43 requêtes, 6 148 octets transférés sur le réseau et 2,99 Mo de ressources comptabilisées, majoritairement servis du cache disque (par ex. chunks JS 228 et 156 Ko en 2–3 ms); le transfert réseau de cette navigation était donc limité. Les images dashboard observées répondent 200: wordmark WebP depuis cache (22,6 Ko), ticket WebP (20,5 Ko), points WebP (3,6 Ko), calendrier WebP (6,3 Ko), fond vitrine WebP (274 Ko depuis cache). Aucun échec image n’est visible dans cette trace.

Une anomalie d’asset est confirmée: `/assets/brand/search/skkup-favicon.png` est un PNG 1254×1254 de 1,7 Mo; il est requis par les métadonnées et le navigateur le revalide (304, 0,1 Ko transféré, 42 ms), tout en comptabilisant 1,759 Mo de ressource. Le GET public courant confirme 200, image/png, 1 758 886 octets, TTFB 131 ms et total 388 ms. Le favicon ICO déjà présent (`frontend/public/assets/brand/marks/favicon.ico`) répond 200, image/x-icon, 7 699 octets, TTFB 152 ms et total 167 ms. Le quick-fix local remplace seulement l’icône générique des métadonnées Next.js par cet ICO 64×64; l’icône Apple haute résolution et le PNG de logo destiné aux données de recherche restent inchangés. Le gain de taille constaté entre les deux chemins publics est de 99,56 % (1 751 187 octets); la réduction de délai mesurée sur ces requêtes distinctes n’est pas une comparaison contrôlée.

La trace montre en outre `POST /viewer/announcements/unread-count` deux fois à 201 Created, précédé de deux preflights 204, pendant le chargement du dashboard. Le code confirme la duplication : le compteur démarre après l’hydratation du stockage local, puis le préchargement de la liste incrémente sa version et relance immédiatement le même calcul. La langue figurait aussi dans les dépendances des effets de compteur et de chargement, provoquant des refetchs lors d’un changement de locale. L’endpoint relit l’ensemble des IDs publiés dans une transaction RepeatableRead, puis calcule leur empreinte SHA-256; cette répétition gaspille du travail DB/CPU, sans prouver qu’elle explique le plateau CPU historique. Le quick-fix local évite le second comptage au préchargement initial et garde la langue courante dans une ref pour que les erreurs restent localisées sans refaire les requêtes. Le contrat API reste inchangé. Le test ciblé TopbarDashboard passe 19/19, ESLint ciblé et diff-check passent; la livraison CI vers dev reste à faire. Le périmètre production autorisait une session auth puis GET seulement; cette trace déjà présente a été consultée en lecture, mais aucun nouveau parcours authentifié n’est entrepris et aucune donnée/réponse métier n’a été ouverte.

Conclusion limitée: le chargement frais avec cache chaud ne montre aucun asset image échoué. Le favicon surdimensionné a été remplacé dans `dev` par l’ICO léger via PR #644. Le double comptage des annonces a une cause frontend confirmée et un correctif local ciblé, encore à livrer; il explique du travail API répété, sans être attribué au plateau CPU historique. L’échantillon VPS du 2026-12-13 montre un vCPU unique, un load average voisin de 5, de 13 à 56 % de CPU steal et du swap-in/out soutenu; les conteneurs Skkup production ont peu de CPU pendant la mesure, tandis que les deux stacks staging et Dokploy partagent cette petite instance. Ces observations rendent la contention du vCPU hôte et le swap des facteurs plausibles de latence, mais ne permettent pas d’attribuer la charge à un processus particulier ni d’expliquer le plateau historique à 95–99 %. La correction hero WebP reste absente de production et renvoie 404; aucun changement ni déploiement production n’a été effectué. Prochaine étape: livrer séparément le correctif des recalculs, puis obtenir des mesures VPS corrélées plus longues ou une observation du fournisseur pour attribuer la contention; ne pas déployer tout Compose et ne pas fusionner main.

### Complément QJ-006 — captures post-build Modération/Utilisateurs / 2026-11-28

QA a vérifié le build isolé `sha256:585f1c04d03709b9dc337a27e23ba5ba0f24b90e47ab4290df30569aed224920`; services QA healthy et routes Modération, Utilisateurs, `/health` HTTP 200. Trois PNG post-build sont conservés dans `reports/captures/`: Modération 1280×900 CSS (SHA `518bd9311340edf8758f1afb0de121543a303da980d399728c156da46f401f26`), Modération 390×844 (`6ab40293db7cb87e847d264adbbb33cf38a516b8e72773e41a163e0241feeca9`) et Utilisateurs 390×844 (`0ec7e239e722145f8d6581bef62de1a264e7560c5f2963d8d5a612188b87cbc5`). Lecture visuelle: fiche Utilisateurs mobile contenue et complète. Modération desktop n’a pas les deux colonnes attendues; sur Modération mobile le bouton de fermeture est visible au-dessus du panneau, hors cadre. Aucun contrôle mutatif effectué. Après capture, Chrome natif a échoué à se rattacher (`cgWindowNotFound`), empêchant la capture post-build Utilisateurs desktop; il n’y a pas eu de nouvelle session ni de nouvelle donnée. **QJ-006 reste in-progress** en attente de revue indépendante, fiche Utilisateurs desktop post-build, et correction/revalidation des écarts Modération. QA n’a pas mesuré DOM/scroll clavier dans ce lot.

### Grille Viewer desktop, écart de shell confirmé / 2026-11-29

L’ordre propriétaire est Viewer desktop, puis Admin. L’auditeur a ouvert les
sept maquettes Viewer approuvées et ajouté une grille route par route à
`reports/auditeur-qj006-consolidated.md`. Les preuves QA historiques sont
référencées, sans les refaire ni les convertir en verdict sur le lot courant.
Les sept PNG desktop finals du build QA
`sha256:f7b22ddb12af3c4399330d7ee1a6354ee65d109e3245a190cfb93605366ef9b8`
ont été ouverts indépendamment à 1280×900 DPR 1 et leurs SHA-256 recoupés avec
la table QA. Le rail à 208 px et les libellés complets sont conformes. Un écart
reste prouvé sur les sept routes : la signature néon violette du logo latéral
ne correspond pas au logotype Skkup blanc épais souligné des maquettes
approuvées. Statut : `in-progress`, correction Frontend et recapture desktop
du shell attendues. Cette note ne couvre ni mobile, ni fonctions, ni Admin.
L’inventaire V3 et l’inventaire média prouvent seulement la provenance du
wordmark violet du 25 octobre, pas une exception à la maquette approuvée plus
récente du 20 novembre. Sans ADR ou approbation postérieure contraire, ce
REWORK reste applicable.

La recapture QA finale du shell
`captures/skkup-viewer-dashboard-1280x900-lockup-final.png`, 1280×900,
SHA-256 `a7ff0412a1ed1ba8f7be8c14abf8e0708316fa3d6c4ff64ad62f5999bfc6eea8`,
a été relue indépendamment face à `viewer-2026-11-20/accueil.png`. Le lockup
blanc épais est centré dans le rail de 208 px, avec un écart mesuré de 0,508 px,
et le swoosh violet incurvé est visible sous le mot-symbole. L’écart de shell
Viewer est `verified`; cette clôture ne couvre ni mobile, ni fonctions, ni
Admin.

### Addendum QJ-006 - revue indépendante Admin desktop r4 / 2026-11-29

L’Auditeur a ouvert les six routes Admin et les quatre dialogues du build QA
`sha256:8d808fb51dad69d59c254e88d65b6342322dd38eee0960d3fdd3d5b5345fc07c`
à 1280×900 et a vérifié les dix SHA du rapport QA. Le statut de la revue reste
`in-progress`, verdict visuel `REWORK ciblé`.

La géométrie principale des listes, des KPI calculés et les actions disponibles
est présente. Les sections sparse de Boutique, Annonces, Modération et
Utilisateurs restent plus courtes que les proportions des maquettes malgré un
seul item réel; elles peuvent être étendues sans inventer de données. Raffles
reprend maintenant les KPI GET et l’action Nouveau tirage. Le rail de 194 px
est proportionnellement correct, mais le lockup Admin demeure trop petit.

Écarts bloquants ciblés: la création d’annonce conserve des onglets non prévus
par la référence et omet le bouton Annuler; le dialogue Modération n’affiche
plus le motif/type et la date reçue qui apparaissaient dans les preuves
antérieures; les pages sparse n’atteignent pas la hauteur des compositions
approuvées. Les dialogues création de tirage et fiche utilisateur sont
visuellement lisibles, mais ne disposent pas de maquette dédiée pour conclure
à une fidélité exacte. Les détails, les verdicts par surface et les dix
empreintes sont consignés dans
rapport d’audit QJ-006 conservé localement, non inclus dans le dépôt,
section « Relecture indépendante Admin desktop r4 ».

Suite: Frontend corrige les écarts signalés, QA recapture uniquement les pages
et dialogues touchés depuis le nouveau build isolé, puis Auditeur vérifie les
captures sans rejouer les écrans déjà conformes. Aucune revue mobile,
responsive ou fonctionnelle n’a été effectuée ici. QJ-006 reste `in-progress`.

### Addendum QJ-006 - revue indépendante Admin desktop r5 / 2026-11-29

Revue des dix PNG r5 ouverte face aux références, empreintes vérifiées et
résultats QA associés au build `sha256:5670a3911799d3d2d356a4803fc600a0d60f23948e51be4975dfb18382ec7471`.
Verdict indépendant: `REWORK` ciblé. Dashboard, Tirages, Boutique, Users et
création d’annonce passent visuellement. La page Annonces conserve un écart
de hiérarchie: son ruban de petits onglets ne restitue pas la taille et la
présence d’icônes/nombres des segments KPI de la maquette. La page Modération
doit conserver liste et aperçu sélectionné en deux colonnes; r5 place des
onglets, quatre cartes indépendantes et une liste pleine largeur. Son dialogue
détail fait environ 640×385 px pour une cible normalisée de 491×380 px et
omet le type/motif et la date du signalement affichés dans la référence. Les
dialogues création Tirage et fiche Utilisateur sont des PASS limités à la
lisibilité et aux champs visibles, faute de maquette dédiée.

Les verdicts par surface, bornes mesurées et empreintes des dix captures sont
consignés dans
rapport d’audit QJ-006 conservé localement, non inclus dans le dépôt,
section « Relecture indépendante Admin desktop r5 ». QA rapporte HTTP 200,
aucune erreur console/page/réponse, fixture synthétique et mutations
interceptées. Le statut QJ-006 reste `in-progress`; cette relecture ne couvre
ni mobile, ni responsive, ni les interactions métier.

### Addendum QJ-006 - revue ciblée Admin desktop r8 / 2026-11-29

Relecture des routes Annonces et Modération, plus des deux états du dialogue
Signalement. Les PASS r5 des autres surfaces restent réutilisés. Modération
page passe après le r6: KPI segmentés puis master-detail liste/aperçu. Le
dialogue r8 mesure environ 488×384 px, conforme à la cible ~491×380; son état
initial garde utilisateur/e-mail, note et actions visibles. Dans l’état
scrolé, le champ API `type` s’affiche comme motif « fraude », priorité et date
reçue sont lisibles avec le pied sticky et les actions; le REWORK du dialogue
est levé. Aucun second type n’est disponible dans le DTO et aucune valeur
n’est à inventer. Le ruban KPI Annonces r6 montre ses six
segments et comptes, mais reste ~80 px contre ~94 px normalisés, avec icônes
et valeurs trop réduites. Son REWORK reste ciblé et constitue la seule réserve
visuelle de cette passe Admin ciblée.

Empreintes et observations sont détaillées dans la section « Relecture ciblée
Admin desktop r8 » du rapport Auditeur. Build du dialogue:
`sha256:9a1398b22896cb3c43c4a2c848a42e1047481a2d1108ae2bbc449dade8466a99`.
Cette relecture r8 ne couvrait pas mobile, responsive ou interactions métier.

### Addendum QJ-006 - verdict indépendant Admin desktop r9 / 2026-11-29

La capture Annonces r9 a été ouverte face à la référence et contrôlée à
1280×900. La bande des six KPI mesure environ 85 px, cohérent avec les ~86 px
normalisés de la maquette, et restitue icônes, libellés et comptes sans
déborder ni couper le toolbar. Son REWORK est levé. Les réserves Admin desktop
signalées en r5/r8 sont donc visuellement résolues: Annonces KPI PASS,
Modération master-detail PASS et dialogue Signalement haut/scroll PASS. Les
autres surfaces conservent les PASS r5. La preuve détaillée et les SHA figurent
dans la section « Relecture indépendante ciblée Admin r9 » du rapport Auditeur.

Une réouverture immédiate du PNG Signalement scrolé r9 montre toutefois que la
ligne `Reçu le` est coupée par le bas du corps. Le PASS du dialogue est
suspendu, avec un REWORK limité à la visibilité de la date. Les PASS KPI
Annonces et page Modération restent valides. QA recapture le scroll modal après
le correctif CSS; seul ce PNG déterminera la levée finale. Ce verdict ne vaut
pas validation responsive, fonctionnelle ou globale; QJ-006 reste
`in-progress`.

### Addendum QJ-006 - levée finale du REWORK Signalement r10 / 2026-11-29

Le PNG scrollé r10 a été ouvert indépendamment: la date reçue complète est
lisible au-dessus de la limite du corps, tandis que le footer Note et les deux
actions restent visibles. Le dialogue mesure 488×384 px face à une cible
d’environ 491×380. Verdict `PASS`; l’erratum r9 est corrigé, sans effacer la
preuve historique du clipping r9. Avec Annonces KPI r9 et Modération
master-detail r6, l’audit Admin desktop visuel est PASS. Il ne valide pas le
responsive, les interactions métier ni les autres portes globales de QJ-006.
Build QA r10 `sha256:bcd2ce4ef8cdc967326f478bc20b6d30e271866160a14686a5497fae933eff39`,
capture scroll `1a33ea69a87ce7d9537d16a1cfe2f0be7217ea8b375a779aba37768da7fcb973`.

## Note de preuves QA ciblées — 18 novembre 2026

Sur le worktree à HEAD `d3679cac73630e0e61ad840ac503952290e3e93f`, cinq suites E2E backend isolées ont réussi avec la commande `bash backend/scripts/test-isolated-e2e-docker.sh <suite-key>` : `auth-lifecycle` (1/1, run `skkup-e2e-auth-lifecycle-20261118211549-46299-5733`), `extension-pairing` (1/1, `skkup-e2e-extension-pairing-20261118211611-46941-12481`), `watch-session-heartbeat` (2/2, `skkup-e2e-watch-session-heartbeat-20261118211626-47377-4381`), `daily-checkin` (1/1, `skkup-e2e-daily-checkin-20261118211641-47965-32567`) et `raffle-admin-draw` (3/3, `skkup-e2e-raffle-admin-draw-20261118211702-48469-25318`). Chaque exécution a terminé avec code 0 et appliqué 12 migrations. Les sorties confirment PostgreSQL tmpfs sur réseau Docker interne, comptes synthétiques et teardown des conteneurs, réseau, volumes et images. Aucun rapport brut des E2E n'est conservé.

US-001 a également un smoke Playwright desktop frais sur ce HEAD: depuis `frontend/`, la spec `e2e/homepage-destinations.spec.ts` a réussi 1/1 en 3 secondes sur la vitrine principale, sans dépendre du backend. La commande a utilisé `QA_PORT=3917`. L'artefact conservé est [`us001-playwright-last-run.json`](evidence/p0-e2e-2026-11-18/us001-playwright-last-run.json), SHA-256 `91d1c43004802cd49950d78eb11c8fa7d05da8ffffe219a8b13b2f561bc00903`. Une tentative préalable sans escalade s'est arrêtée avant le test avec `listen EPERM 127.0.0.1:3917`.

Ces preuves sont limitées aux cinq parcours backend ciblés et au smoke desktop d'une page vitrine. Elles ne constituent pas une revue juridique, une validation responsive ou une revue navigateur complète et ne ferment aucune story ni gate. Les statuts `needs-review` de la matrice P0 restent inchangés.

## Fiche détaillée obligatoire pour les niveaux élevé et critique

### QJ-001

- Détecté lors de l'initialisation
- Date et contexte : 2026-09-25, initialisation locale
- Catégorie : bug, sécurité, conception, performance, accessibilité, test, documentation ou exploitation
- Gravité et justification : medium, contrôle d'initialisation non exécutable
- Actifs, utilisateurs ou composants affectés : contrôles de l'environnement de développement
- Scénario reproductible : exécuter la prévalidation avec Python 3.9
- Preuves conservées : sortie `ModuleNotFoundError: tomllib`
- Cause racine ou hypothèse : tomllib est natif à partir de Python 3.11
- Correction choisie et alternatives écartées : contrôles adaptés à un runtime Python compatible, sans contournement de la porte design
- Tests de non régression : contrôle de sécurité réussi; la prévalidation atteint désormais explicitement la porte `Status: approved`
- Vérification indépendante : revue distincte du correcteur, à exécuter après la correction de la readiness et avant son passage à `review`; preuve attendue dans le rapport qualité correspondant
- Risque résiduel et décision humaine éventuelle : contrôles non certifiés jusqu'à correction

### QJ-002

- Détecté par : QA
- Date et contexte : 2026-10-06, audit des preuves de validation de l'initialisation
- Catégorie : validation et readiness
- Gravité et justification : high, les portes design et audit restent non vérifiées malgré la validation et la livraison désormais prouvées
- Actifs, utilisateurs ou composants affectés : onboarding, conception DASH-V3 et chaîne de livraison
- Scénario reproductible : vérifier les obligations de la passe d'initialisation, puis exécuter la prévalidation et le contrôle de sécurité du dépôt
- Preuves conservées : rapports QA et d'audit de l'initialisation datés du 2026-10-06 et du 2026-10-07
- Cause racine ou hypothèse : les preuves P0, de rétention/export/suppression, de licence média, d'alerting/rollback et de sécurité opérationnelle ne sont pas suffisamment démontrées pour approuver la conception
- Correction choisie et alternatives écartées : preuves et décisions manquantes documentées; livraison onboarding réalisée via les PR #215 et #216; aucune auto-approbation ni preuve simulée
- Tests de non régression : run GitHub `37632019552` réussi 6/6; audit local Docker conservé; la relance backend hors Docker atteint 244/247 avec trois échecs `EPERM` d'écoute réseau, donc le résultat historique 247/247 n'est pas présenté comme reproduit
- Vérification indépendante : Plato et les trois audits spécialisés du 2026-10-07 concluent `REWORK`; nouvelle relecture requise après corrections
- Risque résiduel et décision humaine éventuelle : readiness refusée jusqu'à preuve complète; la décision métier de conformité et l'approbation finale de conception restent explicitement attendues

### Addendum QJ-006 - revue indépendante responsive r5/r7 / 2026-11-29

- Verdict visuel indépendant : `PASS` sur les surfaces responsives corrigées et ouvertes aux 320×844, 390×844 et 768×1024; shells bureau 1280×900 et 1440×900 restent cohérents avec les PASS desktop précédents.
- Pages revues : Viewer dashboard et Règlement; Admin home, Shop, Users et Modération. Les navigation, débordements tabulaires et panneau master-detail sont lisibles; les consignes Shop/Règlement indiquent l’accès au contenu masqué.
- Dialogues r7 : création annonce et détail Signalement `PASS` aux trois tailles. Backdrop et contenu restent dans le viewport; Type/motif, priorité, date, note et actions sont accessibles.
- Navigation clavier non mutante : Shop ArrowRight puis Shift+ArrowRight atteint `scrollLeft=340` (max); Règlement ArrowDown puis End atteint `scrollTop=406` (max); Tab cible les éléments sans les activer. Détails et SHA dans `reports/auditeur-qj006-consolidated.md` et `reports/qa-responsive-final-20261129.md`.
- Limite : suite Vitest complète en échec (75 fichiers, 330 PASS, 84 FAIL, 6 SKIP), ESLint a 1 erreur `prefer-const` dans un spec QA temporaire et `tsc --noEmit` local lit des `.next/dev/types` obsolètes; le build QA r7 génère toutefois 29 routes et passe sa validation TypeScript. Le verdict responsive visuel ne vaut pas approbation fonctionnelle globale.
- Triage indépendant conservé dans le rapport Auditeur: 30 assertions lisent l’ancien `globals.css` au lieu des CSS route/composant; tests de parcours Admin/Viewer attendent des déclencheurs antérieurs (ligne→dialogue au lieu de master-preview-CTA); tests Règlement ne sélectionnent pas l’article actif du lecteur à sommaire; chemins d’icônes/caches obsolètes. Aucune failure n’est déclarée historique sans run de référence. Tests légal fallback: contenu de clause FR/EN observé dans le composant, échec d’interaction/assertion de duplication plutôt que preuve de texte juridique manquant.

### Addendum QJ-006 - réconciliation suite ciblée et Vitest complet / 2026-11-29

- QA rapporte `47/47 PASS` sur la suite ciblée r5 `AdminSectionPage`, Modération, Tirages et Annonces; ces anciennes réserves de tests sont levées.
- La nouvelle suite complète r2 rapporte 75 fichiers, 44 PASS et 31 FAIL; sur 420 tests: 352 PASS, 62 FAIL, 6 SKIP. Le log est `/private/tmp/skkup-frontend-vitest-full-r2-20261129.log`.
- Les tests CSS dashboard restant en échec doivent être migrés pour lire les feuilles propriétaires de route/composant (`dashboard-rules-top-space`, `dashboard-shared-background`, `dashboard-top-spacing`, `raffles-scroll`, `rewards-collection-height`, `rewards-selected-content`, `viewer-v3`) tout en conservant assertions de styles, breakpoints et séparation Viewer/public. Ne pas réintroduire les règles dans `globals.css` ni supprimer les assertions.
- Les échecs Admin restants concernent `LotsAdminV3` anglais, `UsersAdminV3` déclencheur de dialogue, et deux attentes cockpit sur les indicateurs/icônes. Vérifier mapping d’icônes avec la maquette avant correction; conserver assertions des faits contractuels.
- Les autres échecs r2 sont à traiter par leurs propriétaires, hors scope dashboard. Aucun statut historique attribué faute de baseline antérieure. Suite globale `REWORK / non validée`; PASS ciblé et visuel ne valent pas clôture globale.

### Addendum QJ-006 - suite finale r4 et périmètre Git / 2026-11-29

- Dernière suite QA complète: 75 fichiers, 68 PASS / 7 FAIL; 417 tests, 394 PASS, 17 FAIL, 6 SKIP. Suites ciblées dashboard toutes PASS: Admin 47/47, Viewer dashboard 44/44, Users/Lots/helper 8/8, CSS/cockpit 32/32, CSS dashboard 24/24. Le journal antérieur r2 `352/62/6` est dépassé.
- Les 17 échecs restants sont hors dashboard: icône trophy homepage (1); assertions CSS Vitrine hero et scroll-snap qui lisent l’ancien `globals.css` (9); Auth, titre Article 1 ambigu et anciens PNG d’état password (2); Confidentialité, attente PNG shield remplacée par `SkkupIcon` (1); Règlement public, titre dupliqué sommaire/contenu et tests Article 3 sans activation du panneau (3); Wheel Snap homepage, ancienne lecture CSS (1). Aucun n’établit une omission de contenu légal: Article 3 existe dans le sommaire et le code insère la clause FR/EN dans son rendu. Cette suite de contenu public reste hors périmètre du dashboard et n’est pas une revue juridique.
- Revue de branche: HEAD `e405b939` est identique à `dev`/`origin/dev`, sans commits nouveaux. Le diff local suivi contre `dev` compte 124 fichiers (+3 237 / -7 968); le worktree comporte 152 chemins incluant fichiers non suivis. Les changements sont principalement la migration multi-route App Router Viewer/Admin, CSS et composants scoppés, assets/références, tests et documentation. L’extension backend points/récompenses est explicitement approuvée dans le brief; Shop/guard est adjacent mais reste à relire avant intégration. Auth/FAQ/Règlement/Confidentialité sont hors surface visuelle, probablement touchés par la migration partagée; ils ne doivent pas étendre le scope métier. Pas de preuve d’un objectif indépendant mélangé. Laisser les specs QA temporaires non suivies intactes mais les exclure du commit produit.
- README racine, backend, frontend et docs modifiés. `git diff --check` PASS pour le rapport Auditeur et ce journal. QA/Coordinateur rapporte le rebuild frontend Docker propriétaire sain, six services healthy, `/dashboard`, `/admin` et backend `/health` HTTP 200, image `sha256:5c84565f7f6b2a0027bb35cee5e5d1782c6389273f0f57d8f1a2c12a2aafd56b`; preuve rapportée, non reproduite par l’Auditeur.
- Conclusion indépendante: aucun risque dashboard ouvert dans les suites ciblées ou visuelles examinées; les 17 échecs restent une dette hors périmètre et la suite globale n’est pas entièrement verte. Attendre l’essai visuel propriétaire et son feu vert avant Git Flow vers `dev`; ne pas inclure les artefacts QA temporaires.

### Addendum QJ-006 - revue indépendante desktop et diff depuis dev / 2026-11-29

- Affectation finale `admin-visual-20261129` réactivée pour le worktree à HEAD `e405b939`. Références desktop du 20 novembre et PNG QA Viewer/Admin réouverts et SHA confirmés. Verdict par page et par dialogue conservé dans `reports/auditeur-admin-visual-20261129.md`; pas de répétition responsive.
- Verdicts desktop: Viewer 7 routes PASS, états vides qualifiés; Admin 6 routes PASS; annonce create et signalement detail PASS, tirage create et fiche user PASS limités faute de référence dédiée. Le lockup Viewer est corrigé sur `/dashboard`; les captures des six sous-pages sont antérieures à cette recapture, mais le même `DashboardSas` est leur layout commun.
- Diff complet: HEAD égale à `dev`/`origin/dev`, aucun commit; 124 fichiers suivis (+3 237/-7 968), 152 chemins incluant non suivis. Route/CSS/componentes et assets Viewer/Admin sont scope. Shop guard suit l’extension rewards explicitement autorisée mais nécessite revue avant intégration. Auth/FAQ/confidentialité/règlement/site public sont scope-adjacent, pas audités visuellement; le changement de texte public du règlement doit être rattaché à la règle déjà approuvée, sans être présenté comme revue juridique. Aucun objectif indépendant mélangé n’est prouvé par le diff seul.
- Temp QA à exclure du commit sans suppression: `frontend/e2e/qa-docker-dashboard-final.temp.spec.ts` et `frontend/e2e/qa-viewer-reprise.temp.spec.ts`. Image non suivie `frontend/public/assets/brand/logos/Image ChatGPT 27 nov. 2026, 08_47_03.png` non référencée, garder locale et exclure jusqu’à usage établi.
- Limites: pas de rebuild, test ni recapture responsive; full Vitest r4 394/417 PASS, 17 FAIL, 6 SKIP. Diff-check des rapports Auditeur/QJ requis après cet addendum. Aucun commit/PR; le gate d’essai visuel propriétaire reste applicable.

### Addendum QJ-006 - revue Admin desktop 1440×900 sur digest e093 / 2026-11-29

- Cinq captures 1440×900 ouvertes indépendamment face aux références Admin exactes; hashes recalculés et consignés dans `reports/auditeur-admin-visual-20261129.md`.
- Verdict: corps de page Tirages, Boutique, Annonces, Signalements, Utilisateurs visuellement PASS limité, sans overflow/coupe; états à une ligne ou vides honnêtes. Toutes les cinq routes globalement `REWORK` à 1440 pour un défaut commun: le rail montre un lockup script violet néon, contre le mot-symbole blanc épais et swoosh violet discret dans les cinq maquettes. Le titre « Annonces et contenus » diffère de « Annonces » dans la référence, noté mais secondaire.
- Digest QA `sha256:e093014d38cd32c6cf981b721422bc9dd5366916109d90fa11dfc1c0ff70d2e5`. Aucun build, test, interaction ni revue responsive relancé. Les PASS des pages à 1280 et responsive déjà consignés ne sont pas remplacés par cette nouvelle résolution desktop.

### Addendum QJ-006 - requalification stricte Admin 1440×900 / 2026-11-29

- Le propriétaire précise que seule l'identité des logos/icônes officiels est exemptée; le texte, les données de fixture, les cartes/lignes et la composition doivent reprendre les maquettes. Cet addendum remplace pour les cinq captures e093 les anciens verdicts « PASS composition » et « NOT PROVEN ».
- Les références 1585×992 ont été réduites proportionnellement à 1440 px de large (`sips --resampleWidth 1440`, sortie 1440×901), puis recadrées d'un pixel en bas vers 1440×900. Aucune déformation non proportionnelle. Comparaison Swift/ImageIO sur 1 296 000 pixels, distance RGB L1, seuils bruts avant masque. Le masque exact des assets n'étant pas fourni, aucun taux ajusté après exclusion n'est affirmé.
- Verdicts stricts: `/admin/raffles`, `/admin/shop`, `/admin/announcements`, `/admin/moderation`, `/admin/users` **REWORK**. Les deltas bruts L1>30 sont respectivement 522 562, 583 297, 615 151, 591 529 et 641 740 pixels; les écarts non exemptés observés sont les contenus/densités, valeurs et textes différents. Annonces a en plus « Annonces et contenus » au lieu de « Annonces ». Fichier et preuve détaillée: `reports/auditeur-admin-visual-20261129.md`, section requalification stricte.
- Limite: aucune région d'exclusion logo/icônes n'a été inventée; les mesures comprennent ces zones. L'évaluation REWORK repose sur des différences visibles hors asset et non sur le score brut seul. Aucun audit responsive ni rebuild relancé.
- Relecture de structure Admin ajoutée au rapport canonique: Tirages, Boutique, Annonces, Signalements, Utilisateurs comparés chacun à leur propre maquette pour sections, champs, libellés, CTA et densité. Aucun screenshot Viewer n'a été utilisé comme référence. Annonces ressemble à une carte éditoriale au lieu de la table Admin de 12 entrées; Users montre des champs typés profil Viewer (points, participations, rôle VIEWER) au lieu des contrôles d'activation Admin. Tirages utilise une liste d'opérations API plutôt que la table de pilotage. Shop et Modération conservent davantage la structure Admin, mais leurs fixtures et champs/actions restent distincts des maquettes. Verdict structure REWORK sur les cinq. Le rendu seul ne prouve pas la réutilisation littérale d'un composant Viewer.

### Addendum QJ-011: attribution d’un build Dokploy en production / 2026-12-13

Le CI de la PR #645 est terminé avec 10/10 jobs réussis. La PR a été fusionnée vers `dev` à 12:08:48 UTC (squash `ca52745b4e7dfac8771cecb800f006e91a5bc39f`) et le checkout local a été fast-forwardé sur ce commit. Le rapport DevOps antérieur avait relevé que Dokploy suivait `dev` avec `Autodeploy / On Push`.

Le premier échantillon a démarré à 12:09:19 UTC. Les captures de processus suivantes ont relevé `next-build` entre 44 et 59 % CPU, `npm run build` et `docker-buildx`; l’une indique 32 secondes d’activité du processus. L’ascendance relevée était `MainThread` dans le conteneur Dokploy → shell → CLI Docker → `docker-compose`; son répertoire courant était `/etc/dokploy/compose/skuup-production-kzcpq7/code`. Une vérification SSH en lecture seule effectuée ensuite a trouvé sur le VPS le checkout Dokploy à `ca52745b4e7dfac8771cecb800f006e91a5bc39f`, exactement le commit de fusion de #645. Le conteneur frontend actif est `running`, image `skuup-production-kzcpq7-frontend`, digest `sha256:abd500851a3a4c35433e8069c5dae7d0ebfbcd8f4871fd034132718338413b3b`; il n’a pas de label de révision compilée. Le SHA confirme donc le checkout source présent, mais ne prouve pas seul l’événement webhook ni la révision exacte de l’image. Le front de production a ensuite été recréé; à 12:12:26 UTC, il était `Up` et `healthy`. Backend a brièvement été mesuré à 19,91 % puis à 0,02 % CPU; les autres conteneurs Skkup production étaient proches de zéro. Une exécution de migration restait `Exited (0)`, état attendu.

Après la fin du build, les relevés `vmstat` ont montré 56–88 % CPU idle, 1–11 % steal et `si/so` nuls; environ 1 Gio de swap restait utilisé, sans échanges soutenus sur cette fenêtre. Les GET publics post-build ont répondu HTTP 200: `hero-light-curves-generated-v1.webp` (139 986 octets) et `treasure-hero-integrated-shadow-v3.webp` (63 612 octets); la page d’accueil HTTP 200 référence les deux. Cette reconstruction a donc aussi rendu disponibles les assets WebP attendus.

QA, DevOps et l’auditeur attribuent indépendamment une part importante de cet épisode au rebuild Next/Docker, sans conclure que celui-ci explique toute la pointe. Le merge `dev` à 12:08:48, le checkout source VPS exactement égal à son SHA, l’exécution du build quelques secondes plus tard et la configuration `Autodeploy / On Push` indiquent fortement que l’intégration de #645 a déclenché le déploiement. Aucun journal webhook/Dokploy ni label d’image n’a confirmé séparément l’événement ou le SHA compilé; l’attribution du déclencheur reste donc très probable, non directement prouvée. Je n’ai pas demandé ni lancé de déploiement Dokploy; la fusion sur `dev` a néanmoins vraisemblablement déclenché l’autodéploiement existant. Ne plus intégrer de PR dans `dev` avant d’avoir clarifié avec le propriétaire la séparation entre intégration et production. Le CPU steal variable subsiste comme facteur de contention hôte possible; le plateau CPU historique avant ce déploiement reste non attribué.

#### Mesure VPS complémentaire — 2026-12-13 12:45 UTC

Trois relevés Docker espacés d’environ dix secondes ont montré `skkup-staging-xshjkn-backend-1` à 21,41–24,29 % CPU sur chaque intervalle. Le worker de cette stack a brièvement atteint 21,50 % dans l’instantané initial, puis était sous 0,1 % aux relevés suivants. Le backend de production a ponctuellement atteint 5,64 %, puis était sous 0,1 %; ses autres services, le frontend et Traefik étaient presque inactifs dans les relevés suivants. `docker top` n’a identifié qu’un processus `node-MainThread` dans chacun des backends ciblés, sans livrer de mesure instantanée significative. L’instantané système indiquait une charge moyenne de 2,17 sur un vCPU et environ 1 Gio de swap utilisée. Sur la série `vmstat`, l’idle variait de 25 à 85 %, le steal de 1 à 13 %; après le premier relevé, les échanges swap étaient nuls sauf un petit échange entrant ponctuel. Cette charge de staging persistante et le steal peuvent réduire la marge CPU disponible pour le site, mais n’expliquent pas le plateau historique ni sa durée. Les GET publics du même moment répondent 200: accueil 174 ms, les deux WebP 49 et 52 ms. Ces temps ponctuels ne prouvent pas l’absence de lenteur intermittente.

#### Archives sysstat et attribution des pointes CPU — 2026-12-13

Les archives `/var/log/sysstat/sa07` à `sa13` sont en UTC, sur un VPS à un seul vCPU. Les moyennes journalières complètes des 7–12 décembre indiquent environ 63–66 % idle et 2,8–5,2 % de steal; le 13 décembre partiel indique 63,13 % idle. Les pointes visibles dans les archives sont des intervalles isolés, non une saturation continue sur la journée: le 7 décembre à 19:00, CPU 99,75 % occupé, load average 1 min 27,76 et run queue 8; le 8 décembre à 13:10, 99,94 %, load 5,40 et run queue 16, puis à 16:20, 98,13 %, load 7,21 et run queue 7; le 10 décembre à 10:30, 99,80 %, load 8,74 et run queue 11, puis à 11:20, 99,92 %; le 12 décembre à 08:50, 95,99 % et load 7,97. Le steal sur ces intervalles allait d’environ 5 à 10 %.

Chaque pointe citée coïncide avec de forts échanges de swap, environ 292–527 pages entrantes/s et 406–511 pages sortantes/s, ainsi qu’un fort débit de pagination et des défauts de page majeurs dans les exemples du 8 et 10 décembre. La mémoire disponible mesurée à ces mêmes enregistrements restait entre 1,1 et 1,9 Gio; cela ne prouve donc pas un épuisement de RAM, même si le churn swap/page-in est important. `sar -x` n’est pas pris en charge par l’outil sysstat présent et aucune archive PID n’est disponible. Une mesure `pidstat` directe à 12:55 UTC montrait les processus Node staging et production proches de 0 % sur 10 secondes; les 21–24 % observés dans le backend staging `xshjkn` à 12:45 étaient donc transitoires. Conclusion: la saturation CPU est confirmée par épisodes, associée à des pics de run queue et de pagination/swap; la cause applicative précise de chaque épisode reste inconnue faute de suivi historique par processus. La pression sur le vCPU unique et les pointes de steal réduisent la marge pour la production, mais les GET publics mesurés à 12:45 étaient rapides et ne représentent pas les périodes de saturation.

### Addendum QJ-012 - refonte Mon compte Viewer / 2026-12-14

- Portée: page Viewer `/dashboard/compte`, édition sécurisée de l’e-mail/mot de passe dans une modale et statistiques à vie par compte authentifié.
- Sécurité: changement d’e-mail confirmé par lien à usage unique, mot de passe courant requis, adresse courante conservée jusqu’à confirmation; jeton haché et expiration de 24 h. Une contrainte SQL unique sur `lower(email)` prévient les collisions concurrentes. Son précontrôle échoue avec une erreur générique avant indexation si des doublons historiques existent; aucun compte réel ni donnée de production n’a été consulté.
- Mesures approuvées: temps et sessions validés, meilleure série, tickets, cartes à gratter obtenues/grattées, achats et filleuls. Pas de cumul de points ni de victoires.
- Vérifications: 41 tests backend dans un conteneur isolé sans réseau/base; 39 tests frontend ciblés; Playwright 9/9 avec fixtures. Build backend et frontend Docker PASS, migration locale appliquée, services healthy. Auditeur indépendant PASS.
- Responsive Chromium: 1920×953 et 768×1024 sans scroll global; 390×844, body/document à 844/844, contenu du layout défilable intérieurement, cartes sans chevauchement, bouton et modale cliquables/visibles. Les captures n’utilisent que des fixtures synthétiques.
- Preuves visuelles: `docs/quality/evidence/account-redesign-20261214/` (captures desktop, modal desktop, mobile et modal mobile). Les détails d’exécution des spécialistes sont résumés dans ce journal.
- Livraison: branche `feat/viewer-account-redesign-2026-12-14`; CI distante et fusion vers `dev` restent à vérifier. Aucune promotion vers `main`.

### Addendum QJ-013 - fond brique des pages d’authentification / 2026-12-15

- `/connexion` et `/inscription` réutilisent l’image brique versionnée de la vitrine avec un voile de contraste; le sélecteur CSS limite ce fond aux deux pages d’authentification. Aucun nouvel asset n’a été ajouté.
- Sur l’inscription, le message positif « Mot de passe conforme » et son équivalent anglais ont été retirés. Les cinq critères et leur état restent affichés.
- Vérifications locales: tests ciblés CSS et formulaire 26/26, typecheck frontend réussi, ESLint ciblé réussi avec Node 26 dans l’image QA isolée, build frontend Docker réussi.
- QA Chromium/Playwright sur le conteneur local habituel: `/connexion` et `/inscription` répondent 200 à 1440 × 1000; fond visible sur les deux; cinq critères validés après saisie locale; aucun message positif redondant, erreur JavaScript ou débordement constaté. Aucun formulaire n’a été soumis.
- Captures et rapports: `.codex/work-items/2026-12-15-auth-brick-background/proofs/` et `reports/`. La passe ne couvre pas d’autres tailles d’écran ni l’envoi réel d’une authentification.
- Première CI distante `49573298365`: 9 jobs réussis; le shard E2E 2/4 échoue avec 13 timeouts de `page.goto` attendant `networkidle`, avant ses assertions. Les erreurs répétées touchaient les specs vitrine et inscription.
- Correctif des tests: les specs de navigation utilisent `domcontentloaded` et gardent leurs assertions fonctionnelles; l’inscription attend ensuite `load` avant le premier clic pour éviter la course d’hydratation React observée sur desktop. Les deux specs passent 13/13 sur le conteneur local au port 3000. ESLint ciblé sur les fichiers TypeScript concernés réussit sous Node 26.
- Nouvelle CI de la PR #661: à relancer après le correctif; livraison vers `dev` toujours en attente.

### Addendum QJ-014 - parité typographique des lignes de cockpit Admin / 2026-12-15

- La mesure Playwright sur `/admin` a donné une cause précise: le sélecteur commun `[class*="kpi"] strong` ciblait aussi le titre du raccourci de tirage dans le cockpit, parce qu'un ancêtre contient « kpi » dans son nom. Il imposait 32 px au lieu des 16 px du token body. Le sous-libellé permettait aussi plusieurs lignes. Deux tailles fluides locales des lignes de table remplaçaient par ailleurs les tokens communs.
- Le sélecteur commun de valeurs KPI cible maintenant `.skuup-admin-kpi strong` et la classe dédiée Viewer conserve ses propres règles inchangées. Le cockpit utilise `--dashboard-type-body` et `--dashboard-font-size-body`; titre et sous-libellé de raccourci restent sur une ligne avec ellipsis. La règle locale `2.9rem` des lignes desktop cède la place au minimum partagé de `3.25rem`. Données, colonnes, destinations et permissions ne changent pas.
- Delta QA viewport 1920 × 953: une règle desktop de base gardait `flex: 1 1 0` et étirait une ligne à 151 px. Elle est remplacée sur toutes les largeurs desktop par `flex: 0 0 var(--dashboard-table-row-min-height)`; l'espace disponible reste dans la liste. Une assertion E2E vérifie le viewport 1920 × 953 après rebuild.
- Une assertion de contrat CSS couvre les tokens typographiques et l'absence de retour à la ligne expansif. La vérification navigateur locale/Playwright et les résultats des tests sont consignés dans `continuation-frontend.md` du work item courant après exécution.
