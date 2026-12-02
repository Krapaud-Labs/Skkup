---
last_updated: 2026-12-02
owner: Mickael MUR
status: owner-supplied-neon-v1
work_item: UI-ICON-001 (#450)
---

# Icônes Skkup: spécification propriétaire, audit et règles de contraste

## Source de référence et rendu accepté

État courant au 2026-12-02: le lot propriétaire néon V1 remplace les anciennes
icônes dashboard lorsque le motif sémantique correspondant est fourni. Ses 53
PNG contiennent 52 icônes, copiées sans retouche dans
`frontend/public/assets/dashboard/icons/`, et `points.png`, volontairement
exclu et conservé inchangé. La série emploie le glyphe V1 `trendingUp`, et les accents ainsi que la FAQ
utilisent `activity`. Aucun PNG flamme ou éclat n’est conservé. Les boutons
favoris de `/streams` gardent leur état accessible sans ornement PNG, car le lot
ne comporte pas de cœur. Le registre conserve les aliases métier
et associe les contrôles génériques (chevrons, plus, fermeture, information,
édition et avertissement) aux glyphes V1. La page Extension utilise ses deux
illustrations fournies séparément. Les données de capture, logos et cartes
Classic/Premium ne sont pas modifiés.

La grille initiale documente le pack historique de 29 pictogrammes de
`frontend/assets/icons/ui/`. Le 2026-11-19, 28 entrées du registre ont reçu des
sources fournies par le propriétaire: 14 du premier lot remplacent des entrées,
`free` est ajouté, et 13 du second lot remplacent les entrées restantes jugées
correspondantes. Un check du second lot n’est pas installé car il est redondant.
La pièce `Monnaie_fond_transparent.png` remplace également le PNG `points`.
Le 2026-11-20, le sac `logo_14.png` est ajouté comme pictogramme `shop` pour les
liens Boutique Viewer et Admin, copié sans retouche dans `icons/ui/shop.png`.
Les couleurs, dimensions et alpha sont conservés sans recoloration ni recadrage.
`gift` et `chevronDown` gardent leur rendu neutre blanc/argent depuis le
2026-11-09, faute de source correspondante. Cette intégration ne modifie
pas les logos de marque/plateformes ni les illustrations séparées. Le S reste
intégré dans `points.png`; aucun calque de marque n'est ajouté. Les fonds et
bordures des composants restent ceux de l'interface et sont décrits séparément.

![Référence propriétaire des 29 pictogrammes Skkup](ui-icon-style-owner-reference.png)

La planche initiale reste une référence historique des formes antérieures.
Au 2026-11-20, le pack runtime contenait 31 PNG RGBA transparents. Ce relevé est
historique et a été remplacé par le lot V1 le 2026-12-02. Le pack neutre
antérieur est archivé dans
`../archive/design/ui-icons-before-neutral-2026-11-09.tar.gz`.

Exception propriétaire pour le glyphe `points`: la pièce
`Monnaie_fond_transparent.png` fournie le 2026-11-19 est copiée sans retouche,
avec le S conservé dans la pièce et aucun calque ajouté. Le fichier runtime est
`frontend/assets/icons/ui/points.png`, RGBA 1254 × 1254 px, SHA-256
`24a670d71339bb3c98216fc55b4c710c65c7a33eff69b58f745470bd699e2886`. Le
registre garde le nom stable `points`; `SkkupIcon` rend ce PNG comme une seule
image, sans composite.

## Recoloration neutre reproductible

`frontend/scripts/recolor-ui-icons-neutral.mjs` documente le traitement
historique des 29 fichiers depuis
le registre `SkkupIcon`, vérifie les sources RGBA 1254 × 1254 et calcule la
luminance Rec.709 avec les coefficients entiers 2126/7152/722. Le niveau obtenu
est projeté linéairement sur 64–255 puis écrit dans R, G et B; l’octet alpha
est copié sans modification. Le script écrit et vérifie les remplacements dans
un répertoire de sortie distinct, jamais dans `frontend/assets/icons/ui/`.
Le rendu passe donc du métal clair au blanc tout en gardant des ombres argentées.
Les originaux byte-identiques sont conservés hors du répertoire servi dans
`../archive/design/ui-icons-before-neutral-2026-11-09.tar.gz`.

## Audit navigateur Docker

L'audit a été réalisé sur l'instance Docker locale authentifiée, checkout
`test/ui-icon-001-docker-live`, HEAD
`3c856b062782092091c9f03b8505ba79193b61ae`. Les 26 routes App Router ont été
ouvertes pour relever les usages visibles et les états chargés. Deux captures
authentifiées sont conservées: `/dashboard` et `/admin`. Les dimensions DOM et
styles calculés ont été relevés sur ces deux routes; les autres routes sont
répertoriées avec leurs états et occurrences, mais leurs mesures calculées ne
sont pas disponibles dans cette passe. Les états de menus, notifications,
modales et certains contrôles conditionnels ne sont pas tous ouverts.

Fonds mesurés dans le navigateur:

| Emplacement rendu | Fond calculé | Bordure ou accent du composant observé |
|---|---|---|
| Shell admin | `rgb(6, 20, 45)` avec halo radial bleu nuit | Liserés bleus du shell |
| Overview viewer | Dégradé `rgba(25, 23, 74, .96)` vers `rgba(13, 30, 65, .96)` | Bordure cyan `rgba(98, 217, 255, .2)` |
| KPI viewer | `rgba(7, 24, 55, .45)` composé sur le panneau parent | Bordure bleue `rgba(75, 139, 219, .34)` |
| Carte à gratter viewer | Dégradé `rgba(10, 30, 67, .98)` vers `rgba(8, 22, 49, .98)` | Bordure bleue `rgba(42, 107, 183, .42)` |
| KPI admin | Dégradé `rgba(16, 36, 59, .98)` vers `rgba(9, 22, 39, .98)` | Pas de filtre CSS sur les PNG |
| Navigation sélectionnée | Tuile violet/fuchsia visible sur la capture; mesure computed par icône non conservée | Accent rose/violet |
| Vignettes de stream et images distantes | Média variable, non échantillonné par pixel pour chaque carte | Photo ou miniature variable |

Les ratios de contraste calculés dans le rapport QA concernent le texte blanc et
gris, pas les PNG multicolores. La visibilité ci-dessus est une revue visuelle,
pas un ratio WCAG attribué aux icônes. Les valeurs de fond et de bordure du
tableau décrivent l'interface mesurée; elles ne décrivent pas les couleurs des
PNG. Le code du registre rend une seule image pour chaque entrée et n'ajoute
pas de calque S.

Documents suivis sur les dimensions, usages et sources des médias: [assets dashboard V3](dashboard-v3-assets.md) et [inventaire des médias](media-inventory.md).

## QA responsive actuelle — 2026-10-26

Dans Docker avec une fixture authentifiée mockée, les contrôles responsive ont
réussi sur 29/29 vérifications aux largeurs 390, 767, 768 et 1280 px. Les
tests ciblés ont passé 105 tests; 6 tests ont été ignorés. Les captures
ci-dessous proviennent de cette fixture mockée et ne représentent pas une
session de production.

- Viewer à 390 px: [capture](ui-icon-style-qa-evidence/ui-icon-001-viewer-390.png).
- Admin à 390 px: [capture](ui-icon-style-qa-evidence/ui-icon-001-admin-390.png).
- Viewer à 1280 px: [capture](ui-icon-style-qa-evidence/ui-icon-001-viewer-1280.png).
- Admin à 1280 px: [capture](ui-icon-style-qa-evidence/ui-icon-001-admin-1280.png).

## Pack courant et usages du registre

Le registre runtime utilise les 52 PNG du lot V1; seul `points.png` reste à part.
Les anciens PNG fonctionnels remplacés ont été supprimés; `frontend/public/assets/icons/ui/`
ne contient plus que `points.png`.
Le bouton favori de `/streams` conserve son accessibilité sans image décorative. Les nouveaux assets ne
sont pas recolorés ni recadrés. La planche initiale décrit les formes
antérieures; le mapping ci-dessous décrit les fonctions actuellement utilisées.

| Position | Nom du registre | Usages/pages constatés dans le code et les routes |
|---|---|---|
| R1C1 | `analytics` | Navigation viewer/admin, vue d'ensemble |
| R1C2 | `streams` | Navigation et `/streams`, `/dashboard/streams`, états vides; triangle Play blanc/argent |
| R1C3 | `draws` | Navigation, `/tirages`, `/dashboard/tirages`, cockpit admin |
| R1C4 | `extension` | Navigation et `/dashboard/extension`, jumelage |
| R1C5 | `rules` | Navigation et accès au règlement |
| R2C1 | `audit` | Icône conservée au registre historique, non exposée dans les routes actuelles |
| R2C2 | `arrow` | CTA, transitions et actions de navigation |
| R2C3 | `users` | Navigation et `/admin/users`, participations |
| R2C4 | `gift` | Navigation, lots, récompenses et états vides |
| R2C5 | `megaphone` | Navigation, annonces, cockpit admin |
| — | `shop` | Liens Boutique Viewer (`/dashboard/boutique`) et Admin (`/admin/shop`) |
| R3C1 | `flag` | Signalements du cockpit admin |
| R3C2 | `trophy` | Gagnant, résultat et participations aux tirages |
| R3C3 | `shield` | Sécurité, modération et navigation admin |
| R3C4 | `check` | Confirmation et état terminé |
| R3C5 | `eye` | Accès viewer et visionnage |
| R4C1 | `points` | Solde topbar, KPI points, transactions |
| R4C2 | `chevronDown` | Menu compte et sélecteurs |
| R4C3 | `timer` | Durée et échéance sur tirages |
| R4C4 | `bell` | Barre de navigation et notifications |
| R4C5 | `scratchCard` | Cartes à gratter et historique d'activité |
| R5C1 | `ticket` | Tickets de tirage, panneau KPI et résumé |
| R5C2 | `flame` | Ancien pictogramme de série, retiré en 2026-12-02 au profit de `trendingUp` |
| R5C3 | `close` | Fermeture de dialogue et formulaire |
| R5C4 | `favoriteHeart` | Ancien ornement PNG du favori, retiré en 2026-12-02 |
| R5C5 | `favoriteHeartActive` | Ancien ornement PNG du favori, retiré en 2026-12-02 |
| R6C1 | `statusPending` | État en attente/non validé |
| R6C2 | `warning` | Signalement/avertissement admin |
| R6C3 | `sparkle` | Ancien glyphe décoratif, remplacé par `activity` en 2026-12-02 |
| R6C4 | `arrowUpRight` | CTA d’installation de l’extension et lien externe dans la page tirages admin |
| R6C5 | `free` | Quatrième indicateur de confiance sur la page d'accueil |
### Illustrations métier, hors grille des pictogrammes

Le registre contient aussi `extensionIllustration` et le `ticketIllustration`
réutilisé. `rewardIllustration` et son PNG dédié ont été retirés du runtime le
2026-11-03, car aucun composant ne les utilisait; l’interface récompenses garde
le pictogramme compact `scratchCard`. Le KPI « Série actuelle » utilise le
pictogramme `trendingUp`; les PNG flamme et sparkle ont été retirés du registre
et du dépôt. Le PNG métier d'extension n'est pas
un glyphe de navigation et n'est pas régénéré par cette planche. Sa palette et
son contraste devront être examinés séparément si le propriétaire souhaite le
remplacer.
`ticketIllustration` pointe actuellement sur le même PNG que `ticket`; la
nouvelle proposition n'ajoute aucun calque S.

## Règles de lisibilité

Les tailles CSS doivent aussi être communiquées à `next/image` pour choisir
une source optimisée adaptée. Les KPI admin compacts utilisent 52 px sur
desktop et 48 px sous 768 px; leurs illustrations utilisent 52 px et 40 px.
Leurs appels `SkkupIcon` déclarent `width`/`height` à 52 et le `sizes`
responsive correspondant. Les libellés de navigation sont affichés à `.84rem`,
les icônes à `1.55rem` et la pièce points de la topbar à `1.25rem`; ces images
déclarent également leur `sizes`. Les tests ciblés couvrent les attributs et
les sources d'images.

- Conserver les fonds et accents CSS de l'interface tels que documentés; ils
  restent distincts des pixels des PNG.
- Sur une photo ou une vignette imprévisible, vérifier la lisibilité du PNG
  transparent dans son contexte et ajouter un support de contraste au
  composant si nécessaire.
- À 16–24 px, vérifier que la silhouette reste lisible; le halo des nouvelles
  sources ne doit pas masquer leurs formes. Au-delà de 32 px, préserver les
  couleurs violet/rose ou or d'origine; les autres pictogrammes gardent leurs
  tons neutres blanc/argent.
- Ne pas ajouter de ressource S en calque ou composite sur une icône ou une
  illustration. L'emblème intégré à la source propriétaire de `points.png`
  est l'exception de fichier; le composant ne lui ajoute aucun calque.
- Les icônes décoratives ne remplacent pas le libellé accessible du bouton ou
  du lien. Conserver `aria-hidden` uniquement si le texte voisin donne déjà le
  sens; sinon fournir un nom accessible.

## Limites et état des preuves

La navigation Docker a couvert 26 routes, mais les styles calculés et les
dimensions image détaillées ne sont disponibles que sur `/dashboard` et
`/admin`. Les autres placements sont documentés à partir de la source et de
leur état rendu, sans prétendre à une mesure pixel par pixel. La copie des
assets suit la référence du propriétaire; elle ne remplace pas la QA finale
des états et tailles d'usage, ni les preuves de contraste dans chaque contexte.

**Statut : pack néon V1 intégré le 2026-12-02.** Les captures Docker antérieures
et les audits des anciens lots ne prouvent pas le rendu du pack V1. La QA visuelle
post-build des pages affectées reste à consigner séparément; elle ne fait pas
partie du contrôle ciblé de cette intégration.
Consulter la comparaison historique des assets
Docker/production dans
[dashboard-v3-assets.md](dashboard-v3-assets.md) pour les hashes d'images, qui
ne révèlent pas le SHA du build déployé.
