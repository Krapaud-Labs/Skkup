---
last_updated: 2026-12-02
owner: Mickael MUR
---

# Références visuelles des dashboards Skkup

Ce dossier regroupe les maquettes servant de référence pour la refonte des
parcours viewer et administrateur.

## Maquettes principales

- `dashboard-viewer-principal.png` : vue d’ensemble viewer, visionnage,
  points, série, cartes à gratter, tirages, historique et extension.
- `dashboard-admin-principal.png` : vue d’ensemble admin, tirages, lots,
  annonces, contenus, signalements et journal d’audit.

## Écrans secondaires

- `ecrans-secondaires-viewer.png` : catalogue de streams, tirages,
  récompenses et historique.
- `ecrans-secondaires-admin.png` : pilotage d’un tirage, gestion des lots,
  annonces/contenus, signalements et utilisateurs.

Les planches précédentes sont des vues de synthèse. Les références plein
écran détaillées sont désormais disponibles pour contrôler le niveau de
densité attendu :

- `viewer-streams-detaille.png` : parcours viewer complet du catalogue de
  streams.
- `viewer-tirages-detaille.png` : parcours viewer complet des tirages et de
  la participation.
- `viewer-recompenses-detaille.png` : parcours viewer complet des cartes à
  gratter et gains.
- `viewer-historique-detaille.png` : archive de l’ancien parcours viewer de
  l’historique complet des points et du visionnage. Ce parcours n’est plus
  disponible dans le produit; `/dashboard/historique` redirige vers l’activité
  récente de `/dashboard`.
- `viewer-extension-detaille.png` : parcours viewer complet d’installation,
  d’association et de gestion des appareils connectés.
- `admin-tirage-detaille.png` : parcours admin complet de pilotage d’un
  tirage.
- `admin-lots-detaille.png` : parcours admin complet de gestion des lots et
  du stock.
- `admin-annonces-contenus-detaille.png` : parcours admin complet d’édition,
  publication et archivage.
- `admin-signalements-utilisateurs-detaille.png` : parcours admin complet de
  modération, utilisateurs et audit.

Ces images sont des références de conception. Les données affichées dans le
produit doivent provenir des contrats backend et afficher un état vide,
chargement ou erreur lorsqu’elles ne sont pas disponibles.


## Maquettes Viewer approuvées le 20 novembre 2026

- [Récompenses](viewer-2026-11-20/recompenses.png)
- [Boutique](viewer-2026-11-20/boutique.png)
- [Tirages](viewer-2026-11-20/tirages.png)
- [Règlement](viewer-2026-11-20/reglement.png)
- [Extension](viewer-2026-11-20/extension.png)
- [Mon compte](viewer-2026-11-20/mon-compte.png)

La validation porte sur le design des six pages. Pour l’intégration, le code d’association se génère sur le site et se saisit dans l’extension. Les statuts des tirages suivent les dates réelles, et le règlement reprend les douze articles du dépôt.


## Maquettes Admin et accueils approuvés le 20 novembre 2026

- [Accueil Viewer](viewer-2026-11-20/accueil.png)
- [Accueil Admin avec la modale Nouvelle annonce](admin-2026-11-20/accueil.png)
- [Tirages Admin](admin-2026-11-20/tirages.png)
- [Boutique Admin](admin-2026-11-20/boutique.png)
- [Annonces Admin](admin-2026-11-20/annonces.png)
- [Signalements Admin](admin-2026-11-20/signalements.png)
- [Utilisateurs Admin](admin-2026-11-20/utilisateurs.png)

Les données montrées sont fictives. Pour l’intégration, Utilisateurs reprend uniquement les rôles existants et affiche l’action adaptée à l’état du compte. Signalements présente les alertes de fraude prises en charge par le produit.

## Maquettes des modales

- [Viewer · Gratter une carte](modales/viewer-grattage.png)
- [Viewer · Confirmer un échange](modales/viewer-confirmer-echange.png)
- [Admin · Nouvelle annonce](modales/admin-nouvelle-annonce.png)
- [Admin · Modifier un article](modales/admin-modifier-article.png)
- [Admin · Importer des codes](modales/admin-importer-codes.png)
- [Admin · Détail du signalement](modales/admin-detail-signalement.png)

La modale Signalements illustre une alerte technique. Le contenu fictif en arrière-plan ne décrit pas le périmètre fonctionnel.

## Cartographie des pages actives et des preuves Playwright

Les chemins ci-dessous sont les maquettes officielles utilisées pour les
comparaisons. Les captures Playwright R1 sont les premiers états QA archivés;
les numéros R sont locaux à chaque route. Les changements ultérieurs sont
consignés dans les rapports frontend/QA cités; R1 ne prouve pas les corrections
qui lui sont postérieures. Cette cartographie décrit les comparaisons de
structure et de composition; elle ne constitue pas un verdict de diff pixel ni
une validation du contenu exact, lequel dépend des données et fixtures.

### Viewer

| Route | Maquette | Évolutions depuis R1 | Comparabilité de l’état capturé |
|---|---|---|---|
| `/dashboard` | [`viewer-2026-11-20/accueil.png`](viewer-2026-11-20/accueil.png) | Images Classic/Premium ramenées à leur ratio officiel; seules les cartes disponibles alimentent aperçu/CTA; rangées desktop étendues, activité gardée compacte, shell partagé. Rapports `frontend-viewer-home-20261201.md` et `frontend-viewer-home-1920-visual-fix-20261201.md`. | Structure et actifs comparables; exemples numériques/état vide dépendent du fixture. |
| `/dashboard/recompenses` | [`viewer-2026-11-20/recompenses.png`](viewer-2026-11-20/recompenses.png) | Panneau Tickets acquis redondant retiré au profit du KPI segmenté; cartes utilisées exclues de la grille/détail; grille 4 colonnes compacte et ratio 4:3. Rapport `frontend-viewer-recompenses-sequence-20261201.md`. | Composition comparable; chiffres illustratifs viennent du fixture. |
| `/dashboard/boutique` | [`viewer-2026-11-20/boutique.png`](viewer-2026-11-20/boutique.png) | Catalogue/Détail appariés en hauteur, Historique redimensionné, scrollers internes et actifs d’offre conservés. Rapport `frontend-viewer-boutique-sequence-20261201.md`. | Composition comparable; offres/horaires sont synthétiques. |
| `/dashboard/tirages` | [`viewer-2026-11-20/tirages.png`](viewer-2026-11-20/tirages.png) | Liste/Détail appariés, gagnants affichés avec leur lot séparé, KPI segmenté et pluriels corrigés. Rapport `frontend-viewer-tirages-sequence-20261201.md`. | Structure et composition illustrées par la fixture; les données réelles restent issues de l’API. |
| `/dashboard/reglement` | [`viewer-2026-11-20/reglement.png`](viewer-2026-11-20/reglement.png) | 12 articles canoniques maintenus, cinq entrées de sommaire entières dans l’état initial, suite au scroll interne; R3 remplace R2 qui rognait l’entrée suivante. Rapport `frontend-viewer-reglement-sequence-20261201.md`. | Structure comparable; le texte légal complet diffère du contenu abrégé de la maquette. |
| `/dashboard/extension` | [`viewer-2026-11-20/extension.png`](viewer-2026-11-20/extension.png) | Grille de quatre panneaux en deux rangées appariées, proportions ajustées; plateformes/installation/code/étapes visibles sans mutation. Rapport `frontend-viewer-extension-sequence-20261201.md`. | Composition comparable; état d’association/code initial par conception. |
| `/dashboard/compte` | [`viewer-2026-11-20/mon-compte.png`](viewer-2026-11-20/mon-compte.png) | Profil, informations, activité/extension et sécurité redistribués en zones alignées. Rapport `frontend-viewer-compte-sequence-20261201.md`. | Recapture post-build 1920 × 1080: le profil et le formulaire sont visibles et « Annuler » est absent; SHA-256 `1df3b7b977ce5c1a0c04934fdbc9e0336e679afd18a302ba7ddef476537f5319`. Comparaison de structure/composition seulement, sans verdict pixel ni contenu exact. |

### Admin

| Route | Maquette | Évolutions depuis R1 | Comparabilité de l’état capturé |
|---|---|---|---|
| `/admin` | [`admin-2026-11-20/accueil.png`](admin-2026-11-20/accueil.png) | Quatre KPI égaux; panneaux en grille 2×2, listes de trois rangées équilibrées, états vides centrés. Rapport `frontend-admin-home-sequence-20261201.md`. | Recapture post-build à 1920 × 1080, SHA-256 `10ebabecc1474e3c48f5530740fb00d2ad4cbe0c7a3eb3adbef51bf8529bc289`. **État différent**: le PNG de référence montre Nouvelle annonce ouverte; la capture QA est sans modale selon la consigne propriétaire. Comparaison de structure/composition des panneaux sous-jacents seulement, sans verdict pixel ni contenu exact. |
| `/admin/raffles` | [`admin-2026-11-20/tirages.png`](admin-2026-11-20/tirages.png) | Ruban KPI, CTA sous le ruban, table N°/Titre/Date/Statut/Lots/Actions, en-têtes et données à gauche avec actions centrées, scroll interne. Rapports `frontend-admin-raffles-sequence-20261201.md` et `frontend-admin-raffles-left-alignment-20261201.md`. | Recapture post-build à 1920 × 1080, SHA-256 `bd43223fb272254c028f0be134066adf0ce50d8c37cfec5802969f1a3c34e694`. Structure/composition vérifiées; nombres et rangées viennent de la fixture, sans verdict pixel ni contenu exact. |
| `/admin/shop` | [`admin-2026-11-20/boutique.png`](admin-2026-11-20/boutique.png) | Panneaux Catalogue/Achats égaux, icônes de catégorie différenciées, actions réordonnées, données à gauche et boutons centrés, scrollers contenus. Rapport `frontend-admin-shop-sequence-20261201.md`. | Recapture post-build après migration des tokens partagés, 1920 × 1080, SHA-256 `e8a344198e02c225c3cdef7a42f18260e0b394f5538236dcb3c41502d274236d`. La comparaison porte sur la composition/structure; elle ne valide ni un diff pixel ni le contenu exact. |
| `/admin/announcements` | [`admin-2026-11-20/annonces.png`](admin-2026-11-20/annonces.png) | Six KPI séparés de la toolbar; 12 lignes et actions Voir/Modifier avec alignement de texte à gauche et groupe actions centré; dialogue fermé au chargement. Rapport `frontend-admin-announcements-actions-alignment-20261201.md`. | Recapture post-build à 1920 × 1080, SHA-256 `11f52161a164e59fd1027583eb57e6aa9ec4704020a6c52c48608072fdd59c70`. Comparaison de composition pour l’état table sans dialogue; la modale possède sa propre référence et une capture distincte. Aucun verdict pixel ou de contenu exact n’est affirmé ici. |
| `/admin/moderation` | [`admin-2026-11-20/signalements.png`](admin-2026-11-20/signalements.png) | Composition master-detail et scroller de liste conservés; contenu redéfini comme alertes anti-fraude heartbeat avec détails GET réels. KPI récemment forcés au format Annonces (icône à gauche, label au-dessus de valeur). Rapport `frontend-admin-moderation-top-space-20261201.md`. | Recapture post-build 1920 × 1080, SHA-256 `9fb29f6f44a3a6882e0a256b25e883b2f35a85c997f155380a6540d8e05f3e60`: le bandeau KPI partagé et la structure sont vérifiés. **Contenu volontairement différent**: alertes anti-fraude automatiques, pas de plaintes/messages communautaires. Comparaison de structure/composition seulement, sans verdict pixel ni contenu exact. |
| `/admin/users` | [`admin-2026-11-20/utilisateurs.png`](admin-2026-11-20/utilisateurs.png) | Ruban KPI, table Pseudo/Rôle/Statut, fiche et action conditionnée au statut; états vides centrés. Rapport `frontend-admin-users-20261130.md`. | Recapture post-build à 1920 × 1080, SHA-256 `f9b0ac3d645519826bb00036bfd77e69e466fa43c7ce5c85b4f920aa15a1f9f5`. **Données différentes**: l’API/fixture authentifiée ne représente pas exactement rôles MODERATOR et valeurs fictives de la maquette. Comparaison de structure/composition, pas des rôles, chiffres, pixels ou contenu exact. |

`/dashboard/historique` n’est pas une page active distincte: elle redirige vers
l’activité de l’accueil Viewer. Les derniers PNG durables, sidecars et réserves
de provenance figurent dans
[`qa-final-visual-evidence-index-20261201.md`](../../../.codex/work-items/2026-11-21-dashboard-refonte-design-freeze/reports/qa-final-visual-evidence-index-20261201.md).
