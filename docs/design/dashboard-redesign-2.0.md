# Dashboards premium 2.0

## Statut

`design-gate=verified` pour le périmètre Dashboard, après approbation owner des
références et revue indépendante PASS du 2026-11-21. La readiness globale MVP
reste `review`. L'exception scoped consignée dans le Goal limite l'implémentation
à l'UI et aux contrats existants; tout changement structurel rouvre les portes
concernées. Aucun composant produit n'est modifié par ce document.

[Maquettes Viewer approuvées](skkup-dashboard-references/README.md#maquettes-viewer-approuvées-le-20-novembre-2026) le 20 novembre 2026 pour les six pages secondaires.

## Décisions de cadrage confirmées — 2026-11-20

Ces décisions viennent de la demande du propriétaire et cadrent cette refonte.
Elles ne ferment pas la readiness globale et n'autorisent pas à elles seules
l'implémentation.

| Sujet | Décision confirmée | Limite |
| --- | --- | --- |
| Périmètre | Shell commun, accueil et pages secondaires des espaces Viewer et Admin; livraison par phases | Les rôles, permissions, données et fonctions existants sont conservés |
| Accueil sans scroll | `/dashboard` et `/admin` sans défilement de page aux références desktop 1280×900 et 1440×900; panneaux longs avec zone de défilement interne accessible | Page fluide et défilement vertical autorisé sur mobile, petit écran et fort zoom; aucun contenu ni contrôle ne doit être tronqué |
| Contenus | Création, consultation et modification en modal; les éditeurs complexes utilisent une modal plein écran et restent responsives | Suppression, publication et autres opérations à impact gardent une confirmation distincte et les permissions actuelles |
| Temps réel | Réutiliser les événements WebSocket existants; rattraper les données canoniques après reconnexion; repli de 30 s visible pour les domaines sans événement | Aucun événement ni contrat backend ajouté; cadence technique réversible; aucun compteur fictif |

## Périmètre réel et références approuvées

Les maquettes plein écran du dossier
[`skkup-dashboard-references`](skkup-dashboard-references/README.md) sont les
références visuelles approuvées. Elles fixent structure, densité et style; leurs
valeurs et contenus d'exemple ne sont jamais des données produit. La maquette
Admin d'accueil montre une modale ouverte uniquement pour illustrer la
modalité; l'accueil livré s'ouvre sans modale.

Les deux espaces partagent le shell et les règles de composition premium. La
navigation, les données et les actions restent propres au rôle. Le périmètre
est limité aux routes déjà présentes :

| Espace | Route | Fonction réelle et source de référence |
| --- | --- | --- |
| Viewer | `/dashboard` | Résumé, solde/série, activité, récompenses et participations; `TableauDeBord`, APIs `/me`, `/me/dashboard/summary`, `/me/raffle-tickets`, `/raffles`. |
| Viewer | `/dashboard/recompenses` | Cartes, gains et tickets; `CentreRecompenses`, APIs `/me`, `/me/scratch-cards`, `/me/raffle-tickets`. |
| Viewer | `/dashboard/boutique` | Catalogue, achats, révélation sur demande; `BoutiqueViewer`, APIs `/shop/items`, `/me/shop/purchases`. |
| Viewer | `/dashboard/tirages` | Liste, détails, participation et résultats; `ListeTirages`, API `/raffles` et résultat `/raffles/:id/result`. |
| Viewer | `/dashboard/reglement` | Règlement local complet, douze articles; aucune source REST. |
| Viewer | `/dashboard/extension` | Installation, code temporaire généré sur le site et appareils; APIs `/extension/pairing-token`, `/extension/pairings`. |
| Viewer | `/dashboard/compte` | Profil, solde/série, date d'inscription et changement de mot de passe; `/me`, `PATCH /auth/password`. |
| Admin | `/admin` | Résumé opérationnel fourni par `/admin/dashboard/summary`. |
| Admin | `/admin/raffles` | Gestion des tirages et historique; `/admin/raffles`, `/admin/raffles/:id/history` et mutations existantes. |
| Admin | `/admin/shop` | Articles, achats, stock et import de codes; `/admin/shop/items`, `/admin/shop/purchases` et mutations existantes. |
| Admin | `/admin/announcements` | Recherche, édition, publication, archivage/restauration et historique; `/admin/announcements`. |
| Admin | `/admin/moderation` | Alertes de fraude, détail et qualification; `/admin/fraud/flags` et mutations de statut. |
| Admin | `/admin/users` | Recherche, filtres, détail et état de compte; `/admin/users` et mutation de statut. |

Les alias ne créent pas d'écrans supplémentaires : `/dashboard/streams`
redirige vers `/dashboard`, `/dashboard/historique` vers `#history`,
`/dashboard/admin` vers `/admin`, et `/admin/lots` vers `/admin/shop`.
`/admin/audit/route.ts` est une route API, pas un écran. Aucun journal d'audit
n'est ajouté au site.

Les images approuvées représentent les pages et modales listées dans l'index
des références. Les six modales illustrées sont la base visuelle des parcours
complexes; les autres consultations/créations/modifications reprennent le même
système sans inventer de fonctionnalité. Les modales ne remplacent pas les
routes navigables.

### Règle de modal

Toute action de création, consultation détaillée ou modification ouvre une
modal nommée, avec contexte, validation de champs, erreurs, sauvegarde et
annulation. Pour les éditeurs longs, la modal s'étend à presque tout l'écran
desktop et devient plein écran sur les viewports étroits. Elle prend et rend le
focus, fonctionne au clavier, ferme par Échap lorsque l'action est sûre et garde
une confirmation séparée pour les mutations à impact. Les pages de consultation
et leurs URLs restent navigables directement.

### Contrat de fraîcheur des données

- Réutiliser les événements Socket.IO déjà définis; ne pas créer de nouveaux
  événements backend dans cette refonte. Un événement rafraîchit uniquement les
  sources qu'il représente, puis l'interface relit les données REST canoniques.
- À la déconnexion, conserver les dernières valeurs confirmées et afficher un
  statut de reconnexion ainsi que l'heure de dernière vérification REST. La
  connexion Socket.IO seule ne signifie pas que les données sont fraîches.
- À la reconnexion et au retour sur l'onglet, relire les sources de la route.
  Retirer le statut périmé seulement après succès; en cas d'échec, garder les
  données confirmées et proposer une reprise.
- Pour les sources sans événement, retenir un repli REST toutes les 30 secondes
  sur l'onglet visible, suspendu en arrière-plan et relancé au retour. Cette
  cadence est un défaut technique réversible. Éviter les appels simultanés.
  Aucun `POST`, `PATCH` ou `DELETE` n'est rejoué automatiquement.
- Ne jamais relire automatiquement un code d'achat révélé. Les mutations
  actualisent l'écran depuis la réponse serveur puis, si nécessaire, par REST.

| Route | Événements déjà définis | Rattrapage / repli REST |
| --- | --- | --- |
| `/dashboard` | `points:updated`, `streak:updated`, `scratch-card:unlocked`, `raffle:status`, `raffle:result` | Résumé, profil, cartes, tickets et tirages autorisés à la reconnexion; repli pour annonces et autres sources sans événement. |
| `/dashboard/recompenses` | Aucun abonnement de page actuel | Profil, cartes et tickets au focus/reconnexion; repli si visibles et autorisés. |
| `/dashboard/boutique` | Aucun événement boutique défini | Catalogue et achats au focus/reconnexion et repli; révélation sur action explicite uniquement. |
| `/dashboard/tirages` | `raffle:status`, `raffle:result` existent, sans abonnement de page actuel | Relecture au focus/reconnexion; ne pas réactiver les fonctions désactivées par ADR-018. |
| `/dashboard/reglement` | Aucun, document statique | Aucun polling ni appel réseau. |
| `/dashboard/extension` | `extension:pairings-updated` | Relecture des appareils à l'événement/reconnexion; ne pas régénérer automatiquement le code. |
| `/dashboard/compte` | Aucun abonnement de page actuel | Profil au focus/reconnexion et repli si affiché. |
| `/admin` | `users:count`, `raffle:status`, `raffle:result` | Relecture du résumé à l'événement/reconnexion; repli pour les sources sans événement. |
| `/admin/raffles` | `raffle:status`, `raffle:result` existent; certaines mutations manuelles n'émettent pas `raffle:status` | Relecture après mutation, focus et reconnexion; repli. |
| `/admin/shop`, `/admin/announcements`, `/admin/moderation`, `/admin/users` | Aucun événement dédié | Relecture après mutation, focus, reconnexion et repli; `users:count` ne remplace pas la liste utilisateur. |

Cette matrice décrit le comportement cible, pas une preuve de fonctionnement
actuel. Les événements sont dans `frontend/src/lib/temps-reel.ts`; les
abonnements et endpoints existants sont cartographiés dans le rapport de
référence du work item. Les erreurs 401/403 gardent les règles de session et
permissions actuelles.

### Application d'ADR-018

Tant que la validation juridique écrite n'est pas acquise, aucune action
publique de hasard ou de grattage ne doit être déclenchée par les accueils :

- masquer ou désactiver les CTA de grattage et de participation; ne pas appeler
  les mutations correspondantes;
- remplacer leurs panneaux par un état neutre, sans compteurs fictifs; montrer
  les métriques personnelles de tickets seulement si l'API les confirme;
- les cartes déjà détenues peuvent apparaître comme inventaire, sans action de
  grattage;
- n'afficher en boutique que les récompenses garanties autorisées; aucun ticket
  de tirage ou avantage aléatoire achetable avec des points;
- résultats privés par défaut; aucune donnée d'un autre participant ajoutée.

## Améliorations complémentaires proposées

Ces idées ne sont pas encore approuvées et ne doivent pas élargir la première
phase sans décision du propriétaire.

1. **Action suivante contextualisée** : une seule recommandation visible par
   espace, calculée à partir d'un état métier vérifiable, avec explication
   courte de sa priorité.
2. **Palette de recherche Admin** : rechercher rapidement une section, un
   utilisateur ou un contenu uniquement dans les résultats permis par les
   garde-fous existants; accès clavier et raccourci documenté.
3. **Filtres mémorisés** : retrouver les filtres de listes Admin les plus
   utilisés sans modifier les droits ni les résultats serveur.
4. **État de fraîcheur partagé** : afficher « en direct », « reconnexion » ou
   « dernière mise à jour » de façon homogène au lieu d'un spinner permanent.

Le choix recommandé pour la première phase est l'action contextuelle et l'état
de fraîcheur. La palette de recherche et les filtres mémorisés peuvent suivre
après la refonte de base.

## Critères d'acceptation de la cible

- À 1280×900 et 1440×900, `/dashboard` et `/admin` ne créent pas de défilement
  vertical du document après chargement; les données longues défilent seulement
  dans des régions nommées et utilisables au clavier.
- À 320, 390 et 768 CSS px, les pages secondaires restent fluides, sans
  débordement horizontal du document ni action masquée; les modals complexes
  passent en plein écran.
- À 1024×768, à 200 % de zoom et en reflow à 400 %, le contenu reste accessible;
  un défilement de page peut apparaître si nécessaire à la lisibilité.
- Chaque type de contenu a un parcours create/read/update en modal, états
  loading/vide/erreur/succès, validation, permission, annulation et confirmation
  lorsque l'action est à impact.
- En QA à deux sessions synthétiques, les événements supportés actualisent le
  panneau sans reload, sans doublon et avec un délai cible inférieur à 2 s après
  réception; les tests couvrent connexion perdue, reconnexion et rattrapage REST.
- Aucun endpoint, calcul de points, règle de tirage, permission ou donnée
  sensible ne change sans décision et preuve distinctes.

## Phases de réalisation proposées

1. **Geler le design** : terminé. Références, routes/actions/données, ADR-018,
   modales, règles responsive et matrice temps réel relus indépendamment; gate
   Dashboard `verified` le 2026-11-21.
2. **Socle partagé et accueils** : shell, états, modals, fraîcheur live, puis
   Viewer et Admin desktop/mobile.
3. **Pages secondaires** : migration par domaines et parcours CRUD, sans changer
   les contrats métier ou la séparation Viewer/Admin.
4. **Recette et livraison** : tests navigateur, clavier/focus, responsive/zoom,
   événements en deux sessions, revue indépendante et PR unique vers `dev`.

Pour ce work item, l'implémentation est conditionnée à la validation du gate
Dashboard : références approuvées, cartographie des routes réelles, traitement
ADR-018, règles responsive et modales, matrice de fraîcheur, puis revue
indépendante `PASS`. Ce gate ciblé ne modifie pas et ne clôt pas la readiness
globale MVP, qui conserve son statut propre dans
[`design-readiness.md`](design-readiness.md). Aucun changement d'architecture,
de contrat API ou de données n'est inclus dans cette refonte; tout besoin
structurel nouveau rouvrira les portes globales applicables.

## Audit de l'existant

Le rapport indépendant [90-audit-dashboards-ux.md](../audits/90-audit-dashboards-ux.md) constitue la preuve de référence pour l'existant viewer/admin. Il confirme les problèmes de hiérarchie, surfaces vides, densité admin et états sans action; il alimente la cible 2.0 mais ne vaut pas relecture de cette nouvelle cible.

| Zone | Entrée actuelle | Limite constatée | Décision 2.0 |
| --- | --- | --- | --- |
| Viewer | `DashboardSas`, `NavigationDashboard`, `TableauDeBord` | shell et navigation partagés à simplifier; trop de responsabilités concentrées dans le dashboard | shell applicatif avec navigation contextuelle, résumé prioritaire et modules indépendants |
| Compte | `MenuCompteDashboard` | actions de compte mélangées à la navigation | menu compte secondaire, accessible depuis le shell, sans prendre la place de la navigation principale |
| Admin | `AdminSas`, `NavigationAdmin`, `frontend/src/app/admin/page.tsx` | back-office dense et multi-domaines | cockpit admin avec vue d'ensemble, tâches urgentes et sections séparées |
| Mobile | tests Playwright responsive | absence de preuve sur une navigation 2.0 dédiée | navigation compacte persistante, actions principales toujours accessibles |
| États | composants et tests unitaires dispersés | états non décrits dans une architecture commune | contrat d'état partagé pour loading, vide, erreur, succès, permissions et reprise |

## Architecture des écrans

La navigation comprend uniquement les routes réelles du tableau « Périmètre
réel et références approuvées ». Les redirections restent des redirections.
Aucune section streams autonome, FAQ, paramètres ou catalogue média n'est
introduite par cette refonte. Chaque écran reprend la maquette approuvée
correspondante et conserve ses fonctionnalités, contrats et permissions.

## Principes premium

- Hiérarchie visuelle nette : une action principale par écran, informations secondaires regroupées.
- Densité maîtrisée : respiration, alignements et regroupement par tâche plutôt qu'une accumulation de cartes.
- Identité Skkup : surfaces profondes, accent violet contrôlé, contrastes lisibles et profondeur discrète.
- Feedback explicite : chaque action affiche son état, sa conséquence et une reprise possible.
- Pas de décoration qui concurrence les données, les actions ou les messages d'erreur.
- Même vocabulaire et mêmes composants pour viewer et admin, avec des niveaux de permission distincts.

## Système visuel et composants 2.0

### Tokens de référence

| Famille | Règle premium | Usage |
| --- | --- | --- |
| Surface | fond profond, surface élevée et surface interactive; une seule élévation dominante par zone | shell, sections et panneaux |
| Accent | violet Skkup réservé aux actions, progression et focus; rouge uniquement aux erreurs | CTA, progression, alertes |
| Texte | contraste fort pour le contenu, contraste moyen pour le contexte, jamais le contraste faible pour une action | titres, données, aides |
| Rayon | grand rayon pour les panneaux, moyen pour les contrôles, petit pour les badges | cartes, boutons, statuts |
| Espacement | grille régulière et rythme constant; aucune carte ne doit être isolée sans relation | layout et densité |
| Motion | transitions courtes et non nécessaires à la compréhension; réduction effective avec `prefers-reduced-motion` | feedback et navigation |

### Valeurs de première référence

| Token | Valeur | Usage |
| --- | --- | --- |
| `surface.canvas` | `#100D2B` | fond général |
| `surface.panel` | `#191344` | panneau principal |
| `surface.elevated` | `#24195A` | zone élevée unique |
| `accent.primary` | `#B84DFF` | CTA, progression et focus |
| `accent.secondary` | `#6E5BFF` | liens et action secondaire |
| `text.strong` | `#F8F7FF` | titres et données |
| `text.muted` | `#C8C4E6` | contexte et aide |
| `status.error` | `#FF6B7A` | erreur avec icône et texte |
| `space.1` à `space.6` | `4, 8, 12, 16, 24, 32px` | rythme de grille |
| `radius.control / panel` | `12px / 24px` | contrôles / panneaux |
| `motion.fast / standard` | `120ms / 200ms ease-out` | feedback; supprimé avec reduced motion |

Mesure de contraste relative effectuée sur les couples de tokens et les styles rendus du prototype : `text.strong / surface.canvas` **17,71:1**, `text.muted / surface.canvas` **11,21:1**, `accent.primary / surface.canvas` **4,97:1**, `text.strong / surface.panel` **16,21:1** et `text.muted / surface.panel` **10,26:1**. La suite ciblée calcule aussi les ratios du texte, des bordures, des états, du focus et de la variante désactivée sur les styles effectivement rendus.

### Composants

- `DashboardShell` : navigation contextuelle, titre, zone d'action et contenu; aucune barre globale héritée.
- `MetricCluster` : 2 à 4 indicateurs liés, avec valeur, évolution, contexte et état de chargement.
- `PrimaryAction` : une action dominante par écran, libellé verbal et état désactivé explicite.
- `TaskCard` : tâche ou prochaine action, priorité, état, échéance éventuelle et raccourci.
- `DataPanel` : tableau ou liste avec filtres, pagination, état vide et erreur cohérents.
- `StatusBanner` : succès, information, warning ou erreur avec rôle accessible et action de reprise.
- `ContextNav` : navigation viewer/admin adaptée au breakpoint, active visible et clavier complet.
- `ConfirmDialog` : confirmation des actions à impact, justification et annulation toujours disponibles.

Chaque composant doit proposer une variante loading, vide, erreur, disabled et focus. Les variantes admin ne doivent pas exposer une donnée ou une action hors permission.

Les retours de succès et d’erreur des actions Viewer et Admin sont également
présentés dans une popup accessible, avec un hôte unique persistant, une file
ordonnée et des rôles live adaptés (`status` pour le succès, `alert` pour
l’erreur). Les contrôles de reprise et les formulaires restent dans leur
contexte; une popup ne remplace ni le dialogue ouvert ni les données saisies.

## Contrat des écrans

Chaque écran doit définir : titre et contexte, action principale, navigation locale éventuelle, état loading, état vide, erreur récupérable, erreur bloquante, succès, permission insuffisante, contenu responsive et ordre clavier.

## Routes et actions prioritaires

Les routes, composants et fonctions réels sont recensés dans le tableau
« Périmètre réel et références approuvées ». Chaque maquette est rapprochée de
son composant et de sa source avant intégration. Les actions ne sont affichées
que si elles existent dans le code et sont autorisées pour le rôle et l'état
métier courants.

## États d'interface 2.0

| État | Contenu obligatoire | Comportement |
| --- | --- | --- |
| Loading | squelette ou zone contextualisée | conserver la structure et l'action principale |
| Vide | explication, raison et prochaine action | ne jamais afficher une carte vide sans contexte |
| Erreur récupérable | popup globale compréhensible et action de reprise locale | conserver les données confirmées et limiter les retries; ne pas répéter le message dans le bloc ou dialogue |
| Erreur bloquante | impact et étape suivante | empêcher l'action incohérente et préserver l'audit |
| Succès | popup accessible, résultat métier conservé dans le contenu | un seul message de succès visible; préserver résultat et prochaine action |
| Permission insuffisante | refus expliqué sans fuite de données | retour vers une zone autorisée |
| Session expirée | reconnexion claire, état sûr conservé | aucun crédit ni écriture protégée sans session |
| Responsive compact | priorité aux données et à l'action principale | navigation condensée, tableaux transformés sans perte |

## Matrice des états par familles d'écrans

| Espace | Famille | Loading | Vide / erreur | Action |
| --- | --- | --- | --- | --- |
| Viewer | Accueil | Résumé réel en chargement | État neutre conforme à ADR-018; reprise réseau ou session | CTA autorisé selon ADR-018 |
| Viewer | Récompenses, boutique, tirages | Données contractuelles | État vide explicite, erreur récupérable | Action disponible selon ADR-018; aucune écriture automatique |
| Viewer | Règlement, extension, compte | Document ou profil réel | Erreur récupérable; vide seulement si le contrat le permet | Lecture, génération de code ou modification existante |
| Admin | Accueil | Résumé de l'API | Aucune tâche en attente ou erreur récupérable | Lien vers route existante et autorisée |
| Admin | Tirages, boutique, annonces | Listes de l'API | Aucun élément ou erreur récupérable | Création/consultation/modification en modal |
| Admin | Modération, utilisateurs | Résultats filtrés de l'API | Aucun résultat ou erreur récupérable sans perte de contexte | Détail/modification en modal selon permission |

Chaque écran conserve les états loading, vide, erreur, succès et permission
insuffisante pertinents. Une erreur ne devient jamais une liste vide; les
valeurs précédemment confirmées restent visibles lorsque leur actualisation
échoue.

## Responsive et accessibilité à valider

| Dimension | Règle de conception | Preuve attendue avant implémentation |
| --- | --- | --- |
| Breakpoints | desktop conserve la navigation contextuelle; tablette compacte le shell si nécessaire; mobile empile le contenu et garde actions et contexte accessibles | vérifier aux largeurs QA; les maquettes approuvées sont les références desktop |
| Navigation clavier | ordre de tabulation suit le parcours visuel; focus toujours visible; aucun piège dans les dialogues | test clavier Playwright sur chaque shell |
| Lecteur d'écran | titres hiérarchisés, landmarks, nom accessible pour chaque action, annonces d'état non redondantes | audit automatisé complété par parcours manuel |
| Contraste | texte, contrôles, focus et états d'erreur respectent le niveau AA; la couleur ne porte jamais seule l'information | mesure des tokens finaux et rapport d'audit |
| Mouvement | animation non indispensable; `prefers-reduced-motion: reduce` supprime transitions et effets non essentiels | test avec préférence réduite activée |
| Tableaux et listes | sur mobile, chaque ligne devient une carte contextualisée si nécessaire; aucun champ ou action n'est tronqué silencieusement | test de contenu long et navigation clavier |

Règles de composition : les deux accueils restent sans scroll de page sur
desktop cible; les pages liste/détail sont côte à côte quand la référence
l'établit, puis empilées avec retour sur mobile. Le règlement et le compte
s'empilent naturellement. Les tableaux denses deviennent des cartes sans perte
de champs ou d'actions. Les modales complexes deviennent plein écran sur
viewport étroit (seuil technique proposé : 768 px), avec commandes accessibles
et corps défilant.

Ces règles sont les critères de conception retenus. Les contrôles automatisés de structure, responsive et clavier de l'implémentation sont passés; la revue visuelle indépendante et la vérification manuelle des contrastes restent des contrôles de clôture.

### Extension demandée — typographie responsive du cockpit admin (2026-10-23)

La demande produit est de faire varier la taille des titres et des textes dans
les blocs du cockpit admin selon la largeur d'écran. Le périmètre de cette
extension est limité à `/admin`; le dashboard viewer reste la référence et ses
tailles ne changent pas.

- Utiliser des tailles relatives et une échelle fluide bornée (`clamp()`) :
  titre de page de `1.5rem` à `1.9rem`, titre de panneau de `1rem` à
  `1.125rem`, et valeur KPI de `1.75rem` à `2.25rem`. Les tailles doivent
  augmenter progressivement avec la largeur, sans saut visuel aux
  breakpoints.
- Garder un plancher de `0.875rem` pour le texte courant et de `0.75rem` pour
  les métadonnées, petits libellés et commandes denses. Ne pas réduire ces
  rôles sous leur plancher mobile; respecter également l'agrandissement de
  police demandé par le navigateur ou le système.
- Laisser les textes longs revenir à la ligne. Ne pas fixer une hauteur de
  ligne qui coupe le texte ni masquer par ellipsis une information métier ou
  une action.
- Vérifier les tailles calculées, le reflow, les chevauchements et le contenu
  long aux largeurs 320, 390, 768, 1280 et 1440 CSS px; vérifier aussi le zoom
  navigateur à 200 % et le reflow à 400 % depuis un viewport de 1280 CSS px
  (soit 320 CSS px). Seules les surfaces de données explicitement
  bidimensionnelles peuvent défiler horizontalement; la page entière ne doit
  pas déborder.

Cette décision scoped complète les critères responsives DASH-V3 pour la
typographie du cockpit. Elle ne modifie pas le statut `Status: review` de la
readiness globale et ne vaut pas approbation du MVP.

### Blocs de dashboard à hauteur stable et défilement interne (2026-10-23)

Les blocs de contenu des dashboards viewer et admin gardent une hauteur bornée
qui ne dépend pas du nombre de lignes chargées. Leur titre et leurs actions
restent visibles; quand la liste ou le tableau dépasse la zone disponible, le
contenu défile à l'intérieur avec la scrollbar violette déjà utilisée par
l'activité récente du viewer. La hauteur peut s'adapter aux breakpoints, mais
ne doit pas croître avec la quantité de données. Le défilement horizontal reste
réservé aux tableaux larges, dans leur propre zone. Les blocs vides et les
chargements gardent une présentation compacte et utilisable.

## Preuve de baseline existante

La baseline historique Playwright existante a été exécutée le 3 octobre 2026 sur les projets `desktop` et `mobile` : **12 tests réussis**. Elle couvre l'absence de débordement horizontal, la présence d'un contenu principal et les alternatives textuelles publiques. La suite Vitest frontend a également réussi : **25 fichiers et 93 tests**; `npm run lint` réussit également.

Une inspection visuelle en lecture seule de `https://skkup.fr/dashboard` le 3 octobre 2026 confirme l'état actuellement déployé depuis `dev` : header global persistant avec menu de compte, hero occupant la première zone, trois métriques sans action principale, cartes « Série de visites », « Annonces » et « Loterie en cours », puis plusieurs états vides pour récompenses, historique et tickets. Cette observation confirme le besoin de `DashboardShell`, d'une prochaine action explicite et d'états vides contextualisés dans DASH-V3 ; elle ne constitue pas une validation de la livraison vers `dev`.

La route admin déployée depuis `dev` a également été inspectée en lecture seule : le hero expose cinq cartes de navigation, les filtres de pilotage occupent une zone autonome, puis une longue page enchaîne sponsors, signalements, contenus éditoriaux, annonces, tirages et configuration des streams. Cette structure confirme la nécessité du cockpit admin et de sections séparées définis plus haut; elle ne constitue pas une validation de l'implémentation DASH-V3.

Cette preuve établit une baseline de non-régression pour l'existant. Elle ne valide pas encore les composants, tokens, états ni la navigation de la cible DASH-V3; les contrôles devront être rejoués après implémentation de la refonte.

Le test ciblé `frontend/e2e/dashboard-v3-prototype.spec.ts` a réussi **12/12** sur les projets desktop et mobile. Il vérifie les largeurs 320, 768 et 1280 px, l'absence de débordement, les écrans secondaires, les états accessibles, le focus clavier, les tokens de contraste et `prefers-reduced-motion` sur la maquette HTML.

La validation de l'implémentation Next.js est désormais couverte par `frontend/e2e/responsive-accessibility.spec.ts` : **14/14** sur desktop et mobile, avec interception e2e déterministe des endpoints pour rendre les shells viewer et admin authentifiés. Le scénario vérifie le shell premium rendu, le responsive, reduced-motion, un landmark principal, les noms accessibles, le contraste du titre principal avec le fond, les contrôles clavier initiaux et le dialogue d'annonce avec focus et `Escape`. Cette preuve ne remplace pas encore une revue lecteur d'écran indépendante, une mesure exhaustive des surfaces/états de contraste, ni la PR vers `dev`.

Une capture locale Playwright de la branche DASH-V3 a été effectuée le 3 octobre 2026 à 1280 × 900 px avec préférence `prefers-reduced-motion: reduce` et session e2e simulée. Le viewer rend la navigation latérale, le résumé de progression, les panneaux d'annonces/loterie/récompenses et les historiques sans header global. L'admin rend la navigation de domaine, le cockpit à quatre KPI, l'action prioritaire, la modération, l'édition de contenu, les formulaires de tirage/annonce et le catalogue streams. Les états vides sont contextualisés et aucune erreur console ne subsiste après correction de la fixture éditoriale. Cette capture valide la cohérence structurelle rendue; elle ne remplace pas la revue indépendante des contrastes, du lecteur d'écran et des dialogues.

Les artefacts PNG correspondants sont versionnés pour les largeurs desktop, tablette et mobile : [viewer 1280](evidence/dashboard-viewer-1280.png), [viewer 768](evidence/dashboard-viewer-768.png), [viewer 320](evidence/dashboard-viewer-320.png), [admin 1280](evidence/dashboard-admin-1280.png), [admin 768](evidence/dashboard-admin-768.png) et [admin 320](evidence/dashboard-admin-320.png). Ils proviennent du rendu local de la branche courante, avec session e2e simulée, et ne représentent pas le déploiement public depuis `dev`.

## Suivi post-implémentation

- comparer visuellement les shells viewer et admin rendus aux wireframes desktop/mobile;
- compléter les contenus admin et les états métier non représentés par le jeu e2e minimal;
- effectuer la vérification manuelle contraste, lecteur d'écran et dialogues;
- faire relire ces preuves par un auditeur distinct avant la PR vers `dev`.

## Plan de migration frontend

| Étape | Cible | Source actuelle | Preuve de sortie |
| --- | --- | --- | --- |
| 1 | extraire `DashboardShell` et `ContextNav` | `NavigationDashboard`, `NavigationAdmin`, `MenuCompteDashboard` | réalisé : rendu viewer/admin sans header global et navigation contextuelle |
| 2 | composer les blocs de synthèse | `TableauDeBord`, cartes de statistiques et progression | réalisé : cockpit admin et résumé viewer structurés par tâche |
| 3 | normaliser les panneaux et états | listes, historiques, tirages et composants d'erreur existants | réalisé : états loading/vide/erreur/succès présents; revue métier restante |
| 4 | migrer les écrans viewer | `frontend/src/app/dashboard` | réalisé : shell viewer responsive et tests authentifiés |
| 5 | migrer le cockpit admin | `frontend/src/app/admin` et navigation admin | réalisé : permissions conservées, cockpit et sections contextualisées |
| 6 | rejouer et compléter les tests | `frontend/e2e/responsive-accessibility.spec.ts` et tests composants | réalisé : 93 tests unitaires et 14 e2e desktop/mobile; captures responsive versionnées; audit manuel restant |

Chaque étape doit rester réversible et conserver les contrats métier existants. Aucun endpoint, calcul de points ou contrôle de permission ne doit être modifié par la refonte visuelle.

---
last_updated: 2026-11-21
---
